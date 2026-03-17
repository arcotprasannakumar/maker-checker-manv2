from uuid import uuid4

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from audit_logs.services import create_audit_log
from .models import Request
from .serializers import RequestSerializer
from approvals.models import RequestApproval
from notifications.services import notify_checkers_on_submit
from users.models import UserRole
from users.permissions import IsApprovedMaker


class RequestViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = RequestSerializer
    permission_classes = [IsApprovedMaker]

    def get_queryset(self):
        return Request.objects.filter(created_by=self.request.user).order_by("-created_at")

    def perform_create(self, serializer):
        request_number = f"REQ-{timezone.now().strftime('%Y%m%d%H%M%S')}-{uuid4().hex[:6].upper()}"
        request_obj = serializer.save(
            created_by=self.request.user,
            request_number=request_number,
            current_status="DRAFT",
        )
        create_audit_log(
            user=self.request.user,
            module_name="maker_checker",
            action="create_request",
            entity_type="Request",
            entity_id=request_obj.id,
            new_value={"current_status": request_obj.current_status, "request_number": request_obj.request_number},
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        request_obj = self.get_object()

        if request_obj.current_status != "DRAFT":
            return Response(
                {"detail": "Only draft requests can be edited."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(
            request_obj,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)

        old_snapshot = {
            "title": request_obj.title,
            "description": request_obj.description,
            "request_type": request_obj.request_type,
            "payload_data": request_obj.payload_data,
        }

        updated_request = serializer.save()
        create_audit_log(
            user=request.user,
            module_name="maker_checker",
            action="update_request",
            entity_type="Request",
            entity_id=updated_request.id,
            old_value=old_snapshot,
            new_value={
                "title": updated_request.title,
                "description": updated_request.description,
                "request_type": updated_request.request_type,
                "payload_data": updated_request.payload_data,
            },
        )

        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        with transaction.atomic():
            request_obj = get_object_or_404(
                self.get_queryset().select_for_update(),
                pk=pk,
            )

            if request_obj.current_status != "DRAFT":
                return Response(
                    {"detail": "Only draft requests can be submitted."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            checker_roles = ["CHECKER_1", "CHECKER_2", "CHECKER_3"]
            assigned_checker_ids = set()

            for role_name in checker_roles:
                checker_user_role = (
                    UserRole.objects
                    .select_related("user", "role")
                    .filter(role__name=role_name, status="APPROVED")
                    .first()
                )

                if not checker_user_role:
                    return Response(
                        {"detail": f"No approved user found for role {role_name}."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                if checker_user_role.user_id == request.user.id:
                    return Response(
                        {"detail": f"Self-approval is not allowed for role {role_name}."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                if checker_user_role.user_id in assigned_checker_ids:
                    return Response(
                        {"detail": "Each checker stage must be assigned to a different approved user."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                assigned_checker_ids.add(checker_user_role.user_id)
                RequestApproval.objects.get_or_create(
                    request=request_obj,
                    checker=checker_user_role.user,
                    defaults={
                        "checker_role": role_name,
                        "decision_status": "PENDING",
                    },
                )

            old_status = request_obj.current_status
            request_obj.current_status = "IN_REVIEW"
            request_obj.submitted_at = timezone.now()
            request_obj.save(update_fields=["current_status", "submitted_at", "updated_at"])
            create_audit_log(
                user=request.user,
                module_name="maker_checker",
                action="submit_request",
                entity_type="Request",
                entity_id=request_obj.id,
                old_value={"current_status": old_status},
                new_value={"current_status": request_obj.current_status},
            )

        notification_result = notify_checkers_on_submit(request_obj)

        detail = f"Request {request_obj.request_number} submitted successfully."
        if notification_result["failed"] > 0:
            detail = (
                f"{detail} Email sent to {notification_result['sent']} of "
                f"{notification_result['total']} assigned checkers."
            )
            if notification_result["errors"]:
                detail = f"{detail} Errors: {'; '.join(notification_result['errors'])}"

        return Response(
            {
                "detail": detail,
                "notifications": notification_result,
            },
            status=status.HTTP_200_OK,
        )
