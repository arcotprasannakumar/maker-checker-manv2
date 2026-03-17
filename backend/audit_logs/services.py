from audit_logs.models import AuditLog


def create_audit_log(*, user, module_name, action, entity_type, entity_id, old_value=None, new_value=None):
    AuditLog.objects.create(
        user=user,
        module_name=module_name,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        old_value=old_value,
        new_value=new_value,
    )
