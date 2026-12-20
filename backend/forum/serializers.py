from rest_framework import serializers
from .models import ForumThread, ForumPost


class _MineMixin:
    """Adds `is_mine` so the UI can show owner-only actions (e.g. delete)."""

    def get_is_mine(self, obj):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        return bool(user and user.is_authenticated and obj.author_id == user.id)


class ForumThreadSerializer(_MineMixin, serializers.ModelSerializer):
    author = serializers.StringRelatedField(read_only=True)
    post_count = serializers.IntegerField(read_only=True, default=0)
    last_activity = serializers.DateTimeField(read_only=True, default=None)
    is_mine = serializers.SerializerMethodField()
    title = serializers.CharField(min_length=5, max_length=200, trim_whitespace=True)
    content = serializers.CharField(min_length=10, max_length=10000, trim_whitespace=True)

    class Meta:
        model = ForumThread
        fields = [
            'id', 'title', 'content', 'category', 'author', 'post_count', 'view_count',
            'is_pinned', 'is_locked', 'last_activity', 'created_at', 'is_mine',
        ]
        read_only_fields = ['id', 'author', 'view_count', 'is_pinned', 'is_locked', 'created_at']


class ForumPostSerializer(_MineMixin, serializers.ModelSerializer):
    author = serializers.StringRelatedField(read_only=True)
    is_mine = serializers.SerializerMethodField()
    content = serializers.CharField(min_length=2, max_length=5000, trim_whitespace=True)

    class Meta:
        model = ForumPost
        fields = ['id', 'content', 'author', 'created_at', 'is_mine']
        read_only_fields = ['id', 'author', 'created_at']
