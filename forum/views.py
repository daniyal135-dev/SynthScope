from django.db.models import Count, F, Max, Q
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied

from .models import ForumThread, ForumPost
from .serializers import ForumThreadSerializer, ForumPostSerializer


class IsAuthorOrStaffOrReadOnly(permissions.BasePermission):
    """Anyone may read; only the author (or staff/moderators) may delete."""

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        return bool(
            user and user.is_authenticated
            and (obj.author_id == user.id or user.is_staff or getattr(user, 'role', '') in ('moderator', 'admin'))
        )


def _thread_queryset():
    return ForumThread.objects.select_related('author').annotate(
        post_count=Count('posts', distinct=True),
        last_activity=Coalesce(Max('posts__created_at'), F('created_at')),
    )


class ForumThreadListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/forum/threads/?category=&search=&sort=active|new|popular  (public)
    POST /api/forum/threads/  {title, content, category}               (signed in)
    """

    serializer_class = ForumThreadSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = _thread_queryset()
        params = self.request.query_params
        category = params.get('category')
        if category and category != 'all':
            qs = qs.filter(category=category)
        search = (params.get('search') or '').strip()
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(content__icontains=search))
        sort = params.get('sort', 'active')
        order = {
            'new': '-created_at',
            'popular': '-view_count',
        }.get(sort, '-last_activity')
        return qs.order_by('-is_pinned', order, '-id')

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


class ForumThreadDetailView(generics.RetrieveDestroyAPIView):
    """GET (counts a view) / DELETE (author or moderator) a single thread."""

    serializer_class = ForumThreadSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsAuthorOrStaffOrReadOnly]

    def get_queryset(self):
        return _thread_queryset()

    def retrieve(self, request, *args, **kwargs):
        ForumThread.objects.filter(pk=kwargs['pk']).update(view_count=F('view_count') + 1)
        return super().retrieve(request, *args, **kwargs)


class ForumPostListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/forum/threads/<id>/posts/   (public, oldest first, not paginated)
    POST /api/forum/threads/<id>/posts/   {content}  (signed in; rejected if thread is locked)
    """

    serializer_class = ForumPostSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    pagination_class = None

    def _thread(self):
        return get_object_or_404(ForumThread, pk=self.kwargs['thread_id'])

    def get_queryset(self):
        return ForumPost.objects.filter(thread=self._thread()).select_related('author')

    def perform_create(self, serializer):
        thread = self._thread()
        if thread.is_locked:
            raise PermissionDenied('This thread is locked.')
        serializer.save(thread=thread, author=self.request.user)


class ForumPostDetailView(generics.DestroyAPIView):
    """DELETE /api/forum/posts/<id>/ (author or moderator)."""

    queryset = ForumPost.objects.all()
    permission_classes = [permissions.IsAuthenticated, IsAuthorOrStaffOrReadOnly]
