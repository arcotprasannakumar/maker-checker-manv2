from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Role, UserRole


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    role = serializers.CharField(write_only=True)
    allowed_public_roles = {"MAKER", "CHECKER_1", "CHECKER_2", "CHECKER_3"}

    class Meta:
        model = User
        fields = ["username", "email", "password", "role"]

    def validate_role(self, value):
        normalized_value = value.strip().upper()

        if normalized_value not in self.allowed_public_roles:
            raise serializers.ValidationError("Invalid role selected for registration.")

        if not Role.objects.filter(name=normalized_value).exists():
            raise serializers.ValidationError("Requested role is not configured.")

        return normalized_value

    def create(self, validated_data):
        role_name = validated_data.pop("role")

        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data.get("email"),
            password=validated_data["password"],
        )

        role = Role.objects.get(name=role_name)

        approval_status = "APPROVED" if role_name == "MAKER" else "PENDING"

        UserRole.objects.create(
            user=user,
            role=role,
            status=approval_status,
        )

        return user


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)
