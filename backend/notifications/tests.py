import smtplib
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.models import User
from django.core import mail
from django.test import TestCase, override_settings

from approvals.models import RequestApproval
from maker_checker.models import Request
from notifications.models import Notification
from notifications.services import (
    build_checker_notification_email_body,
    notify_checkers_on_submit,
    send_checker_notification_email,
)


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="noreply@example.com",
    PORTAL_BASE_URL="http://localhost:5173",
)
class CheckerNotificationEmailTests(TestCase):
    def setUp(self):
        self.maker = User.objects.create_user(
            username="maker_user",
            email="maker@example.com",
            password="StrongPass123!",
        )
        self.checker = User.objects.create_user(
            username="checker_one",
            email="checker1@example.com",
            password="StrongPass123!",
        )
        self.request_obj = Request.objects.create(
            request_number="REQ-EMAIL-001",
            title="Expense Request",
            description="Office supplies purchase",
            request_type="EXPENDITURE",
            payload_data={
                "payable_to": "ABC Traders",
                "date": "2026-03-16",
                "amount_rs": "2500",
                "details_purpose": "Purchase printer cartridges",
                "prepared_by": "maker_user",
            },
            created_by=self.maker,
            current_status="IN_REVIEW",
        )
        self.approval = RequestApproval.objects.create(
            request=self.request_obj,
            checker=self.checker,
            checker_role="CHECKER_1",
            decision_status="PENDING",
        )

    def test_build_checker_notification_email_body_includes_details_and_links(self):
        body = build_checker_notification_email_body(self.request_obj, self.approval)

        self.assertIn("Request Number: REQ-EMAIL-001", body)
        self.assertIn("Request Type: EXPENDITURE", body)
        self.assertIn("Payable To: ABC Traders", body)
        self.assertIn("Date: 2026-03-16", body)
        self.assertIn("Amount: 2500", body)
        self.assertIn("Purpose / Details: Purchase printer cartridges", body)
        self.assertIn("Prepared By: maker_user", body)
        self.assertIn(
            f"http://localhost:5173/approval-action?approval_id={self.approval.id}&action=approve",
            body,
        )
        self.assertIn(
            f"http://localhost:5173/approval-action?approval_id={self.approval.id}&action=reject",
            body,
        )

    def test_send_checker_notification_email_sends_mail_and_creates_notification(self):
        sent = send_checker_notification_email(self.request_obj, self.approval)

        self.assertTrue(sent["success"])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.checker.email])
        self.assertEqual(mail.outbox[0].from_email, settings.DEFAULT_FROM_EMAIL)
        self.assertTrue(
            Notification.objects.filter(
                user=self.checker,
                related_request_id=self.request_obj.id,
                type="APPROVAL_REQUIRED",
            ).exists()
        )

        self.approval.refresh_from_db()
        self.assertIsNotNone(self.approval.notified_at)

    def test_send_checker_notification_email_reports_missing_email(self):
        self.checker.email = ""
        self.checker.save(update_fields=["email"])

        result = send_checker_notification_email(self.request_obj, self.approval)

        self.assertFalse(result["success"])
        self.assertEqual(
            result["error"],
            f"Checker {self.checker.username} has no email address.",
        )

    @patch("notifications.services.send_mail", side_effect=smtplib.SMTPAuthenticationError(535, b"Auth failed"))
    def test_send_checker_notification_email_reports_smtp_error(self, mock_send_mail):
        result = send_checker_notification_email(self.request_obj, self.approval)

        self.assertFalse(result["success"])
        self.assertIn("SMTPAuthenticationError", result["error"])
        mock_send_mail.assert_called_once()

    def test_notify_checkers_on_submit_sends_one_email_per_checker(self):
        second_checker = User.objects.create_user(
            username="checker_two",
            email="checker2@example.com",
            password="StrongPass123!",
        )
        RequestApproval.objects.create(
            request=self.request_obj,
            checker=second_checker,
            checker_role="CHECKER_2",
            decision_status="PENDING",
        )

        result = notify_checkers_on_submit(self.request_obj)

        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(result["total"], 2)
        self.assertEqual(result["sent"], 2)
        self.assertEqual(result["failed"], 0)
        self.assertEqual(result["emails_sent"], 2)
        self.assertEqual(result["emails_failed"], 0)
        self.assertEqual(result["errors"], [])
