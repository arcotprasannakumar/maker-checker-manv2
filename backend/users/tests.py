from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import Role, UserRole


class RegistrationFlowTests(APITestCase):
    def setUp(self):
        for role_name in ["MAKER", "CHECKER_1", "CHECKER_2", "CHECKER_3", "ADMIN"]:
            Role.objects.get_or_create(name=role_name)

        self.admin = User.objects.create_user(
            username="admin_reviewer",
            email="admin_reviewer@example.com",
            password="StrongPass123!",
        )
        UserRole.objects.create(
            user=self.admin,
            role=Role.objects.get(name="ADMIN"),
            status="APPROVED",
        )

    def test_maker_registration_is_auto_approved(self):
        response = self.client.post(
            "/api/users/register/",
            {
                "username": "maker_user",
                "email": "maker@example.com",
                "password": "StrongPass123!",
                "role": "MAKER",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="maker_user")
        user_role = UserRole.objects.get(user=user)

        self.assertEqual(user_role.role.name, "MAKER")
        self.assertEqual(user_role.status, "APPROVED")

    def test_checker_registration_starts_pending(self):
        response = self.client.post(
            "/api/users/register/",
            {
                "username": "checker_one",
                "email": "checker1@example.com",
                "password": "StrongPass123!",
                "role": "CHECKER_1",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="checker_one")
        user_role = UserRole.objects.get(user=user)

        self.assertEqual(user_role.role.name, "CHECKER_1")
        self.assertEqual(user_role.status, "PENDING")

    def test_checker_two_registration_starts_pending(self):
        response = self.client.post(
            "/api/users/register/",
            {
                "username": "checker_two",
                "email": "checker2@example.com",
                "password": "StrongPass123!",
                "role": "CHECKER_2",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="checker_two")
        user_role = UserRole.objects.get(user=user)

        self.assertEqual(user_role.role.name, "CHECKER_2")
        self.assertEqual(user_role.status, "PENDING")

    def test_pending_users_requires_admin_role(self):
        response = self.client.get("/api/users/pending-users/")

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

        maker = User.objects.create_user(
            username="maker_user",
            email="maker@example.com",
            password="StrongPass123!",
        )
        UserRole.objects.create(
            user=maker,
            role=Role.objects.get(name="MAKER"),
            status="APPROVED",
        )
        self.client.force_authenticate(user=maker)

        response = self.client.get("/api/users/pending-users/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_approve_pending_user(self):
        checker = User.objects.create_user(
            username="checker_pending",
            email="checker_pending@example.com",
            password="StrongPass123!",
        )
        pending_role = UserRole.objects.create(
            user=checker,
            role=Role.objects.get(name="CHECKER_1"),
            status="PENDING",
        )
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(f"/api/users/approve-user/{pending_role.id}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        pending_role.refresh_from_db()
        self.assertEqual(pending_role.status, "APPROVED")
