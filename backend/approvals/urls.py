from django.urls import path
from .views import ApprovalDetailView, PendingApprovalsView, ApproveRequestView, RejectRequestView

urlpatterns = [
    path("pending/", PendingApprovalsView.as_view(), name="pending-approvals"),
    path("<int:approval_id>/", ApprovalDetailView.as_view(), name="approval-detail"),
    path("approve/<int:approval_id>/", ApproveRequestView.as_view(), name="approve-request"),
    path("reject/<int:approval_id>/", RejectRequestView.as_view(), name="reject-request"),
]
