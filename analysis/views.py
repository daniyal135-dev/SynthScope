"""
Analysis API: image / video / text detection.

Design notes
- Models load once per process (singletons below) and can be preloaded at worker start
  (see gunicorn.conf.py). They are never downloaded from Hugging Face inside a request.
- Missing/broken model weights -> HTTP 503 with a clear message (never a silent random model).
- Unreadable or mislabelled uploads -> HTTP 400.
- Uploads are stored under random names; on any failure the upload and partial outputs are removed.
- Unexpected errors are logged server-side; clients get a generic message (no internals leaked).
"""

import logging
import os
import shutil
import threading
import uuid
from pathlib import Path

from django.conf import settings
from django.core.files.storage import default_storage
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from .models import AnalysisResult
from .serializers import AnalysisResultSerializer

logger = logging.getLogger(__name__)

UNCERTAIN_BELOW = 0.6  # confidence threshold shared by all modalities

IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.bmp', '.gif'}
IMAGE_MAX_BYTES = 10 * 1024 * 1024
VIDEO_EXTENSIONS = {'.mp4', '.avi', '.mov', '.webm', '.mkv'}
VIDEO_MAX_BYTES = 100 * 1024 * 1024
TEXT_MIN_CHARS, TEXT_MAX_CHARS = 10, 10_000


class AnalysisRateThrottle(UserRateThrottle):
    """Inference is expensive: limit per user (rate from settings: THROTTLE_ANALYSIS)."""

    scope = 'analysis'


# ==============================================================================
# Results (read-only: results are only ever created by the analysis endpoints)
# ==============================================================================
class AnalysisResultListCreateView(generics.ListAPIView):
    serializer_class = AnalysisResultSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AnalysisResult.objects.filter(user=self.request.user).order_by('-created_at')


class AnalysisResultDetailView(generics.RetrieveAPIView):
    serializer_class = AnalysisResultSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AnalysisResult.objects.filter(user=self.request.user)


# ==============================================================================
# Model singletons (thread-safe lazy load)
# ==============================================================================
_lock = threading.Lock()
_model_service = None
_text_detection_service = None


def _weights_path(name: str) -> str:
    return os.path.join(settings.BASE_DIR, 'ml_models', 'weights', name)


def get_model_service():
    """Image ViT (phase4_replay_best). Loaded once per process."""
    global _model_service
    if _model_service is None:
        with _lock:
            if _model_service is None:
                from ml_models.image_detection.inference import ImageDetectionService

                _model_service = ImageDetectionService(model_path=_weights_path(settings.MODEL_NAME))
                logger.info('Image model loaded')
    return _model_service


def get_text_detection_service():
    """DeBERTa-v3 text detector. Loaded once per process; falls back to CPU if the GPU is too small."""
    global _text_detection_service
    if _text_detection_service is None:
        with _lock:
            if _text_detection_service is None:
                from ml_models.text_detection.inference import TextDetectionService

                td = (getattr(settings, 'TEXT_INFERENCE_DEVICE', '') or '').lower()
                device = td if td in ('cpu', 'cuda') else None
                path = _weights_path(settings.TEXT_MODEL_NAME)
                try:
                    _text_detection_service = TextDetectionService(model_path=path, device=device)
                except RuntimeError as e:
                    msg = str(e).lower()
                    if device != 'cpu' and ('out of memory' in msg or 'cuda' in msg or 'cublas' in msg):
                        logger.warning('Text model did not fit on GPU (%s); using CPU.', e)
                        _text_detection_service = TextDetectionService(model_path=path, device='cpu')
                    else:
                        raise
                logger.info('Text model loaded')
    return _text_detection_service


def get_video_service():
    from ml_models.video_detection.inference import get_video_service as _get

    return _get(image_service=get_model_service())


# ==============================================================================
# Helpers
# ==============================================================================
def _media_rel(path) -> str:
    """Absolute path inside MEDIA_ROOT -> 'heatmaps/x.jpg' (what the frontend loads via /media/)."""
    if not path:
        return ''
    try:
        rel = os.path.relpath(os.path.abspath(path), os.path.abspath(settings.MEDIA_ROOT))
    except ValueError:  # different drive on Windows
        return ''
    return '' if rel.startswith('..') else rel.replace('\\', '/')


def _save_upload(uploaded, subdir: str) -> str:
    """Store under a random name (no user-controlled paths, no collisions). Returns media-relative path."""
    ext = Path(uploaded.name).suffix.lower()
    uploaded.seek(0)
    return default_storage.save(f'{subdir}/{uuid.uuid4().hex}{ext}', uploaded)


def _delete_media(*rel_paths):
    for rel in rel_paths:
        if rel:
            try:
                default_storage.delete(rel)
            except Exception:  # pragma: no cover - best effort cleanup
                logger.warning('Could not delete %s', rel)


def _head(uploaded, n=16) -> bytes:
    uploaded.seek(0)
    data = uploaded.read(n)
    uploaded.seek(0)
    return data


