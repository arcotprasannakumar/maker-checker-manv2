from django.contrib import admin
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from maker_checker.views import RequestViewSet

router = DefaultRouter()
router.register(r"maker-checker/requests", RequestViewSet, basename="maker-checker-requests")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/users/", include("users.urls")),
    path("api/approvals/", include("approvals.urls")),
    path("api/", include(router.urls)),
]