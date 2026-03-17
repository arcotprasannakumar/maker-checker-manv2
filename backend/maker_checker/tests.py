from unittest.mock import patch

from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase

from audit_logs.models import AuditLog
from approvals.models import RequestApproval
from maker_checker.models import Request
from users.models import Role, UserRole


class RequestLifecycleTests(APITestCase):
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

        self.checkers = []
        for role_name, username, email in [
            ("CHECKER_1", "checker1", "checker1@example.com"),
            ("CHECKER_2", "checker2", "checker2@example.com"),
            ("CHECKER_3", "checker3", "checker3@example.com"),
        ]:
            checker = User.objects.create_user(
                username=username,
                email=email,
                password="StrongPass123!",
            )
            UserRole.objects.create(
                user=checker,
                role=Role.objects.get(name=role_name),
                status="APPROVED",
            )
            self.checkers.append(checker)

        self.client.force_authenticate(user=self.maker)

    def test_request_creation_generates_draft_and_backend_owned_creator(self):
        response = self.client.post(
            "/api/maker-checker/requests/",
            {
                "title": "Finance Approval",
                "description": "Quarterly budget request",
                "request_type": "BUDGET",
                "payload_data": {"amount": 1000},
                "created_by": 9999,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        request_obj = Request.objects.get(id=response.data["id"])

        self.assertEqual(request_obj.current_status, "DRAFT")
        self.assertIsNotNone(request_obj.request_number)
        self.assertEqual(request_obj.created_by, self.maker)

    def test_request_creation_requires_authenticated_maker(self):
        self.client.force_authenticate(user=None)
        response = self.client.post(
            "/api/maker-checker/requests/",
            {
                "title": "Frontend Draft",
                "description": "Created from local user context",
                "request_type": "GENERAL",
                "payload_data": {"source": "frontend"},
                "created_by": self.maker.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    @patch("maker_checker.views.notify_checkers_on_submit")
    def test_request_submit_creates_three_approvals_and_triggers_notification(self, mock_notify):
        mock_notify.return_value = {
            "total": 3,
            "sent": 3,
            "failed": 0,
            "total_checkers": 3,
            "emails_sent": 3,
            "emails_failed": 0,
            "errors": [],
            "attempted": [],
        }
        request_obj = Request.objects.create(
            request_number="REQ-TEST-001",
            title="New Vendor Setup",
            description="Vendor onboarding request",
            request_type="VENDOR",
            payload_data={"vendor": "Acme"},
            created_by=self.maker,
            current_status="DRAFT",
        )

        response = self.client.post(
            f"/api/maker-checker/requests/{request_obj.id}/submit/",
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        request_obj.refresh_from_db()

        self.assertEqual(request_obj.current_status, "IN_REVIEW")
        self.assertIsNotNone(request_obj.submitted_at)

        approvals = RequestApproval.objects.filter(request=request_obj).order_by("checker_role")
        self.assertEqual(approvals.count(), 3)
        self.assertEqual(
            list(approvals.values_list("checker_role", flat=True)),
            ["CHECKER_1", "CHECKER_2", "CHECKER_3"],
        )
        self.assertEqual(
            list(approvals.values_list("checker__email", flat=True)),
            ["checker1@example.com", "checker2@example.com", "checker3@example.com"],
        )
        mock_notify.assert_called_once_with(request_obj)
        self.assertEqual(response.data["notifications"]["total"], 3)
        self.assertEqual(response.data["notifications"]["sent"], 3)
        self.assertEqual(response.data["notifications"]["emails_sent"], 3)

    @patch("maker_checker.views.notify_checkers_on_submit")
    def test_request_submit_rejects_self_approval_assignment(self, mock_notify):
        mock_notify.return_value = {
            "total": 0,
            "sent": 0,
            "failed": 0,
            "total_checkers": 0,
            "emails_sent": 0,
            "emails_failed": 0,
            "errors": [],
            "attempted": [],
        }
        self.client.force_authenticate(user=None)
        privileged_user = User.objects.create_user(
            username="hybrid_user",
            email="hybrid@example.com",
            password="StrongPass123!",
        )
        UserRole.objects.create(
            user=privileged_user,
            role=Role.objects.get(name="MAKER"),
            status="APPROVED",
        )
        UserRole.objects.create(
            user=privileged_user,
            role=Role.objects.get(name="CHECKER_1"),
            status="APPROVED",
        )
        UserRole.objects.filter(
            role=Role.objects.get(name="CHECKER_1"),
            user=self.checkers[0],
        ).delete()

        request_obj = Request.objects.create(
            request_number="REQ-TEST-SELF-001",
            title="Self Approval Attempt",
            description="Should fail",
            request_type="ACCESS",
            payload_data={},
            created_by=privileged_user,
            current_status="DRAFT",
        )

        self.client.force_authenticate(user=privileged_user)
        response = self.client.post(
            f"/api/maker-checker/requests/{request_obj.id}/submit/",
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Self-approval is not allowed", response.data["detail"])
        mock_notify.assert_not_called()

    @patch("maker_checker.views.notify_checkers_on_submit")
    def test_submitted_request_appears_in_maker_filtered_list(self, mock_notify):
        mock_notify.return_value = {
            "total": 3,
            "sent": 3,
            "failed": 0,
            "total_checkers": 3,
            "emails_sent": 3,
            "emails_failed": 0,
            "errors": [],
            "attempted": [],
        }
        request_obj = Request.objects.create(
            request_number="REQ-TEST-002",
            title="Access Change",
            description="Access update request",
            request_type="ACCESS",
            payload_data={"system": "ERP"},
            created_by=self.maker,
            current_status="DRAFT",
        )

        submit_response = self.client.post(
            f"/api/maker-checker/requests/{request_obj.id}/submit/",
            format="json",
        )
        self.assertEqual(submit_response.status_code, status.HTTP_200_OK)

        list_response = self.client.get(
            f"/api/maker-checker/requests/?created_by={self.maker.id}"
        )

        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_response.data), 1)
        self.assertEqual(list_response.data[0]["id"], request_obj.id)
        self.assertEqual(list_response.data[0]["current_status"], "IN_REVIEW")

    @patch("maker_checker.views.notify_checkers_on_submit")
    def test_submit_response_includes_email_warning_when_some_notifications_fail(self, mock_notify):
        mock_notify.return_value = {
            "total": 3,
            "sent": 1,
            "failed": 2,
            "total_checkers": 3,
            "emails_sent": 1,
            "emails_failed": 2,
            "errors": ["SMTPAuthenticationError: auth failed", "Invalid recipient address"],
            "attempted": [],
        }
        request_obj = Request.objects.create(
            request_number="REQ-TEST-EMAIL-001",
            title="Email Warning",
            description="Should include email warning",
            request_type="ACCESS",
            payload_data={"payable_to": "ABC"},
            created_by=self.maker,
            current_status="DRAFT",
        )

        response = self.client.post(
            f"/api/maker-checker/requests/{request_obj.id}/submit/",
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["notifications"]["total"], 3)
        self.assertEqual(response.data["notifications"]["sent"], 1)
        self.assertEqual(response.data["notifications"]["failed"], 2)
        self.assertEqual(response.data["notifications"]["emails_failed"], 2)
        self.assertEqual(
            response.data["notifications"]["errors"],
            ["SMTPAuthenticationError: auth failed", "Invalid recipient address"],
        )
        self.assertIn("Email sent to 1 of 3 assigned checkers.", response.data["detail"])
        self.assertIn("Errors:", response.data["detail"])

    def test_request_creation_writes_audit_log(self):
        response = self.client.post(
            "/api/maker-checker/requests/",
            {
                "title": "Audit Request",
                "description": "Track creation",
                "request_type": "AUDIT",
                "payload_data": {"field": "value"},
                "created_by": 9999,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        request_obj = Request.objects.get(id=response.data["id"])
        self.assertTrue(
            AuditLog.objects.filter(
                entity_type="Request",
                entity_id=str(request_obj.id),
                action="create_request",
            ).exists()
        )

    def test_draft_request_can_be_updated_by_creator(self):
        request_obj = Request.objects.create(
            request_number="REQ-EDIT-001",
            title="Old Title",
            description="Old description",
            request_type="EXPENDITURE",
            payload_data={"payable_to": "Old Vendor", "amount_rs": "100"},
            created_by=self.maker,
            current_status="DRAFT",
        )

        response = self.client.patch(
            f"/api/maker-checker/requests/{request_obj.id}/",
            {
                "title": "Expense Request",
                "description": "Expense voucher request",
                "request_type": "EXPENDITURE",
                "payload_data": {
                    "payable_to": "Updated Vendor",
                    "amount_rs": "2500",
                },
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        request_obj.refresh_from_db()
        self.assertEqual(request_obj.title, "Expense Request")
        self.assertEqual(request_obj.payload_data["payable_to"], "Updated Vendor")
        self.assertEqual(request_obj.current_status, "DRAFT")
        self.assertTrue(
            AuditLog.objects.filter(
                entity_type="Request",
                entity_id=str(request_obj.id),
                action="update_request",
            ).exists()
        )

    def test_non_draft_request_cannot_be_updated(self):
        request_obj = Request.objects.create(
            request_number="REQ-EDIT-002",
            title="Locked Request",
            description="Submitted request",
            request_type="EXPENDITURE",
            payload_data={"payable_to": "Vendor"},
            created_by=self.maker,
            current_status="IN_REVIEW",
        )

        response = self.client.patch(
            f"/api/maker-checker/requests/{request_obj.id}/",
            {"title": "Changed"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["detail"], "Only draft requests can be edited.")
