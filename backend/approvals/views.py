from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from audit_logs.services import create_audit_log
from .models import RequestApproval
from .serializers import RequestApprovalSerializer
from users.permissions import IsApprovedChecker


class PendingApprovalsView(generics.ListAPIView):
    serializer_class = RequestApprovalSerializer
    permission_classes = [IsApprovedChecker]

    def get_queryset(self):
        return (
            RequestApproval.objects
            .select_related("request", "checker")
            .filter(checker=self.request.user)
            .order_by("-request__created_at")
        )


class ApprovalDetailView(generics.RetrieveAPIView):
    serializer_class = RequestApprovalSerializer
    permission_classes = [IsApprovedChecker]
    lookup_url_kwarg = "approval_id"

    def get_queryset(self):
        return (
            RequestApproval.objects
            .select_related("request", "checker", "request__created_by")
            .filter(checker=self.request.user)
        )


def update_request_final_status(request_obj):
    approvals = RequestApproval.objects.filter(request=request_obj)

    if approvals.filter(decision_status="REJECTED").exists():
        request_obj.current_status = "REJECTED"
        request_obj.rejected_at = timezone.now()
        request_obj.approved_at = None
        request_obj.save(update_fields=["current_status", "rejected_at", "approved_at", "updated_at"])
        return

    total_approvals = approvals.count()
    approved_count = approvals.filter(decision_status="APPROVED").count()

    if total_approvals > 0 and approved_count == total_approvals:
        request_obj.current_status = "APPROVED"
        request_obj.approved_at = timezone.now()
        request_obj.rejected_at = None
        request_obj.save(update_fields=["current_status", "approved_at", "rejected_at", "updated_at"])
        return

    request_obj.current_status = "IN_REVIEW"
    request_obj.save(update_fields=["current_status", "updated_at"])


class ApproveRequestView(APIView):
    permission_classes = [IsApprovedChecker]

    def post(self, request, approval_id):
        with transaction.atomic():
            approval = get_object_or_404(
                RequestApproval.objects.select_for_update().select_related("request"),
                id=approval_id,
                checker=request.user,
            )

            if approval.request.created_by_id == request.user.id:
                return Response(
                    {"detail": "Self-approval is not allowed."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if approval.request.current_status != "IN_REVIEW":
                return Response(
                    {"detail": "Only requests in review can be approved."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if approval.decision_status != "PENDING":
                return Response(
                    {"detail": "This approval has already been processed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            old_decision = approval.decision_status
            old_request_status = approval.request.current_status
            approval.decision_status = "APPROVED"
            approval.comments = request.data.get("comments", "")
            approval.action_at = timezone.now()
            approval.save(update_fields=["decision_status", "comments", "action_at"])

            update_request_final_status(approval.request)
            approval.request.refresh_from_db(fields=["current_status", "approved_at", "rejected_at"])
            create_audit_log(
                user=request.user,
                module_name="approvals",
                action="approve_request",
                entity_type="RequestApproval",
                entity_id=approval.id,
                old_value={"decision_status": old_decision, "request_status": old_request_status},
                new_value={"decision_status": approval.decision_status, "request_status": approval.request.current_status},
            )

        return Response(
            {"detail": f"Approval {approval.id} approved successfully."},
            status=status.HTTP_200_OK,
        )


class RejectRequestView(APIView):
    permission_classes = [IsApprovedChecker]

    def post(self, request, approval_id):
        with transaction.atomic():
            approval = get_object_or_404(
                RequestApproval.objects.select_for_update().select_related("request"),
                id=approval_id,
                checker=request.user,
            )

            if approval.request.created_by_id == request.user.id:
                return Response(
                    {"detail": "Self-approval is not allowed."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if approval.request.current_status != "IN_REVIEW":
                return Response(
                    {"detail": "Only requests in review can be rejected."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if approval.decision_status != "PENDING":
                return Response(
                    {"detail": "This approval has already been processed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            rejection_reason = (request.data.get("comments") or "").strip()
            if not rejection_reason:
                return Response(
                    {"detail": "Rejection reason is required."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            old_decision = approval.decision_status
            old_request_status = approval.request.current_status
            approval.decision_status = "REJECTED"
            approval.comments = rejection_reason
            approval.action_at = timezone.now()
            approval.save(update_fields=["decision_status", "comments", "action_at"])

            update_request_final_status(approval.request)
            approval.request.refresh_from_db(fields=["current_status", "approved_at", "rejected_at"])
            create_audit_log(
                user=request.user,
                module_name="approvals",
                action="reject_request",
                entity_type="RequestApproval",
                entity_id=approval.id,
                old_value={"decision_status": old_decision, "request_status": old_request_status},
                new_value={"decision_status": approval.decision_status, "request_status": approval.request.current_status},
            )

        return Response(
            {"detail": f"Approval {approval.id} rejected successfully."},
            status=status.HTTP_200_OK,
        )
