import base64
from datetime import timedelta
import io
import shutil
import tempfile
import zipfile

from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from .crypto import decrypt_ip, encrypt_ip
from .models import FileTransfer
from .storage import item_exists


def _make_dev_token(uid: str, email: str, name: str) -> str:
    b_email = base64.b64encode(email.encode('utf-8')).decode('ascii')
    b_name = base64.b64encode(name.encode('utf-8')).decode('ascii')
    return f'dev_token_{uid}:{b_email}:{b_name}'


class DropCodeBackendTests(APITestCase):
    def setUp(self):
        self.staging_tmp = tempfile.mkdtemp(prefix='dropcode_test_')
        self.override = override_settings(STAGING_DIR=self.staging_tmp, ALLOW_DEV_TOKENS=True)
        self.override.enable()
        self.sender_client = APIClient()
        self.receiver_client = APIClient()

    def tearDown(self):
        self.override.disable()
        shutil.rmtree(self.staging_tmp, ignore_errors=True)

    def test_health_and_config(self):
        res = self.sender_client.get('/healthz')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['status'], 'ok')

        res_ready = self.sender_client.get('/readyz')
        self.assertEqual(res_ready.status_code, 200)
        self.assertEqual(res_ready.json()['database'], 'ok')

        res_cfg = self.sender_client.get('/api/v1/config')
        self.assertEqual(res_cfg.status_code, 200)
        self.assertEqual(res_cfg.json()['codeTtlSeconds'], 300)
        self.assertEqual(res_cfg.json()['maxTransferBytes'], 21_474_836_480)

    def test_ip_encryption_roundtrip(self):
        enc = encrypt_ip('203.0.113.42')
        self.assertNotIn('203.0.113.42', enc)
        self.assertEqual(decrypt_ip(enc), '203.0.113.42')

    def test_guest_full_transfer_single_file_encrypt_decrypt_and_purge(self):
        # Establish guest sessions via /session
        s_sess = self.sender_client.get('/api/v1/session')
        self.assertEqual(s_sess.status_code, 200)
        self.assertEqual(s_sess.json()['identity']['kind'], 'guest')

        r_sess = self.receiver_client.get('/api/v1/session')
        self.assertEqual(r_sess.status_code, 200)
        self.assertEqual(r_sess.json()['identity']['kind'], 'guest')

        payload = b'Hello DropCode AES-256-GCM 1MiB frame test!' * 50000  # ~2.1 MB (>1 frame)

        # Quote
        q = self.sender_client.post(
            '/api/v1/transfers/quote',
            {'items': [{'name': 'hello.bin', 'size': len(payload), 'path': 'hello.bin', 'type': 'application/octet-stream'}], 'hasFolder': False},
            format='json',
        )
        self.assertEqual(q.status_code, 200)
        self.assertTrue(q.json()['allowed'])
        self.assertEqual(q.json()['tier'], 'free')

        # Create transfer
        create = self.sender_client.post(
            '/api/v1/transfers',
            {
                'items': [{'name': 'hello.bin', 'size': len(payload), 'path': 'hello.bin', 'type': 'application/octet-stream'}],
                'hasFolder': False,
                'senderName': 'Alice',
            },
            format='json',
        )
        self.assertEqual(create.status_code, 201)
        transfer_id = create.json()['transferId']
        item_id = create.json()['items'][0]['itemId']

        # Upload binary payload
        up = self.sender_client.put(
            f'/api/v1/transfers/{transfer_id}/items/{item_id}',
            data=payload,
            content_type='application/octet-stream',
        )
        self.assertEqual(up.status_code, 200)
        self.assertTrue(up.json()['ok'])
        self.assertTrue(item_exists(transfer_id, item_id))

        # Complete transfer
        comp = self.sender_client.post(f'/api/v1/transfers/{transfer_id}/complete')
        self.assertEqual(comp.status_code, 200)
        code = comp.json()['code']
        self.assertEqual(len(code), 8)
        self.assertEqual(comp.json()['state'], 'ready')

        # Sender cannot claim own transfer
        own_verify = self.sender_client.post('/api/v1/receive/verify', {'code': code}, format='json')
        self.assertEqual(own_verify.status_code, 409)  # sender is in 'sending' activity state

        # Receiver verifies code
        verify = self.receiver_client.post('/api/v1/receive/verify', {'code': code}, format='json')
        self.assertEqual(verify.status_code, 200)
        v_data = verify.json()
        self.assertEqual(v_data['transferId'], transfer_id)
        self.assertEqual(v_data['sender']['displayName'], 'Alice')
        download_token = v_data['downloadToken']

        # Code is single-use: second verify fails
        another = APIClient()
        reuse = another.post('/api/v1/receive/verify', {'code': code}, format='json')
        self.assertEqual(reuse.status_code, 404)
        self.assertEqual(reuse.json()['error']['code'], 'INVALID_OR_EXPIRED_CODE')

        # Receiver downloads decrypted file
        dl = self.receiver_client.get(
            f'/api/v1/receive/{transfer_id}/items/{item_id}?t={download_token}'
        )
        self.assertEqual(dl.status_code, 200)
        downloaded_bytes = b''.join(dl.streaming_content)
        self.assertEqual(downloaded_bytes, payload)

        # Staging purged and transfer marked delivered
        self.assertFalse(item_exists(transfer_id, item_id))
        status_res = self.sender_client.get(f'/api/v1/transfers/{transfer_id}/status')
        self.assertEqual(status_res.status_code, 200)
        self.assertEqual(status_res.json()['state'], 'delivered')

    def test_folder_zip_streaming_download(self):
        sender_token = _make_dev_token('uid_sender_1', 'sender@example.com', 'Sender One')
        recv_token = _make_dev_token('uid_recv_1', 'recv@example.com', 'Receiver One')
        self.sender_client.credentials(HTTP_AUTHORIZATION=f'Bearer {sender_token}')
        self.receiver_client.credentials(HTTP_AUTHORIZATION=f'Bearer {recv_token}')

        create = self.sender_client.post(
            '/api/v1/transfers',
            {
                'items': [
                    {'name': 'a.txt', 'size': 5, 'path': 'docs/a.txt', 'type': 'text/plain'},
                    {'name': 'b.txt', 'size': 5, 'path': 'docs/sub/b.txt', 'type': 'text/plain'},
                ],
                'hasFolder': True,
            },
            format='json',
        )
        self.assertEqual(create.status_code, 201)
        tid = create.json()['transferId']
        items = create.json()['items']

        self.sender_client.put(
            f'/api/v1/transfers/{tid}/items/{items[0]["itemId"]}',
            data=b'hello',
            content_type='application/octet-stream',
        )
        self.sender_client.put(
            f'/api/v1/transfers/{tid}/items/{items[1]["itemId"]}',
            data=b'world',
            content_type='application/octet-stream',
        )

        comp = self.sender_client.post(f'/api/v1/transfers/{tid}/complete')
        code = comp.json()['code']

        verify = self.receiver_client.post('/api/v1/receive/verify', {'code': code}, format='json')
        self.assertEqual(verify.status_code, 200)
        dl_token = verify.json()['downloadToken']

        zip_res = self.receiver_client.get(f'/api/v1/receive/{tid}/zip?t={dl_token}')
        self.assertEqual(zip_res.status_code, 200)
        zip_bytes = b''.join(zip_res.streaming_content)

        with zipfile.ZipFile(io.BytesIO(zip_bytes), 'r') as zf:
            self.assertEqual(sorted(zf.namelist()), ['docs/a.txt', 'docs/sub/b.txt'])
            self.assertEqual(zf.read('docs/a.txt'), b'hello')
            self.assertEqual(zf.read('docs/sub/b.txt'), b'world')

        # Verify history for both authenticated sender and receiver
        s_hist = self.sender_client.get('/api/v1/history?role=sent')
        self.assertEqual(s_hist.status_code, 200)
        self.assertEqual(len(s_hist.json()['entries']), 1)
        self.assertEqual(s_hist.json()['entries'][0]['counterpartName'], 'Receiver One')

        r_hist = self.receiver_client.get('/api/v1/history?role=received')
        self.assertEqual(r_hist.status_code, 200)
        self.assertEqual(len(r_hist.json()['entries']), 1)
        self.assertEqual(r_hist.json()['entries'][0]['counterpartName'], 'Sender One')

    def test_rate_limiting_and_lockout(self):
        self.receiver_client.get('/api/v1/session')
        for attempt in range(4):
            res = self.receiver_client.post('/api/v1/receive/verify', {'code': 'BADCODE1'}, format='json')
            self.assertEqual(res.status_code, 404)
            self.assertEqual(res.json()['error']['attemptsLeft'], 4 - attempt)

        locked = self.receiver_client.post('/api/v1/receive/verify', {'code': 'BADCODE1'}, format='json')
        self.assertEqual(locked.status_code, 429)
        self.assertEqual(locked.json()['error']['code'], 'RATE_LIMITED')
        self.assertGreaterEqual(locked.json()['error']['retryAfterSec'], 1)

    def test_billing_and_profile(self):
        # Unauthenticated profile rejected
        unauth = self.sender_client.get('/api/v1/profile')
        self.assertEqual(unauth.status_code, 401)

        token = _make_dev_token('uid_prof_1', 'pro@example.com', 'Pro User')
        self.sender_client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        plans = self.sender_client.get('/api/v1/billing/plans')
        self.assertEqual(plans.status_code, 200)
        self.assertEqual(len(plans.json()['plans']), 2)

        order = self.sender_client.post('/api/v1/billing/orders', {'planCode': 'large'}, format='json')
        self.assertEqual(order.status_code, 201)
        order_id = order.json()['orderId']

        verify = self.sender_client.post('/api/v1/billing/verify', {'orderId': order_id}, format='json')
        self.assertEqual(verify.status_code, 200)
        self.assertTrue(verify.json()['success'])
        self.assertEqual(verify.json()['entitlement']['planCode'], 'large')

        prof = self.sender_client.put(
            '/api/v1/profile',
            {'displayName': 'Updated Name', 'username': 'updated_user_1'},
            format='json',
        )
        self.assertEqual(prof.status_code, 200)
        self.assertEqual(prof.json()['displayName'], 'Updated Name')
        self.assertEqual(prof.json()['username'], 'updated_user_1')
        self.assertEqual(prof.json()['entitlement']['planCode'], 'large')

    def test_expired_transfer_purges_staging(self):
        self.sender_client.get('/api/v1/session')
        create = self.sender_client.post(
            '/api/v1/transfers',
            {'items': [{'name': 'exp.txt', 'size': 4, 'path': 'exp.txt', 'type': 'text/plain'}], 'hasFolder': False},
            format='json',
        )
        tid = create.json()['transferId']
        iid = create.json()['items'][0]['itemId']
        self.sender_client.put(
            f'/api/v1/transfers/{tid}/items/{iid}',
            data=b'test',
            content_type='application/octet-stream',
        )
        comp = self.sender_client.post(f'/api/v1/transfers/{tid}/complete')
        code = comp.json()['code']

        # Force expiration
        FileTransfer.objects.filter(id=tid).update(expires_at=timezone.now() - timedelta(seconds=5))

        status_res = self.sender_client.get(f'/api/v1/transfers/{tid}/status')
        self.assertEqual(status_res.json()['state'], 'expired')
        self.assertFalse(item_exists(tid, iid))

        verify = self.receiver_client.post('/api/v1/receive/verify', {'code': code}, format='json')
        self.assertEqual(verify.status_code, 404)
