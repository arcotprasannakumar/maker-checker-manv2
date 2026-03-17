from users.models import UserRole


def user_has_approved_role(user, allowed_roles):
    if not user or not user.is_authenticated:
        return False

    return UserRole.objects.filter(
        user=user,
        role__name__in=allowed_roles,
        status="APPROVED",
    ).exists()


class BaseApprovedRolePermission:
    allowed_roles = []

    def has_permission(self, request, view):
        return user_has_approved_role(request.user, self.allowed_roles)

    def has_object_permission(self, request, view, obj):
        return self.has_permission(request, view)


class IsApprovedMaker(BaseApprovedRolePermission):
    allowed_roles = ["MAKER"]


class IsApprovedChecker(BaseApprovedRolePermission):
    allowed_roles = ["CHECKER_1", "CHECKER_2", "CHECKER_3"]


class IsApprovedAdmin(BaseApprovedRolePermission):
    allowed_roles = ["ADMIN"]
