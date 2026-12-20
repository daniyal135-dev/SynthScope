"""
Video Detection Service: uses the ViT image model (phase4_replay_best) frame by frame.

Flow:
  Video -> frames (FFmpeg, OpenCV fallback; 1 fps, max 30) -> ViT on every frame (no_grad)
        -> aggregate -> heatmaps for the top suspicious frames only.

Aggregation:
  fake_percentage = fake frames / valid frames.
  Verdict is "fake" when fake_percentage >= 50%.
  Confidence = mean probability of the chosen verdict over ALL valid frames
  (so a clip with 14/30 fake frames can no longer be called "real" at 95%).

Limitations: frames are scored independently. There is no temporal model, so artefacts that only
show up across frames (lip-sync drift, flicker) are not modelled.
"""

import os
import shutil
import tempfile
from typing import Dict, List, Optional

from ml_models.errors import InvalidMediaError
from ml_models.image_detection.inference import ImageDetectionService
from ml_models.preprocessing.video_preprocessor import VideoPreprocessor

FAKE_THRESHOLD = 50.0  # percent of frames
HEATMAP_FRAMES = 5  # heatmaps are expensive (backward pass); only explain the most suspicious frames


class VideoDetectionService:
    def __init__(
        self,
        image_service: Optional[ImageDetectionService] = None,
        model_path: Optional[str] = None,
        fps: int = 1,
        max_frames: int = 30,
    ):
        # Reuse the already-loaded image model when possible (one copy of the ViT in memory).
        self.image_service = image_service or ImageDetectionService(model_path=model_path)
        self.video_preprocessor = VideoPreprocessor(fps=fps, max_frames=max_frames)
        self.fps = fps
        self.max_frames = max_frames

    def analyze_video(self, video_path: str, output_dir: str) -> Dict:
        """
        Analyze a video. Heatmaps for the top suspicious frames are written into `output_dir`,
        which should be unique per analysis (the caller passes a per-request folder).
        Returned heatmap paths are absolute; the caller converts them to media-relative paths.
        """
        try:
            video_info = self.video_preprocessor.get_video_info(video_path)
        except Exception:
            video_info = {'width': 0, 'height': 0, 'duration': 0, 'fps': 0}

        frames_dir = tempfile.mkdtemp(prefix='video_frames_')
        try:
            try:
                frame_paths = self.video_preprocessor.extract_frames(video_path, frames_dir)
            except Exception as e:
                raise InvalidMediaError('Frames could not be extracted from this video.') from e
            if not frame_paths:
                raise InvalidMediaError('No frames could be extracted from this video.')

            # ---- 1) score every frame (fast, no gradients)
            frames: List[Dict] = []
            for i, frame_path in enumerate(frame_paths):
                try:
                    res = self.image_service.predict(frame_path)
                except Exception:
                    continue
                frames.append(
                    {
                        'frame_number': i + 1,
                        'timestamp_s': round(i / self.fps, 2) if self.fps else None,
                        'verdict': res['verdict'],
                        'confidence': float(res['confidence']),
                        'probabilities': res['probabilities'],
                        '_path': frame_path,
                    }
                )
            if not frames:
                raise InvalidMediaError('None of the extracted frames could be analysed.')

            # ---- 2) aggregate
            n = len(frames)
            fake_count = sum(1 for f in frames if f['verdict'] == 'fake')
            fake_percentage = fake_count / n * 100.0
            verdict = 'fake' if fake_percentage >= FAKE_THRESHOLD else 'real'
            confidence = sum(f['probabilities'].get(verdict, 0.0) for f in frames) / n

            # ---- 3) heatmaps only for the most suspicious frames
            ranked = sorted(frames, key=lambda f: f['probabilities'].get('fake', 0.0), reverse=True)
            suspicious = [f for f in ranked if f['verdict'] == 'fake'][:HEATMAP_FRAMES]
            os.makedirs(output_dir, exist_ok=True)
            for f in suspicious:
                try:
                    res = self.image_service.predict_with_heatmap(
                        f['_path'], output_dir, heatmap_name=f"frame_{f['frame_number']:03d}"
                    )
                    f['heatmap_path'] = res.get('heatmap_path')
                except Exception:
                    f['heatmap_path'] = None

            def public(f: Dict) -> Dict:
                return {k: v for k, v in f.items() if not k.startswith('_')}

            return {
                'verdict': verdict,
                'confidence': round(confidence, 4),
                'fake_percentage': round(fake_percentage, 2),
                'frames_analyzed': n,
                'fake_frames_count': fake_count,
                'timeline': [
                    {'frame': f['frame_number'], 'fake_probability': round(f['probabilities'].get('fake', 0.0), 4)}
                    for f in frames
                ],
                'suspicious_frames': [public(f) for f in suspicious],
                'video_info': video_info,
                'analysis_settings': {'fps': self.fps, 'max_frames': self.max_frames, 'fake_threshold': FAKE_THRESHOLD},
            }
        finally:
            shutil.rmtree(frames_dir, ignore_errors=True)


_video_service_instance: Optional[VideoDetectionService] = None


def get_video_service(image_service: Optional[ImageDetectionService] = None) -> VideoDetectionService:
    """Singleton that shares the already-loaded ViT from the image endpoint."""
    global _video_service_instance
    if _video_service_instance is None or (
        image_service is not None and _video_service_instance.image_service is not image_service
    ):
        _video_service_instance = VideoDetectionService(image_service=image_service)
    return _video_service_instance
