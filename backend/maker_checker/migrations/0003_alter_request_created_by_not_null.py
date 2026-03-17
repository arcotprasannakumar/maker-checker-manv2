from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


def backfill_request_creator(apps, schema_editor):
    User = apps.get_model("auth", "User")
    Request = apps.get_model("maker_checker", "Request")

    fallback_user, _ = User.objects.get_or_create(
        username="legacy_request_owner",
        defaults={
            "email": "legacy-request-owner@local.invalid",
            "is_active": False,
        },
    )

    Request.objects.filter(created_by__isnull=True).update(created_by=fallback_user)


class Migration(migrations.Migration):

    dependencies = [
        ("maker_checker", "0002_alter_request_created_by"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RunPython(backfill_request_creator, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="request",
            name="created_by",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="created_requests",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
    ]
