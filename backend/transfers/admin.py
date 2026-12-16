from django.contrib import admin

from .models import (
    ActorActivity,
    BillingOrder,
    CodeAttemptTracker,
    FileTransfer,
    SubscriptionPlan,
    TransferAuditEvent,
    TransferItem,
    UserEntitlement,
    UserProfile,
)

admin.site.register(UserProfile)
admin.site.register(SubscriptionPlan)
admin.site.register(UserEntitlement)
admin.site.register(BillingOrder)
admin.site.register(ActorActivity)
admin.site.register(FileTransfer)
admin.site.register(TransferItem)
admin.site.register(TransferAuditEvent)
admin.site.register(CodeAttemptTracker)
