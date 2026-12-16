from django.contrib import admin
from django.urls import include, path

from transfers.views import HealthzView, ReadyzView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('healthz', HealthzView.as_view(), name='healthz'),
    path('readyz', ReadyzView.as_view(), name='readyz'),
    path('api/v1/', include('transfers.urls')),
]
