from django.contrib import admin

# Register your models here.
from .models import Role,UserRole

admin.site.register(Role)
admin.site.register(UserRole)