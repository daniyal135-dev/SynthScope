from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from analysis.models import AnalysisResult
from .models import PDAEntry
from .serializers import ArchiveSubmitSerializer, PDAEntrySerializer


def _is_moderator(user) -> bool:
    return bool(user.is_staff or getattr(user, 'role', '') in ('moderator', 'admin'))


class PDAEntryListView(generics.ListAPIView):
    """
    GET /api/archive/entries/?category=&verdict=&file_type=&search=   (public, approved only)
    New entries are created through POST /api/archive/submit/.
    """

    serializer_class = PDAEntrySerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        qs = PDAEntry.objects.filter(approved=True).select_related('submitted_by').order_by('-created_at')
        p = self.request.query_params
        category = p.get('category')
        if category and category != 'all':
            qs = qs.filter(category=category)
        verdict = p.get('verdict')
        if verdict:
            qs = qs.filter(analysis_data__verdict=verdict)
        file_type = p.get('file_type')
        if file_type:
            qs = qs.filter(analysis_data__file_type=file_type)
        search = (p.get('search') or '').strip()
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
        return qs


class MyPDAEntriesView(generics.ListAPIView):
    """GET /api/archive/mine/  the signed-in user's submissions, including pending ones."""

    serializer_class = PDAEntrySerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return PDAEntry.objects.filter(submitted_by=self.request.user).order_by('-created_at')


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def submit_to_archive(request):
    """
    POST /api/archive/submit/  {analysis_id, title, description, category}

    Publishes one of the caller's own analysis results to the public archive.
    Entries from regular users wait for moderator approval (Django admin);
    entries from moderators/staff are approved immediately.
    """
    serializer = ArchiveSubmitSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    analysis = get_object_or_404(AnalysisResult, pk=data['analysis_id'], user=request.user)

    if PDAEntry.objects.filter(submitted_by=request.user, analysis_data__analysis_id=analysis.id).exists():
        return Response(
            {'error': 'This analysis has already been submitted to the archive.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    text_excerpt = ''
    if analysis.file_type == 'text':
        text_excerpt = str((analysis.metadata or {}).get('text_content', ''))[:280]

    entry = PDAEntry.objects.create(
        title=data['title'],
        description=data['description'],
        category=data['category'],
        file_path=analysis.file_path or '',
        analysis_data={
            'analysis_id': analysis.id,
            'file_type': analysis.file_type,
            'verdict': analysis.verdict,
            'confidence': analysis.confidence,
            'heatmap_path': analysis.heatmap_path or '',
            'explanation': analysis.explanation or '',
            'text_excerpt': text_excerpt,
        },
        submitted_by=request.user,
        approved=_is_moderator(request.user),
    )
    return Response(PDAEntrySerializer(entry, context={'request': request}).data, status=status.HTTP_201_CREATED)