def _looks_like_video(head: bytes) -> bool:
    """Container signatures: MP4/MOV ('ftyp' box), AVI (RIFF....AVI), WebM/MKV (EBML)."""
    return (
        head[4:8] in (b'ftyp', b'moov', b'mdat', b'wide', b'free')
        or (head[:4] == b'RIFF' and head[8:11] == b'AVI')
        or head[:4] == b'\x1a\x45\xdf\xa3'
    )


def _validate_image_bytes(uploaded):
    """Return an error message if the upload is not a decodable image, else None."""
    from PIL import Image

    Image.MAX_IMAGE_PIXELS = 40_000_000
    try:
        uploaded.seek(0)
        with Image.open(uploaded) as im:
            im.verify()
    except Exception:
        return 'The file is not a valid image (it may be corrupted or mislabelled).'
    finally:
        uploaded.seek(0)
    return None


def _uncertain(verdict: str, confidence: float) -> str:
    return 'uncertain' if confidence < UNCERTAIN_BELOW else verdict


def _model_unavailable(modality: str):
    return Response(
        {
            'error': f'The {modality} detection model is not available on this server right now.',
            'code': 'model_unavailable',
        },
        status=status.HTTP_503_SERVICE_UNAVAILABLE,
    )


def _server_error(modality: str):
    return Response(
        {'error': f'Something went wrong while analysing the {modality}. Please try again.'},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


# ==============================================================================
# Image
# ==============================================================================
@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([AnalysisRateThrottle])
def analyze_image(request):
    """POST /api/analysis/image/ (multipart: image) -> {message, result}"""
    from ml_models.errors import InvalidMediaError, ModelUnavailableError

    uploaded = request.FILES.get('image')
    if uploaded is None:
        return Response({'error': 'No image file provided. Please upload an image.'}, status=400)
    ext = Path(uploaded.name).suffix.lower()
    if ext not in IMAGE_EXTENSIONS:
        return Response({'error': f'Invalid file type. Allowed: {", ".join(sorted(IMAGE_EXTENSIONS))}'}, status=400)
    if uploaded.size > IMAGE_MAX_BYTES:
        return Response({'error': 'File too large. Maximum size: 10 MB.'}, status=400)
    bad = _validate_image_bytes(uploaded)
    if bad:
        return Response({'error': bad}, status=400)

    file_rel = heatmap_rel = ''
    try:
        service = get_model_service()
        file_rel = _save_upload(uploaded, 'uploads')
        result = service.predict_with_heatmap(
            image_path=default_storage.path(file_rel),
            output_dir=os.path.join(settings.MEDIA_ROOT, 'heatmaps'),
            heatmap_name=f'{Path(file_rel).stem}_heatmap',
        )
        heatmap_rel = _media_rel(result.get('heatmap_path'))
        confidence = float(result['confidence'])
        analysis = AnalysisResult.objects.create(
            user=request.user,
            file_type='image',
            file_path=file_rel,
            verdict=_uncertain(result['verdict'], confidence),
            confidence=confidence,
            heatmap_path=heatmap_rel,
            metadata={
                'probabilities': result.get('probabilities', {}),
                'predicted_class': result.get('predicted_class', -1),
                'file_size': uploaded.size,
                'file_name': uploaded.name[:255],
            },
            explanation=result.get('explanation', ''),
        )
        return Response({'message': 'Image analyzed successfully', 'result': AnalysisResultSerializer(analysis).data})
    except ModelUnavailableError:
        logger.exception('Image model unavailable')
        _delete_media(file_rel, heatmap_rel)
        return _model_unavailable('image')
    except InvalidMediaError as e:
        _delete_media(file_rel, heatmap_rel)
        return Response({'error': str(e)}, status=400)
    except Exception:
        logger.exception('Image analysis failed')
        _delete_media(file_rel, heatmap_rel)
        return _server_error('image')


# ==============================================================================
# Video
# ==============================================================================
@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([AnalysisRateThrottle])
def analyze_video(request):
    """
    POST /api/analysis/video/ (multipart: video) -> {message, result, details}
    Frames are sampled at 1 fps (max 30); heatmaps are produced for the top suspicious frames and
    the strongest one becomes the result's heatmap.
    """
    from ml_models.errors import InvalidMediaError, ModelUnavailableError

    uploaded = request.FILES.get('video')
    if uploaded is None:
        return Response({'error': 'No video file provided. Please upload a video.'}, status=400)
    ext = Path(uploaded.name).suffix.lower()
    if ext not in VIDEO_EXTENSIONS:
        return Response({'error': f'Invalid file type. Allowed: {", ".join(sorted(VIDEO_EXTENSIONS))}'}, status=400)
    if uploaded.size > VIDEO_MAX_BYTES:
        return Response({'error': 'File too large. Maximum size: 100 MB.'}, status=400)
    if not _looks_like_video(_head(uploaded)):
        return Response({'error': 'The file does not look like a supported video container.'}, status=400)

    file_rel = ''
    run_id = uuid.uuid4().hex
    out_dir = os.path.join(settings.MEDIA_ROOT, 'video_analysis', run_id)
    try:
        service = get_video_service()
        file_rel = _save_upload(uploaded, 'uploads/videos')
        result = service.analyze_video(video_path=default_storage.path(file_rel), output_dir=out_dir)

        suspicious = [
            {
                'frame_number': f['frame_number'],
                'timestamp_s': f.get('timestamp_s'),
                'confidence': round(f['probabilities'].get('fake', f['confidence']), 4),
                'heatmap_path': _media_rel(f.get('heatmap_path')),
            }
            for f in result.get('suspicious_frames', [])
        ]
        confidence = float(result['confidence'])
        verdict = _uncertain(result['verdict'], confidence)
        n, k, pct = result['frames_analyzed'], result['fake_frames_count'], result['fake_percentage']
        outcome = {
            'fake': 'The video is likely manipulated or AI-generated.',
            'real': 'No consistent signs of manipulation were found.',
            'uncertain': 'The frames disagree too much for a confident verdict; review the flagged frames.',
        }[verdict]
        explanation = (
            f'{n} frames were sampled (1 per second) and scored individually by the image model. '
            f'{k} of {n} frames ({pct:.1f}%) were classified as synthetic; the video is called synthetic '
            f'when at least 50% of frames are. {outcome}'
        )
        analysis = AnalysisResult.objects.create(
            user=request.user,
            file_type='video',
            file_path=file_rel,
            verdict=verdict,
            confidence=confidence,
            heatmap_path=suspicious[0]['heatmap_path'] if suspicious else '',
            metadata={
                'fake_percentage': pct,
                'frames_analyzed': n,
                'fake_frames_count': k,
                'video_info': result.get('video_info', {}),
                'timeline': result.get('timeline', []),
                'suspicious_frames': suspicious,
                'file_size': uploaded.size,
                'file_name': uploaded.name[:255],
            },
            explanation=explanation,
        )
        return Response(
            {
                'message': 'Video analyzed successfully',
                'result': AnalysisResultSerializer(analysis).data,
                'details': {'frames_analyzed': n, 'fake_frames_count': k, 'fake_percentage': pct, 'suspicious_frames': suspicious},
            }
        )
    except ModelUnavailableError:
        logger.exception('Video model unavailable')
        _delete_media(file_rel)
        shutil.rmtree(out_dir, ignore_errors=True)
        return _model_unavailable('video')
    except InvalidMediaError as e:
        _delete_media(file_rel)
        shutil.rmtree(out_dir, ignore_errors=True)
        return Response({'error': str(e)}, status=400)
    except Exception:
        logger.exception('Video analysis failed')
        _delete_media(file_rel)
        shutil.rmtree(out_dir, ignore_errors=True)
        return _server_error('video')


# ==============================================================================
# Text
# ==============================================================================
@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([AnalysisRateThrottle])
def analyze_text(request):
    """POST /api/analysis/text/ {text} -> {message, result, details}"""
    from ml_models.errors import ModelUnavailableError

    raw = request.data.get('text', '')
    if not isinstance(raw, str):
        return Response({'error': '"text" must be a string.'}, status=400)
    text_content = raw.strip()
    if not text_content:
        return Response({'error': 'No text provided. Please provide text content to analyze.'}, status=400)
    if len(text_content) < TEXT_MIN_CHARS:
        return Response({'error': f'Text too short. Minimum length: {TEXT_MIN_CHARS} characters.'}, status=400)
    if len(text_content) > TEXT_MAX_CHARS:
        return Response({'error': f'Text too long. Maximum length: {TEXT_MAX_CHARS:,} characters.'}, status=400)

    try:
        result = get_text_detection_service().predict_with_explanation(text_content)
    except ModelUnavailableError:
        logger.exception('Text model unavailable')
        return _model_unavailable('text')
    except Exception:
        logger.exception('Text analysis failed')
        return _server_error('text')

    confidence = float(result['confidence'])
    verdict_ml = 'uncertain' if confidence < UNCERTAIN_BELOW else result['verdict']
    # DB verdict choices are real/fake/uncertain (shared with image/video)
    verdict = {'human': 'real', 'ai-generated': 'fake'}.get(verdict_ml, 'uncertain')
    analysis = AnalysisResult.objects.create(
        user=request.user,
        file_type='text',
        file_path='',
        verdict=verdict,
        confidence=confidence,
        heatmap_path='',
        metadata={
            'text_content': text_content[:500],
            'text_length': len(text_content),
            'text_verdict_ml': verdict_ml,
            'probabilities': result.get('probabilities', {}),
            'predicted_class': result.get('predicted_class', -1),
            'sections_scored': result.get('sections_scored', 1),
        },
        explanation=result.get('explanation', ''),
    )
    return Response(
        {
            'message': 'Text analyzed successfully',
            'result': AnalysisResultSerializer(analysis).data,
            'details': {
                'text_length': len(text_content),
                'probabilities': result.get('probabilities', {}),
                'verdict_ml': verdict_ml,
                'verdict': verdict,
                'confidence': confidence,
            },
        }
    )
