from django.db import models
from django.contrib.auth.models import User
from maker_checker.models import Request


class RequestApproval(models.Model):
    DECISION_CHOICES = [
        ("PENDING", "Pending"),
        ("APPROVED", "Approved"),
        ("REJECTED", "Rejected"),
    ]

    request = models.ForeignKey(Request, on_delete=models.CASCADE, related_name="approvals")
    checker = models.ForeignKey(User, on_delete=models.CASCADE, related_name="assigned_approvals")
    checker_role = models.CharField(max_length=50)
    decision_status = models.CharField(max_length=20, choices=DECISION_CHOICES, default="PENDING")
    comments = models.TextField(blank=True, null=True)
    action_at = models.DateTimeField(blank=True, null=True)
    notified_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        unique_together = ("request", "checker")

    def __str__(self):
        return f"{self.request.request_number} - {self.checker.username}"