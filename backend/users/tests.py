from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

User = get_user_model()
URL = '/api/auth/register/'


class RegisterTests(APITestCase):
    def test_register_ok(self):
        res = self.client.post(URL, {'username': 'alice', 'email': 'Alice@Example.com', 'password': 'Str0ng-pass-123'})
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['role'], 'user')
        self.assertTrue(User.objects.get(username='alice').check_password('Str0ng-pass-123'))
        self.assertEqual(User.objects.get(username='alice').email, 'alice@example.com')

    def test_missing_fields_are_400_not_500(self):
        for payload in ({'username': 'bob', 'password': 'Str0ng-pass-123'}, {'username': 'bob', 'email': 'b@example.com'}, {}):
            res = self.client.post(URL, payload)
            self.assertEqual(res.status_code, 400, payload)
            self.assertIn('error', res.data)

    def test_weak_password_rejected(self):
        for pw in ('12345678', 'password', 'short1'):
            res = self.client.post(URL, {'username': 'carl', 'email': 'c@example.com', 'password': pw})
            self.assertEqual(res.status_code, 400, pw)
            self.assertIn('password', res.data)

    def test_cannot_self_assign_role(self):
        res = self.client.post(
            URL, {'username': 'mallory', 'email': 'm@example.com', 'password': 'Str0ng-pass-123', 'role': 'admin', 'reputation': 999}
        )
        self.assertEqual(res.status_code, 201, res.data)
        u = User.objects.get(username='mallory')
        self.assertEqual(u.role, 'user')
        self.assertEqual(u.reputation, 0)

    def test_duplicate_username_and_email(self):
        User.objects.create_user('dave', 'dave@example.com', 'Str0ng-pass-123')
        self.assertEqual(self.client.post(URL, {'username': 'DAVE', 'email': 'x@example.com', 'password': 'Str0ng-pass-123'}).status_code, 400)
        self.assertEqual(self.client.post(URL, {'username': 'dave2', 'email': 'Dave@example.com', 'password': 'Str0ng-pass-123'}).status_code, 400)

    def test_login_by_email(self):
        User.objects.create_user('erin', 'erin@example.com', 'Str0ng-pass-123')
        res = self.client.post('/api/auth/login/', {'username': 'erin@example.com', 'password': 'Str0ng-pass-123'})
        self.assertEqual(res.status_code, 200)
        self.assertIn('access', res.data)
