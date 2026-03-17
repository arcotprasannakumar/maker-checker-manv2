# System Verification Report

## Overview

This document summarizes the verification completed for the Django + React Maker-Checker system, including the Outlook email notification integration using Microsoft Graph.

The goal was to validate the current implementation without disturbing the existing workflow.

## Areas Verified

### 1. Registration workflow

Verified that registration logic behaves as follows:

- `MAKER` registrations are automatically approved
- `CHECKER_1` registrations start as `PENDING`
- `ADMIN` registrations start as `PENDING`

Covered in:

- [users/tests.py](/e:/Arcot/maker-checker-system/backend/users/tests.py)

### 2. Request creation workflow

Verified that request creation:

- generates a `request_number`
- sets `current_status = DRAFT`
- keeps `created_by` controlled by the backend

Covered in:

- [maker_checker/tests.py](/e:/Arcot/maker-checker-system/backend/maker_checker/tests.py)

### 3. Request submission workflow

Verified that request submission:

- changes request status to `IN_REVIEW`
- populates `submitted_at`
- creates exactly 3 `RequestApproval` rows
- assigns:
  - `CHECKER_1`
  - `CHECKER_2`
  - `CHECKER_3`
- triggers:
  - `notify_checkers_on_submit(request_obj)`

Covered in:

- [maker_checker/tests.py](/e:/Arcot/maker-checker-system/backend/maker_checker/tests.py)

### 4. Approval decision workflow

Verified final decision logic:

- any rejection makes the request `REJECTED`
- all approvals make the request `APPROVED`

Covered in:

- [approvals/tests.py](/e:/Arcot/maker-checker-system/backend/approvals/tests.py)

### 5. Outlook notification implementation

Confirmed that Outlook email notification service exists and includes:

- `get_graph_access_token()`
- `send_outlook_mail()`
- `notify_checkers_on_submit()`

Confirmed that recipient emails are taken from:

- `approval.checker.email`

Confirmed that the notification is triggered from request submission logic.

Covered in:

- [notifications/outlook_service.py](/e:/Arcot/maker-checker-system/backend/notifications/outlook_service.py)
- [maker_checker/views.py](/e:/Arcot/maker-checker-system/backend/maker_checker/views.py)

## Test Execution

Executed backend test suite:

```bash
python manage.py test
```

Result:

- `7` tests found
- `7` tests passed

Executed Django system check:

```bash
python manage.py check
```

Result:

- `System check identified no issues (0 silenced).`

## Verification Status

### Confirmed working

- Registration rules for Maker, Checker, and Admin roles
- Request creation flow
- Request submission flow
- Approval row creation
- Notification trigger invocation
- Final approval/rejection logic
- Backend test suite execution

## Environment Gaps Still Present

The following items are not yet fully operational in the current environment:

### 1. Microsoft Graph runtime packages

The backend virtual environment currently does not have:

- `msal`
- `requests`

Because of this, live Outlook email delivery is not yet runnable in this environment.

### 2. Microsoft Graph credentials

The following settings are present in Django, but currently empty in the environment:

- `MS_TENANT_ID`
- `MS_CLIENT_ID`
- `MS_CLIENT_SECRET`
- `MS_SENDER_EMAIL`

### 3. PostgreSQL requirement

The current backend configuration uses SQLite, not PostgreSQL.

So PostgreSQL-specific verification is still pending.

### 4. Live Outlook delivery verification

The code path is implemented, but the following could not be verified live yet:

- Graph authentication success
- Microsoft Graph returning `202 Accepted`
- actual delivery into checker Outlook inboxes

## Important Note

This verification work did not change the existing core implementation logic.

The work added automated tests only, to validate the current behavior safely.

## Final Summary

Current status:

- Registration system verified
- Request lifecycle verified
- Approval decision logic verified
- Outlook notification trigger verified in code and tests
- Existing implementation preserved

Pending only for full production validation:

- install `msal`
- install `requests`
- configure Microsoft Graph credentials
- verify real Outlook delivery
- switch backend to PostgreSQL if required by deployment

