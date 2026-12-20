"""
API tests for the analysis endpoints. The ML models are replaced with small fakes so the tests run
in a second without weights; the real model loading is exercised for the "missing weights" case.
"""

import io
import os
import shutil
import tempfile
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from analysis import views
from analysis.models import AnalysisResult

User = get_user_model()
MEDIA = tempfile.mkdtemp(prefix='dmi-test-media-')


def png_bytes(color=(200, 30, 30)):
    buf = io.BytesIO()
    Image.new('RGB', (32, 32), color).save(buf, format='PNG')
    return buf.getvalue()


class FakeImageService:
    def __init__(self, verdict='fake', confidence=0.93, fail=None):
        self.verdict, self.confidence, self.fail = verdict, confidence, fail

    def predict_with_heatmap(self, image_path, output_dir=None, heatmap_name=None):
        if self.fail:
            raise self.fail
        os.makedirs(output_dir, exist_ok=True)
        path = os.path.join(output_dir, f'{heatmap_name}.jpg')
        open(path, 'wb').write(b'jpg')
        return {
            'verdict': self.verdict,
            'confidence': self.confidence,
            'probabilities': {'real': 1 - self.confidence, 'fake': self.confidence},
            'predicted_class': 1,
            'heatmap_path': path,
            'explanation': 'fake explanation',
        }


@override_settings(MEDIA_ROOT=MEDIA)
class AnalysisApiTests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        self.user = User.objects.create_user('alice', 'alice@example.com', 'Str0ng-pass-123')
        self.client.force_authenticate(self.user)
        views._model_service = None
        views._text_detection_service = None

    # ---------- image
    def test_image_success_stores_relative_paths(self):
        with mock.patch.object(views, 'get_model_service', return_value=FakeImageService()):
            res = self.client.post('/api/analysis/image/', {'image': SimpleUploadedFile('My Photo.png', png_bytes(), 'image/png')})
        self.assertEqual(res.status_code, 200, res.data)
        r = res.data['result']
        self.assertEqual(r['verdict'], 'fake')
        self.assertTrue(r['file_path'].startswith('uploads/') and r['file_path'].endswith('.png'))
        self.assertNotIn('My Photo', r['file_path'])  # random storage name, original kept in metadata
        self.assertEqual(r['metadata']['file_name'], 'My Photo.png')
        self.assertTrue(r['heatmap_path'].startswith('heatmaps/'))
        self.assertFalse(os.path.isabs(r['heatmap_path']))

    def test_low_confidence_is_uncertain(self):
        with mock.patch.object(views, 'get_model_service', return_value=FakeImageService(confidence=0.55)):
            res = self.client.post('/api/analysis/image/', {'image': SimpleUploadedFile('a.png', png_bytes(), 'image/png')})
        self.assertEqual(res.data['result']['verdict'], 'uncertain')

    def test_corrupt_image_is_400(self):
        res = self.client.post('/api/analysis/image/', {'image': SimpleUploadedFile('a.jpg', b'definitely not a jpeg', 'image/jpeg')})
        self.assertEqual(res.status_code, 400)
        self.assertIn('not a valid image', res.data['error'])

    def test_wrong_extension_is_400(self):
        res = self.client.post('/api/analysis/image/', {'image': SimpleUploadedFile('a.webp', png_bytes(), 'image/webp')})
        self.assertEqual(res.status_code, 400)

    def test_missing_weights_is_503(self):
        with override_settings(MODEL_NAME='does-not-exist.pth'):
            res = self.client.post('/api/analysis/image/', {'image': SimpleUploadedFile('a.png', png_bytes(), 'image/png')})
        self.assertEqual(res.status_code, 503)
        self.assertEqual(res.data['code'], 'model_unavailable')

    def test_failed_analysis_cleans_up_upload_and_hides_details(self):
        before = set(os.listdir(os.path.join(MEDIA, 'uploads'))) if os.path.isdir(os.path.join(MEDIA, 'uploads')) else set()
        with mock.patch.object(views, 'get_model_service', return_value=FakeImageService(fail=RuntimeError('secret internal path /srv/x'))):
            res = self.client.post('/api/analysis/image/', {'image': SimpleUploadedFile('a.png', png_bytes(), 'image/png')})
        self.assertEqual(res.status_code, 500)
        self.assertNotIn('secret', str(res.data))
        after = set(os.listdir(os.path.join(MEDIA, 'uploads')))
        self.assertEqual(before, after)
        self.assertFalse(AnalysisResult.objects.exists())

    # ---------- results are read-only
    def test_results_cannot_be_forged(self):
        res = self.client.post('/api/analysis/results/', {'file_type': 'image', 'file_path': 'x', 'verdict': 'fake', 'confidence': 1})
        self.assertEqual(res.status_code, 405)

    def test_results_are_private(self):
        other = User.objects.create_user('bob', 'bob@example.com', 'Str0ng-pass-123')
        r = AnalysisResult.objects.create(user=other, file_type='text', file_path='', verdict='real', confidence=0.9)
        self.assertEqual(self.client.get(f'/api/analysis/results/{r.id}/').status_code, 404)

    # ---------- video
    def test_video_signature_checked(self):
        res = self.client.post('/api/analysis/video/', {'video': SimpleUploadedFile('clip.mp4', b'0' * 64, 'video/mp4')})
        self.assertEqual(res.status_code, 400)

    def test_video_heatmaps_are_media_relative(self):
        class FakeVideo:
            def analyze_video(self, video_path, output_dir):
                os.makedirs(output_dir, exist_ok=True)
                hm = os.path.join(output_dir, 'frame_003.jpg')
                open(hm, 'wb').write(b'jpg')
                return {
                    'verdict': 'fake', 'confidence': 0.8, 'fake_percentage': 60.0, 'frames_analyzed': 10,
                    'fake_frames_count': 6, 'timeline': [], 'video_info': {},
                    'suspicious_frames': [{'frame_number': 3, 'timestamp_s': 2.0, 'confidence': 0.9,
                                           'probabilities': {'fake': 0.9, 'real': 0.1}, 'heatmap_path': hm}],
                }

        mp4 = b'\x00\x00\x00\x18ftypmp42' + b'\x00' * 64
        with mock.patch.object(views, 'get_video_service', return_value=FakeVideo()):
            res = self.client.post('/api/analysis/video/', {'video': SimpleUploadedFile('clip.mp4', mp4, 'video/mp4')})
        self.assertEqual(res.status_code, 200, res.data)
        r = res.data['result']
        self.assertTrue(r['heatmap_path'].startswith('video_analysis/'))
        frame = r['metadata']['suspicious_frames'][0]
        self.assertTrue(frame['heatmap_path'].startswith('video_analysis/'))
        self.assertNotIn('frame_path', frame)
        self.assertIn('6 of 10 frames', r['explanation'])

    # ---------- text
    def test_text_validation(self):
        self.assertEqual(self.client.post('/api/analysis/text/', {'text': 123}, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/analysis/text/', {'text': 'short'}, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/analysis/text/', {'text': 'x' * 10001}, format='json').status_code, 400)

    def test_text_missing_weights_is_503_not_random(self):
        with override_settings(TEXT_MODEL_NAME='does-not-exist.pth'):
            res = self.client.post('/api/analysis/text/', {'text': 'A perfectly normal sentence to analyse.'}, format='json')
        self.assertEqual(res.status_code, 503)
        self.assertFalse(AnalysisResult.objects.exists())
