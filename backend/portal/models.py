from django.db import models

# Create your models here.
class Application(models.Model):
    name = models.CharField(max_length=100)
    key = models.CharField(max_length=100, unique=True)
    route = models.CharField(max_length=200)
    icon = models.CharField(max_length=100, blank=True, null=True)
    is_enabled = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)

    def __str__(self):
        return self.name
    
    
    
    
    