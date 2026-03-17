import logging
import smtplib

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.utils import timezone

from approvals.models import RequestApproval
from notifications.models import Notification


logger = logging.getLogger(__name__)


def _get_portal_base_url():
    return getattr(settings, "PORTAL_BASE_URL", "http://localhost:5173").rstrip("/")


def _get_request_details(request_obj):
    payload = request_obj.payload_data or {}
    return {
        "request_number": request_obj.request_number,
        "request_type": request_obj.request_type or "N/A",
        "payable_to": payload.get("payable_to") or "N/A",
        "date": payload.get("date") or "N/A",
        "amount": payload.get("amount_rs") or "N/A",
        "purpose": payload.get("details_purpose") or request_obj.description or "N/A",
        "prepared_by": payload.get("prepared_by") or request_obj.created_by.username,
    }


def build_checker_notification_email_body(request_obj, approval):
    details = _get_request_details(request_obj)
    portal_base_url = _get_portal_base_url()
    approve_link = (
        f"{portal_base_url}/approval-action"
        f"?approval_id={approval.id}&action=approve"
    )
    reject_link = (
        f"{portal_base_url}/approval-action"
        f"?approval_id={approval.id}&action=reject"
    )

    return (
        "Hello,\n\n"
        "A maker request is waiting for your review.\n\n"
        f"Request Number: {details['request_number']}\n"
        f"Request Type: {details['request_type']}\n"
        f"Payable To: {details['payable_to']}\n"
        f"Date: {details['date']}\n"
        f"Amount: {details['amount']}\n"
        f"Purpose / Details: {details['purpose']}\n"
        f"Prepared By: {details['prepared_by']}\n\n"
        "Approve:\n"
        f"{approve_link}\n\n"
        "Reject:\n"
        f"{reject_link}\n"
    )


def send_checker_notification_email(request_obj, approval):
    checker = approval.checker
    checker_email = checker.email
    subject = f"Approval Required: {request_obj.request_number}"
    body = build_checker_notification_email_body(request_obj, approval)
    result = {
        "approval_id": approval.id,
        "checker_username": checker.username,
        "checker_email": checker_email,
        "success": False,
        "error": None,
    }

    Notification.objects.create(
        user=checker,
        title=subject,
        message=body,
        type="APPROVAL_REQUIRED",
        related_request_id=request_obj.id,
    )

    if not checker_email:
        result["error"] = f"Checker {checker.username} has no email address."
        logger.warning(
            "Skipping checker notification for approval %s because checker %s has no email.",
            approval.id,
            checker.username,
        )
        return result

    try:
        validate_email(checker_email)
    except ValidationError:
        result["error"] = f"Invalid recipient address: {checker_email}"
        logger.warning(
            "Skipping checker notification for approval %s because email %s is invalid.",
            approval.id,
            checker_email,
        )
        return result

    logger.info(
        "Attempting checker notification email for approval %s to %s.",
        approval.id,
        checker_email,
    )

    try:
        send_mail(
            subject=subject,
            message=body,
            from_email=getattr(settings, "DEFAULT_FROM_EMAIL", None),
            recipient_list=[checker_email],
            fail_silently=False,
        )
        if not approval.notified_at:
            approval.notified_at = timezone.now()
            approval.save(update_fields=["notified_at"])
        result["success"] = True
        logger.info(
            "Checker notification email sent successfully for approval %s to %s.",
            approval.id,
            checker_email,
        )
        return result
    except smtplib.SMTPException as exc:
        result["error"] = f"{exc.__class__.__name__}: {exc}"
        logger.exception(
            "SMTP error while sending checker notification for approval %s to %s.",
            approval.id,
            checker_email,
        )
        return result
    except Exception as exc:
        result["error"] = f"{exc.__class__.__name__}: {exc}"
        logger.exception(
            "Failed to send checker notification email for approval %s to %s.",
            approval.id,
            checker_email,
        )
        return result


def notify_checkers_on_submit(request_obj):
    approvals = (
        RequestApproval.objects.select_related("checker")
        .filter(request=request_obj)
        .order_by("checker_role")
    )

    total = 0
    sent = 0
    failed = 0
    errors = []
    attempted = []

    for approval in approvals:
        total += 1
        send_result = send_checker_notification_email(request_obj, approval)
        attempted.append(send_result)
        if send_result["success"]:
            sent += 1
        else:
            failed += 1
            if send_result["error"]:
                errors.append(send_result["error"])

    return {
        "total": total,
        "sent": sent,
        "failed": failed,
        "total_checkers": total,
        "emails_sent": sent,
        "emails_failed": failed,
        "errors": errors,
        "attempted": attempted,
    }
