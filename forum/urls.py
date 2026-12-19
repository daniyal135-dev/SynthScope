from django.urls import path
from .views import (
    ForumPostDetailView,
    ForumPostListCreateView,
    ForumThreadDetailView,
    ForumThreadListCreateView,
)

urlpatterns = [
    path('threads/', ForumThreadListCreateView.as_view(), name='forum-threads'),
    path('threads/<int:pk>/', ForumThreadDetailView.as_view(), name='forum-thread-detail'),
    path('threads/<int:thread_id>/posts/', ForumPostListCreateView.as_view(), name='forum-posts'),
    path('posts/<int:pk>/', ForumPostDetailView.as_view(), name='forum-post-detail'),
]
