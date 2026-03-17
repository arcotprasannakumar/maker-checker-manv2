from django.urls import path
from .views import (
    RegisterView,
    LoginView,
    PendingUsersView,
    ApproveUserView,
    RejectUserView,
)

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("pending-users/", PendingUsersView.as_view(), name="pending-users"),
    path("approve-user/<int:user_role_id>/", ApproveUserView.as_view(), name="approve-user"),
    path("reject-user/<int:user_role_id>/", RejectUserView.as_view(), name="reject-user"),
]