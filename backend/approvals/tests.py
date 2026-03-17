from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase

from audit_logs.models import AuditLog
from approvals.models import RequestApproval
from maker_checker.models import Request
from users.models import Role, UserRole


class ApprovalDecisionTests(APITestCase):
    def setUp(self):
        for role_name in ["MAKER", "CHECKER_1", "CHECKER_2", "CHECKER_3", "ADMIN"]:
            Role.objects.get_or_create(name=role_name)

        self.maker = User.objects.create_user(
            username="maker_user",
            email="maker@example.com",
            password="StrongPass123!",
        )
        UserRole.objects.create(
            user=self.maker,
            role=Role.objects.get(name="MAKER"),
            status="APPROVED",
        )

        self.request_obj = Request.objects.create(
            request_number="REQ-APP-001",
            title="Policy Update",
            description="Update internal policy",
            request_type="POLICY",
            payload_data={"version": 2},
            created_by=self.maker,
            current_status="IN_REVIEW",
        )

        self.approvals = []
        for role_name, username in [
            ("CHECKER_1", "checker1"),
            ("CHECKER_2", "checker2"),
            ("CHECKER_3", "checker3"),
        ]:
            checker = User.objects.create_user(
                username=username,
                email=f"{username}@example.com",
                password="StrongPass123!",
            )
            UserRole.objects.create(
                user=checker,
                role=Role.objects.get(name=role_name),
                status="APPROVED",
            )
            self.approvals.append(
                RequestApproval.objects.create(
                    request=self.request_obj,
                    checker=checker,
                    checker_role=role_name,
                    decision_status="PENDING",
                )
            )
        self.client.force_authenticate(user=self.approvals[0].checker)

    def test_any_rejection_marks_request_rejected(self):
        response = self.client.post(
            f"/api/approvals/reject/{self.approvals[0].id}/",
            {"comments": "Rejected for correction"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.request_obj.refresh_from_db()
        self.approvals[0].refresh_from_db()

        self.assertEqual(self.approvals[0].decision_status, "REJECTED")
        self.assertEqual(self.request_obj.current_status, "REJECTED")
        self.assertIsNotNone(self.request_obj.rejected_at)
        self.assertTrue(
            AuditLog.objects.filter(
                entity_type="RequestApproval",
                entity_id=str(self.approvals[0].id),
                action="reject_request",
            ).exists()
        )

    def test_rejection_requires_reason(self):
        response = self.client.post(
            f"/api/approvals/reject/{self.approvals[0].id}/",
            {"comments": "   "},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["detail"], "Rejection reason is required.")

        self.approvals[0].refresh_from_db()
        self.request_obj.refresh_from_db()
        self.assertEqual(self.approvals[0].decision_status, "PENDING")
        self.assertEqual(self.request_obj.current_status, "IN_REVIEW")

    def test_all_approvals_mark_request_approved(self):
        for approval in self.approvals:
            self.client.force_authenticate(user=approval.checker)
            response = self.client.post(
                f"/api/approvals/approve/{approval.id}/",
                {"comments": "Approved"},
                format="json",
            )
            self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.request_obj.refresh_from_db()

        self.assertEqual(self.request_obj.current_status, "APPROVED")
        self.assertIsNotNone(self.request_obj.approved_at)

    def test_checker_cannot_approve_someone_elses_assignment(self):
        other_checker = self.approvals[1].checker
        self.client.force_authenticate(user=other_checker)

        response = self.client.post(
            f"/api/approvals/approve/{self.approvals[0].id}/",
            {"comments": "Unauthorized"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_checker_can_load_assigned_approval_details(self):
        response = self.client.get(f"/api/approvals/{self.approvals[0].id}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], self.approvals[0].id)
        self.assertEqual(response.data["request_number"], self.request_obj.request_number)
        self.assertEqual(response.data["request_type"], self.request_obj.request_type)
        self.assertEqual(response.data["request_status"], self.request_obj.current_status)
        self.assertEqual(response.data["prepared_by"], self.maker.username)
        self.assertEqual(response.data["request_payload_data"], {"version": 2})

    def test_checker_cannot_load_someone_elses_approval_details(self):
        other_checker = self.approvals[1].checker
        self.client.force_authenticate(user=other_checker)

        response = self.client.get(f"/api/approvals/{self.approvals[0].id}/")

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_self_approval_is_blocked(self):
        hybrid_user = User.objects.create_user(
            username="hybrid_checker",
            email="hybrid_checker@example.com",
            password="StrongPass123!",
        )
        UserRole.objects.create(
            user=hybrid_user,
            role=Role.objects.get(name="MAKER"),
            status="APPROVED",
        )
        UserRole.objects.create(
            user=hybrid_user,
            role=Role.objects.get(name="CHECKER_1"),
            status="APPROVED",
        )
        request_obj = Request.objects.create(
            request_number="REQ-APP-SELF",
            title="Hybrid Request",
            description="Hybrid role request",
            request_type="ACCESS",
            payload_data={},
            created_by=hybrid_user,
            current_status="IN_REVIEW",
        )
        approval = RequestApproval.objects.create(
            request=request_obj,
            checker=hybrid_user,
            checker_role="CHECKER_1",
            decision_status="PENDING",
        )

        self.client.force_authenticate(user=hybrid_user)
        response = self.client.post(
            f"/api/approvals/approve/{approval.id}/",
            {"comments": "Should fail"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        approval.refresh_from_db()
        self.assertEqual(approval.decision_status, "PENDING")
