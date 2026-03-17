from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework import generics, permissions, status
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView

from audit_logs.services import create_audit_log
from .serializers import RegisterSerializer, LoginSerializer
from .models import UserRole
from .permissions import IsApprovedAdmin


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class LoginView(generics.GenericAPIView):
    serializer_class = LoginSerializer
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        username = serializer.validated_data["username"]
        password = serializer.validated_data["password"]

        user = authenticate(username=username, password=password)

        if not user:
            return Response(
                {"detail": "Invalid username or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        user_roles = UserRole.objects.filter(user=user).select_related("role")

        if not user_roles.exists():
            return Response(
                {"detail": "No role assigned to this user."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if user_roles.filter(status="REJECTED").exists():
            return Response(
                {"detail": "Your account request was rejected."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if user_roles.filter(status="PENDING").exists():
            return Response(
                {"detail": "Your account is waiting for admin approval."},
                status=status.HTTP_403_FORBIDDEN,
            )

        approved_roles = list(
            user_roles.filter(status="APPROVED").values_list("role__name", flat=True)
        )
        token, _ = Token.objects.get_or_create(user=user)

        return Response(
            {
                "message": "Login successful.",
                "token": token.key,
                "user": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                    "roles": approved_roles,
                },
            },
            status=status.HTTP_200_OK,
        )


class PendingUsersView(APIView):
    permission_classes = [IsApprovedAdmin]

    def get(self, request):
        pending_users = UserRole.objects.filter(status="PENDING").select_related("user", "role")

        data = [
            {
                "user_role_id": item.id,
                "user_id": item.user.id,
                "username": item.user.username,
                "email": item.user.email,
                "role": item.role.name,
                "status": item.status,
            }
            for item in pending_users
        ]

        return Response(data, status=status.HTTP_200_OK)


class ApproveUserView(APIView):
    permission_classes = [IsApprovedAdmin]

    def post(self, request, user_role_id):
        try:
            user_role = UserRole.objects.select_related("user", "role").get(id=user_role_id)
        except UserRole.DoesNotExist:
            return Response(
                {"detail": "User role not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if user_role.status == "REJECTED":
            return Response(
                {"detail": "Rejected user cannot be approved directly."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        old_status = user_role.status
        user_role.status = "APPROVED"
        user_role.save()
        create_audit_log(
            user=request.user,
            module_name="users",
            action="approve_user_role",
            entity_type="UserRole",
            entity_id=user_role.id,
            old_value={"status": old_status},
            new_value={"status": user_role.status, "role": user_role.role.name},
        )

        return Response(
            {"detail": f"{user_role.user.username} approved successfully."},
            status=status.HTTP_200_OK,
        )


class RejectUserView(APIView):
    permission_classes = [IsApprovedAdmin]

    def post(self, request, user_role_id):
        try:
            user_role = UserRole.objects.select_related("user", "role").get(id=user_role_id)
        except UserRole.DoesNotExist:
            return Response(
                {"detail": "User role not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if user_role.status == "APPROVED":
            return Response(
                {"detail": "Approved user cannot be rejected directly."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        old_status = user_role.status
        user_role.status = "REJECTED"
        user_role.save()
        create_audit_log(
            user=request.user,
            module_name="users",
            action="reject_user_role",
            entity_type="UserRole",
            entity_id=user_role.id,
            old_value={"status": old_status},
            new_value={"status": user_role.status, "role": user_role.role.name},
        )

        return Response(
            {"detail": f"{user_role.user.username} rejected successfully."},
            status=status.HTTP_200_OK,
        )
