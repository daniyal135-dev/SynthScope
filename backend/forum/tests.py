from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import ForumPost, ForumThread

User = get_user_model()


class ForumApiTests(APITestCase):
    def setUp(self):
        self.alice = User.objects.create_user('alice', 'alice@example.com', 'pw-alice-123')
        self.bob = User.objects.create_user('bob', 'bob@example.com', 'pw-bob-123')

    def _thread(self, author=None, **kw):
        defaults = dict(title='Is this photo real?', content='Looks edited around the jaw line.', author=author or self.alice)
        defaults.update(kw)
        return ForumThread.objects.create(**defaults)

    def test_list_is_public(self):
        self._thread()
        res = self.client.get('/api/forum/threads/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(res.data['results'][0]['post_count'], 0)

    def test_create_requires_auth(self):
        res = self.client.post('/api/forum/threads/', {'title': 'Hello there', 'content': 'A first question here.'})
        self.assertEqual(res.status_code, 401)

    def test_create_sets_author(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post(
            '/api/forum/threads/',
            {'title': 'Hello there', 'content': 'A first question here.', 'category': 'detection'},
        )
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['author'], 'alice')
        self.assertEqual(res.data['category'], 'detection')
        self.assertTrue(res.data['is_mine'])

    def test_create_validates_lengths(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post('/api/forum/threads/', {'title': 'Hi', 'content': 'short'})
        self.assertEqual(res.status_code, 400)
        self.assertIn('title', res.data)
        self.assertIn('content', res.data)

    def test_filter_and_search(self):
        self._thread(title='Video frame flicker', category='detection')
        self._thread(title='Paper on ViT robustness', category='research')
        res = self.client.get('/api/forum/threads/?category=research')
        self.assertEqual([t['title'] for t in res.data['results']], ['Paper on ViT robustness'])
        res = self.client.get('/api/forum/threads/?search=flicker')
        self.assertEqual(res.data['count'], 1)

    def test_pinned_first(self):
        self._thread(title='Normal thread')
        self._thread(title='Pinned rules', is_pinned=True)
        res = self.client.get('/api/forum/threads/')
        self.assertEqual(res.data['results'][0]['title'], 'Pinned rules')

    def test_detail_counts_views(self):
        t = self._thread()
        self.client.get(f'/api/forum/threads/{t.id}/')
        res = self.client.get(f'/api/forum/threads/{t.id}/')
        self.assertEqual(res.data['view_count'], 2)

    def test_reply_sets_thread_and_author(self):
        t = self._thread()
        self.client.force_authenticate(self.bob)
        res = self.client.post(f'/api/forum/threads/{t.id}/posts/', {'content': 'Check the ear shapes.'})
        self.assertEqual(res.status_code, 201, res.data)
        post = ForumPost.objects.get()
        self.assertEqual(post.thread_id, t.id)
        self.assertEqual(post.author, self.bob)
        listing = self.client.get(f'/api/forum/threads/{t.id}/posts/')
        self.assertEqual(len(listing.data), 1)

    def test_reply_to_locked_thread_forbidden(self):
        t = self._thread(is_locked=True)
        self.client.force_authenticate(self.bob)
        res = self.client.post(f'/api/forum/threads/{t.id}/posts/', {'content': 'Any update?'})
        self.assertEqual(res.status_code, 403)

    def test_reply_to_missing_thread_404(self):
        self.client.force_authenticate(self.bob)
        res = self.client.post('/api/forum/threads/999/posts/', {'content': 'Hello?'})
        self.assertEqual(res.status_code, 404)

    def test_only_author_can_delete(self):
        t = self._thread(author=self.alice)
        self.client.force_authenticate(self.bob)
        self.assertEqual(self.client.delete(f'/api/forum/threads/{t.id}/').status_code, 403)
        self.client.force_authenticate(self.alice)
        self.assertEqual(self.client.delete(f'/api/forum/threads/{t.id}/').status_code, 204)
        self.assertFalse(ForumThread.objects.exists())
