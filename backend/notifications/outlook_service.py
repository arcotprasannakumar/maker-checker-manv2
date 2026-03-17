import logging

from django.conf import settings

from approvals.models import RequestApproval
from notifications.models import Notification


logger = logging.getLogger(__name__)

GRAPH_SCOPE = ["https://graph.microsoft.com/.default"]
GRAPH_TOKEN_URL = "https://graph.microsoft.com/v1.0/users/{sender_email}/sendMail"


def get_graph_access_token():
    try:
        import msal
    except ImportError:
        logger.exception("MSAL is not installed. Outlook notifications are disabled.")
        return None

    tenant_id = getattr(settings, "MS_TENANT_ID", "")
    client_id = getattr(settings, "MS_CLIENT_ID", "")
    client_secret = getattr(settings, "MS_CLIENT_SECRET", "")

    if not all([tenant_id, client_id, client_secret]):
        logger.error("Microsoft Graph settings are incomplete. Outlook notifications are disabled.")
        return None

    authority = f"https://login.microsoftonline.com/{tenant_id}"
    app = msal.ConfidentialClientApplication(
        client_id=client_id,
        authority=authority,
        client_credential=client_secret,
    )

    result = app.acquire_token_for_client(scopes=GRAPH_SCOPE)
    access_token = result.get("access_token")

    if not access_token:
        logger.error(
            "Failed to acquire Microsoft Graph access token: %s",
            result.get("error_description") or result,
        )
        return None

    return access_token


def send_outlook_mail(to_email, subject, body):
    try:
        import requests
    except ImportError:
        logger.exception("Requests is not installed. Outlook notifications are disabled.")
        return False

    sender_email = getattr(settings, "MS_SENDER_EMAIL", "")
    if not sender_email:
        logger.error("MS_SENDER_EMAIL is not configured. Outlook notifications are disabled.")
        return False

    access_token = get_graph_access_token()
    if not access_token:
        return False

    endpoint = GRAPH_TOKEN_URL.format(sender_email=sender_email)
    payload = {
        "message": {
            "subject": subject,
            "body": {
                "contentType": "Text",
                "content": body,
            },
            "toRecipients": [
                {
                    "emailAddress": {
                        "address": to_email,
                    }
                }
            ],
        },
        "saveToSentItems": True,
    }
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json",
    }

    max_retries = max(1, getattr(settings, "OUTLOOK_MAX_RETRIES", 3))

    for attempt in range(1, max_retries + 1):
        try:
            response = requests.post(endpoint, headers=headers, json=payload, timeout=30)
            response.raise_for_status()
            return True
        except requests.RequestException:
            logger.exception(
                "Failed to send Outlook notification to %s on attempt %s/%s",
                to_email,
                attempt,
                max_retries,
            )

    return False


def notify_checkers_on_submit(request_obj):
    approvals = (
        RequestApproval.objects
        .select_related("checker")
        .filter(request=request_obj)
    )

    subject = f"Approval Required: {request_obj.request_number}"
    body = (
        "Hello,\n\n"
        "A new request requires your approval.\n\n"
        f"Request Number: {request_obj.request_number}\n"
        f"Title: {request_obj.title}\n"
        f"Type: {request_obj.request_type}\n\n"
        "Please login to review the request.\n\n"
        "Portal:\n"
        f"{getattr(settings, 'PORTAL_BASE_URL', 'http://127.0.0.1:5173')}/checker-dashboard"
    )

    for approval in approvals:
        checker_email = approval.checker.email
        Notification.objects.create(
            user=approval.checker,
            title=subject,
            message=body,
            type="APPROVAL_REQUIRED",
            related_request_id=request_obj.id,
        )

        if not checker_email:
            logger.warning(
                "Skipping Outlook notification for approval %s because checker %s has no email.",
                approval.id,
                approval.checker.username,
            )
            continue

        send_outlook_mail(
            to_email=checker_email,
            subject=subject,
            body=body,
        )
