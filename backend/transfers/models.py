import uuid

from django.db import models


class UserProfile(models.Model):
    uid = models.CharField(max_length=128, primary_key=True)
    email = models.EmailField(db_index=True)
    display_name = models.CharField(max_length=120, default='DropCode User')
    username = models.CharField(max_length=32, unique=True)
    email_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'dropcode_user_profiles'

    def __str__(self) -> str:
        return f'{self.display_name} ({self.uid})'


class SubscriptionPlan(models.Model):
    code = models.CharField(max_length=32, primary_key=True)
    name = models.CharField(max_length=80)
    price_paise = models.BigIntegerField()
    max_bytes = models.BigIntegerField()
    valid_days = models.IntegerField(default=365)

    class Meta:
        db_table = 'dropcode_subscription_plans'

    def __str__(self) -> str:
        return self.code


class UserEntitlement(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        UserProfile,
        on_delete=models.CASCADE,
        related_name='entitlements',
    )
    plan = models.ForeignKey(SubscriptionPlan, on_delete=models.PROTECT)
    starts_at = models.DateTimeField()
    expires_at = models.DateTimeField(db_index=True)
    status = models.CharField(max_length=24, default='active')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'dropcode_user_entitlements'
        ordering = ['-expires_at']


class BillingOrder(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order_id = models.CharField(max_length=64, unique=True)
    user = models.ForeignKey(
        UserProfile,
        on_delete=models.CASCADE,
        related_name='billing_orders',
    )
    plan = models.ForeignKey(SubscriptionPlan, on_delete=models.PROTECT)
    amount_paise = models.BigIntegerField()
    status = models.CharField(max_length=24, default='created')
    payment_session_id = models.CharField(max_length=128, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'dropcode_billing_orders'


class ActorActivity(models.Model):
    STATE_IDLE = 'idle'
    STATE_SENDING = 'sending'
    STATE_RECEIVING = 'receiving'

    actor_id = models.CharField(max_length=140, primary_key=True)
    state = models.CharField(max_length=20, default=STATE_IDLE)
    transfer_id = models.UUIDField(null=True, blank=True)
    last_heartbeat_at = models.DateTimeField(auto_now=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'dropcode_actor_activities'


class FileTransfer(models.Model):
    STATE_UPLOADING = 'uploading'
    STATE_READY = 'ready'
    STATE_CLAIMED = 'claimed'
    STATE_DELIVERED = 'delivered'
    STATE_EXPIRED = 'expired'
    STATE_CANCELLED = 'cancelled'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sender_actor_id = models.CharField(max_length=140, db_index=True)
    sender_user = models.ForeignKey(
        UserProfile,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='sent_transfers',
    )
    sender_display_name = models.CharField(max_length=120, default='Guest')

    receiver_actor_id = models.CharField(max_length=140, blank=True, db_index=True)
    receiver_user = models.ForeignKey(
        UserProfile,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='received_transfers',
    )
    receiver_display_name = models.CharField(max_length=120, blank=True)

    state = models.CharField(max_length=24, default=STATE_UPLOADING, db_index=True)
    code_hash = models.CharField(max_length=64, null=True, blank=True, unique=True)
    download_token_hash = models.CharField(max_length=64, null=True, blank=True, db_index=True)

    has_folder = models.BooleanField(default=False)
    original_filename = models.CharField(max_length=255, blank=True)
    total_bytes = models.BigIntegerField(default=0)
    item_count = models.IntegerField(default=0)

    sender_ip_enc = models.TextField(blank=True)
    receiver_ip_enc = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    download_expires_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'dropcode_file_transfers'
        ordering = ['-created_at', '-id']


class TransferItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    transfer = models.ForeignKey(
        FileTransfer,
        on_delete=models.CASCADE,
        related_name='items',
    )
    item_index = models.IntegerField()
    name = models.CharField(max_length=255)
    relative_path = models.CharField(max_length=1024)
    mime_type = models.CharField(max_length=160, default='application/octet-stream')
    size_bytes = models.BigIntegerField()
    uploaded = models.BooleanField(default=False)
    downloaded = models.BooleanField(default=False)
    uploaded_at = models.DateTimeField(null=True, blank=True)
    downloaded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'dropcode_transfer_items'
        ordering = ['item_index']


class TransferAuditEvent(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    transfer = models.ForeignKey(
        FileTransfer,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='audit_events',
    )
    actor_id = models.CharField(max_length=140)
    event_type = models.CharField(max_length=48)
    ip_enc = models.TextField(blank=True)
    detail = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'dropcode_transfer_audit_events'
        ordering = ['-created_at']


class CodeAttemptTracker(models.Model):
    key = models.CharField(max_length=128, primary_key=True)
    failed_attempts = models.IntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    lockout_count = models.IntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'dropcode_code_attempt_trackers'
