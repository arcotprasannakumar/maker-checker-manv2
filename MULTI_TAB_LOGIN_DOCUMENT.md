# Multi-Tab Login Issue and Fix

## Problem

When you log in as `maker` in one tab and `checker` in another tab of the same browser, reloading one tab may open the other user's session.

Example:

1. Tab 1 logs in as `maker`
2. Tab 2 logs in as `checker`
3. Tab 1 reloads
4. Tab 1 now reads `checker` session data

## Why This Happens

The frontend was storing the logged-in user and auth token in `localStorage`.

`localStorage` is:

- shared by all tabs of the same browser
- shared for the same site origin
- overwritten when another tab saves the same keys

This project was using the same shared keys:

- `authToken`
- `user`

So when Tab 2 logged in, it replaced the values saved by Tab 1.

## Where It Was Happening

The shared session was coming from these places:

- [frontend/src/pages/LoginPage.jsx](/e:/Arcot/maker-checker-system/frontend/src/pages/LoginPage.jsx)
- [frontend/src/lib/api.js](/e:/Arcot/maker-checker-system/frontend/src/lib/api.js)
- [frontend/src/components/ProtectedRoute.jsx](/e:/Arcot/maker-checker-system/frontend/src/components/ProtectedRoute.jsx)
- [frontend/src/pages/HomePage.jsx](/e:/Arcot/maker-checker-system/frontend/src/pages/HomePage.jsx)

## Fix Applied

The frontend auth storage was moved from `localStorage` to `sessionStorage`.

`sessionStorage` is:

- isolated per browser tab
- preserved when the same tab is refreshed
- not shared across normal tabs

That means:

- Maker can stay logged in on one tab
- Checker can stay logged in on another tab
- Reloading the maker tab keeps maker
- Reloading the checker tab keeps checker

## Files Changed

- [frontend/src/lib/authStorage.js](/e:/Arcot/maker-checker-system/frontend/src/lib/authStorage.js)
- [frontend/src/lib/api.js](/e:/Arcot/maker-checker-system/frontend/src/lib/api.js)
- [frontend/src/components/ProtectedRoute.jsx](/e:/Arcot/maker-checker-system/frontend/src/components/ProtectedRoute.jsx)
- [frontend/src/pages/LoginPage.jsx](/e:/Arcot/maker-checker-system/frontend/src/pages/LoginPage.jsx)
- [frontend/src/pages/HomePage.jsx](/e:/Arcot/maker-checker-system/frontend/src/pages/HomePage.jsx)
- [frontend/src/pages/CheckerDashboardPage.jsx](/e:/Arcot/maker-checker-system/frontend/src/pages/CheckerDashboardPage.jsx)
- [frontend/src/pages/CheckerApprovalsPage.jsx](/e:/Arcot/maker-checker-system/frontend/src/pages/CheckerApprovalsPage.jsx)
- [frontend/src/pages/MakerDashboardPage.jsx](/e:/Arcot/maker-checker-system/frontend/src/pages/MakerDashboardPage.jsx)
- [frontend/src/pages/CreateRequestPage.jsx](/e:/Arcot/maker-checker-system/frontend/src/pages/CreateRequestPage.jsx)
- [frontend/src/pages/ApprovalActionPage.jsx](/e:/Arcot/maker-checker-system/frontend/src/pages/ApprovalActionPage.jsx)

## Important Note

This fix works for separate normal tabs that log in independently.

If a browser tab is duplicated, some browsers may copy the current `sessionStorage` into the duplicated tab at the moment of duplication. After that, each tab becomes separate again. For reliable testing, open a fresh new tab and log in manually.

## Recommended Test

1. Open Tab 1 and log in as `maker`
2. Open a fresh Tab 2 and log in as `checker`
3. Reload Tab 1
4. Confirm Tab 1 still shows maker
5. Reload Tab 2
6. Confirm Tab 2 still shows checker

## Summary

This was not a backend role bug. It was a frontend browser-storage design issue caused by shared `localStorage`.

Using `sessionStorage` fixes the multi-user multi-tab login problem for this application.
