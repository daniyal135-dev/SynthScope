from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from analysis.models import AnalysisResult
from .models import PDAEntry

User = get_user_model()


class ArchiveApiTests(APITestCase):
    def setUp(self):
        self.alice = User.objects.create_user('alice', 'alice@example.com', 'pw-alice-123')
        self.bob = User.objects.create_user('bob', 'bob@example.com', 'pw-bob-123')
        self.mod = User.objects.create_user('mod', 'mod@example.com', 'pw-mod-123', role='moderator')
        self.analysis = AnalysisResult.objects.create(
            user=self.alice, file_type='image', file_path='uploads/a.jpg', verdict='fake',
            confidence=0.93, heatmap_path='heatmaps/a.jpg', explanation='Synthetic texture.',
        )

    def _payload(self, **kw):
        d = {'analysis_id': self.analysis.id, 'title': 'Edited portrait', 'description': 'Viral image from a news feed.', 'category': 'news'}
        d.update(kw)
        return d

    def test_submit_requires_auth(self):
        self.assertEqual(self.client.post('/api/archive/submit/', self._payload()).status_code, 401)

    def test_user_submission_is_pending(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post('/api/archive/submit/', self._payload())
        self.assertEqual(res.status_code, 201, res.data)
        self.assertFalse(res.data['approved'])
        self.assertEqual(res.data['verdict'], 'fake')
        self.assertEqual(res.data['file_type'], 'image')
        self.assertEqual(res.data['heatmap_path'], 'heatmaps/a.jpg')
        # not public until approved, but visible in "mine"
        self.assertEqual(self.client.get('/api/archive/entries/').data['count'], 0)
        self.assertEqual(len(self.client.get('/api/archive/mine/').data), 1)

    def test_cannot_submit_someone_elses_analysis(self):
        self.client.force_authenticate(self.bob)
        self.assertEqual(self.client.post('/api/archive/submit/', self._payload()).status_code, 404)

    def test_duplicate_rejected(self):
        self.client.force_authenticate(self.alice)
        self.client.post('/api/archive/submit/', self._payload())
        res = self.client.post('/api/archive/submit/', self._payload())
        self.assertEqual(res.status_code, 400)

    def test_invalid_category(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post('/api/archive/submit/', self._payload(category='nope'))
        self.assertEqual(res.status_code, 400)
        self.assertIn('category', res.data)

    def test_moderator_submission_auto_approved_and_public(self):
        own = AnalysisResult.objects.create(user=self.mod, file_type='text', file_path='', verdict='real',
                                            confidence=0.8, metadata={'text_content': 'Hello world, a human wrote this.'})
        self.client.force_authenticate(self.mod)
        res = self.client.post('/api/archive/submit/', self._payload(analysis_id=own.id))
        self.assertEqual(res.status_code, 201, res.data)
        self.assertTrue(res.data['approved'])
        self.client.force_authenticate(None)
        listing = self.client.get('/api/archive/entries/')
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data['count'], 1)
        self.assertEqual(listing.data['results'][0]['text_excerpt'], 'Hello world, a human wrote this.')

    def test_filters(self):
        PDAEntry.objects.create(title='A', description='d', category='news', file_path='', submitted_by=self.alice,
                                approved=True, analysis_data={'verdict': 'fake', 'file_type': 'image'})
        PDAEntry.objects.create(title='B', description='d', category='political', file_path='', submitted_by=self.alice,
                                approved=True, analysis_data={'verdict': 'real', 'file_type': 'video'})
        self.assertEqual(self.client.get('/api/archive/entries/?category=political').data['count'], 1)
        self.assertEqual(self.client.get('/api/archive/entries/?verdict=fake').data['count'], 1)
        self.assertEqual(self.client.get('/api/archive/entries/?file_type=video').data['count'], 1)
        self.assertEqual(self.client.get('/api/archive/entries/?search=B').data['count'], 1)

    def test_approved_not_client_settable(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post('/api/archive/submit/', self._payload(approved=True))
        self.assertFalse(res.data['approved'])
