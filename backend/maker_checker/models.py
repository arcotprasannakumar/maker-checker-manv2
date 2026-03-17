from django.db import models
from django.contrib.auth.models import User


class Request(models.Model):
    STATUS_CHOICES = [
        ("DRAFT", "Draft"),
        ("SUBMITTED", "Submitted"),
        ("IN_REVIEW", "In Review"),
        ("APPROVED", "Approved"),
        ("REJECTED", "Rejected"),
        ("CANCELLED", "Cancelled"),
    ]

    request_number = models.CharField(max_length=30, unique=True)
    title = models.CharField(max_length=255)
    description = models.TextField()
    request_type = models.CharField(max_length=100)
    payload_data = models.JSONField(default=dict, blank=True)
    created_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="created_requests",
    )
    current_status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="DRAFT")
    submitted_at = models.DateTimeField(blank=True, null=True)
    approved_at = models.DateTimeField(blank=True, null=True)
    rejected_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.request_number
