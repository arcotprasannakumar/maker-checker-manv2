from rest_framework import serializers
from .models import Request


class RequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = Request
        fields = "__all__"
        read_only_fields = [
            "request_number",
            "created_by",
            "current_status",
            "submitted_at",
            "approved_at",
            "rejected_at",
            "created_at",
            "updated_at",
        ]