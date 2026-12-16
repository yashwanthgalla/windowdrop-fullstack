from django.urls import path

from .views import (
    AbandonReceiveView,
    BillingCreateOrderView,
    BillingEntitlementView,
    BillingPlansView,
    BillingVerifyOrderView,
    CancelTransferView,
    CompleteTransferView,
    ConfigView,
    CreateTransferView,
    DownloadItemView,
    DownloadZipView,
    HeartbeatView,
    HistoryView,
    ProfileView,
    QuoteTransferView,
    ReceiverStatusView,
    SenderTransferStatusView,
    SessionView,
    UploadTransferItemView,
    VerifyCodeView,
)

urlpatterns = [
    path('config', ConfigView.as_view(), name='config'),
    path('session', SessionView.as_view(), name='session'),
    path('activity/heartbeat', HeartbeatView.as_view(), name='activity-heartbeat'),

    # Send flow
    path('transfers/quote', QuoteTransferView.as_view(), name='transfer-quote'),
    path('transfers', CreateTransferView.as_view(), name='transfer-create'),
    path(
        'transfers/<uuid:transfer_id>/items/<uuid:item_id>',
        UploadTransferItemView.as_view(),
        name='transfer-upload-item',
    ),
    path(
        'transfers/<uuid:transfer_id>/complete',
        CompleteTransferView.as_view(),
        name='transfer-complete',
    ),
    path(
        'transfers/<uuid:transfer_id>/status',
        SenderTransferStatusView.as_view(),
        name='transfer-status',
    ),
    path(
        'transfers/<uuid:transfer_id>',
        CancelTransferView.as_view(),
        name='transfer-cancel',
    ),

    # Receive flow
    path('receive/verify', VerifyCodeView.as_view(), name='receive-verify'),
    path(
        'receive/<uuid:transfer_id>/status',
        ReceiverStatusView.as_view(),
        name='receive-status',
    ),
    path(
        'receive/<uuid:transfer_id>/items/<uuid:item_id>',
        DownloadItemView.as_view(),
        name='receive-download-item',
    ),
    path(
        'receive/<uuid:transfer_id>/zip',
        DownloadZipView.as_view(),
        name='receive-download-zip',
    ),
    path(
        'receive/<uuid:transfer_id>',
        AbandonReceiveView.as_view(),
        name='receive-abandon',
    ),

    # History, Billing, Profile
    path('history', HistoryView.as_view(), name='history'),
    path('billing/plans', BillingPlansView.as_view(), name='billing-plans'),
    path('billing/entitlement', BillingEntitlementView.as_view(), name='billing-entitlement'),
    path('billing/orders', BillingCreateOrderView.as_view(), name='billing-orders'),
    path('billing/verify', BillingVerifyOrderView.as_view(), name='billing-verify'),
    path('profile', ProfileView.as_view(), name='profile'),
]
