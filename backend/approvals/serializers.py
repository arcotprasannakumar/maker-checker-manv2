from rest_framework import serializers
from .models import RequestApproval


class RequestApprovalSerializer(serializers.ModelSerializer):
    request_number = serializers.CharField(source="request.request_number", read_only=True)
    request_title = serializers.CharField(source="request.title", read_only=True)
    request_description = serializers.CharField(source="request.description", read_only=True)
    request_type = serializers.CharField(source="request.request_type", read_only=True)
    request_status = serializers.CharField(source="request.current_status", read_only=True)
    request_payload_data = serializers.JSONField(source="request.payload_data", read_only=True)
    prepared_by = serializers.SerializerMethodField()

    class Meta:
        model = RequestApproval
        fields = [
            "id",
            "request",
            "request_number",
            "request_title",
            "request_description",
            "request_type",
            "request_status",
            "request_payload_data",
            "prepared_by",
            "checker",
            "checker_role",
            "decision_status",
            "comments",
            "action_at",
            "notified_at",
        ]

    def get_prepared_by(self, obj):
        payload = obj.request.payload_data or {}
        return payload.get("prepared_by") or obj.request.created_by.username
