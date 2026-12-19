from rest_framework import serializers
from .models import PDAEntry


class PDAEntrySerializer(serializers.ModelSerializer):
    """Public archive entry. `approved` and `analysis_data` are server-controlled."""

    submitted_by = serializers.StringRelatedField(read_only=True)
    verdict = serializers.SerializerMethodField()
    confidence = serializers.SerializerMethodField()
    file_type = serializers.SerializerMethodField()
    heatmap_path = serializers.SerializerMethodField()
    text_excerpt = serializers.SerializerMethodField()

    class Meta:
        model = PDAEntry
        fields = [
            'id', 'title', 'description', 'category', 'file_path', 'file_type', 'verdict',
            'confidence', 'heatmap_path', 'text_excerpt', 'submitted_by', 'approved', 'created_at',
        ]
        read_only_fields = fields

    def _analysis(self, obj):
        return obj.analysis_data or {}

    def get_verdict(self, obj):
        return self._analysis(obj).get('verdict')

    def get_confidence(self, obj):
        return self._analysis(obj).get('confidence')

    def get_file_type(self, obj):
        return self._analysis(obj).get('file_type')

    def get_heatmap_path(self, obj):
        return self._analysis(obj).get('heatmap_path') or None

    def get_text_excerpt(self, obj):
        return self._analysis(obj).get('text_excerpt') or None


class ArchiveSubmitSerializer(serializers.Serializer):
    analysis_id = serializers.IntegerField()
    title = serializers.CharField(min_length=4, max_length=200, trim_whitespace=True)
    description = serializers.CharField(min_length=10, max_length=2000, trim_whitespace=True)
    category = serializers.ChoiceField(choices=[c[0] for c in PDAEntry.CATEGORY_CHOICES])
