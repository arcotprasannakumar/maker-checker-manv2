# Outlook Email Notification Implementation

## Overview

Implemented Microsoft Graph based Outlook email notifications for the Maker-Checker backend.

When a maker submits a request:

1. The request moves to `IN_REVIEW`
2. The backend creates `RequestApproval` rows for:
   - `CHECKER_1`
   - `CHECKER_2`
   - `CHECKER_3`
3. The backend sends one Outlook email to each assigned checker using the email stored on the user account

This implementation does not use SMTP. It uses:

- `msal`
- `requests`

## Files Updated

### 1. Notification service added

File: [notifications/outlook_service.py](/e:/Arcot/maker-checker-system/backend/notifications/outlook_service.py)

Added:

- `get_graph_access_token()`
- `send_outlook_mail()`
- `notify_checkers_on_submit()`

Responsibilities:

- Authenticate with Microsoft Graph using client credentials flow
- Send email from the fixed mailbox defined in settings
- Look up recipients from `approval.checker.email`
- Log failures without breaking request submission

## 2. Submit API updated

File: [maker_checker/views.py](/e:/Arcot/maker-checker-system/backend/maker_checker/views.py)

Updated the existing `submit()` action to call:

`notify_checkers_on_submit(request_obj)`

This call happens after approval rows are created and after the request is saved.

## 3. Settings updated

File: [config/settings.py](/e:/Arcot/maker-checker-system/backend/config/settings.py)

Added support for these environment variables:

- `MS_TENANT_ID`
- `MS_CLIENT_ID`
- `MS_CLIENT_SECRET`
- `MS_SENDER_EMAIL`

## Email Behavior

### Sender

Emails are sent from:

`MS_SENDER_EMAIL`

Expected example:

`maker-checker@company.com`

### Recipients

Recipients are not hardcoded.

Each email is sent to:

`approval.checker.email`

This means the system uses the email saved during registration for each checker.

### Subject

`Approval Required: {request_number}`

Example:

`Approval Required: REQ-20260315`

### Body

The email body contains:

- Request Number
- Title
- Type
- Portal link

Portal used:

`http://localhost:5173/checker-dashboard`

## Error Handling

If email sending fails:

- request submission continues
- the error is logged
- other checker emails still continue to send

This keeps approval creation and request submission safe even if Graph email delivery fails.

## Validation Performed

Ran Django system validation:

`python manage.py check`

Result:

`System check identified no issues (0 silenced).`

## Remaining Setup Required

The backend virtual environment currently does not have `msal` installed.

To make email sending work fully, install:

- `msal`
- `requests` if not already available in the runtime environment

Also set the following environment variables before running the backend:

- `MS_TENANT_ID`
- `MS_CLIENT_ID`
- `MS_CLIENT_SECRET`
- `MS_SENDER_EMAIL`

## Final Flow

Maker submits request:

1. Request status becomes `IN_REVIEW`
2. `RequestApproval` rows are created
3. `notify_checkers_on_submit(request_obj)` is called
4. The system fetches all approvals for the request
5. The system sends one Outlook email per checker

