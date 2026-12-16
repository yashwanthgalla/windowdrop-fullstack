import os
from pathlib import Path
import sys
from urllib.parse import parse_qs, urlparse

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {'1', 'true', 'yes', 'on'}


def _parse_database_config():
    use_sqlite = _env_bool('USE_SQLITE', False) or ('test' in sys.argv)
    if use_sqlite:
        return {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3' if 'test' not in sys.argv else ':memory:',
        }

    db_url = os.getenv('DB_URL', '').strip()
    db_user = os.getenv('DB_USER', '').strip()
    db_password = os.getenv('DB_PASSWORD', '').strip()

    if not db_url:
        return {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }

    # Support JDBC-style URLs like jdbc:postgresql://host:port/db?sslmode=require
    if db_url.startswith('jdbc:'):
        db_url = db_url[len('jdbc:'):]

    parsed = urlparse(db_url)
    query = parse_qs(parsed.query)
    sslmode = query.get('sslmode', ['require'])[0]

    return {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': parsed.path.lstrip('/') or 'postgres',
        'USER': db_user or (parsed.username or ''),
        'PASSWORD': db_password or (parsed.password or ''),
        'HOST': parsed.hostname or 'localhost',
        'PORT': str(parsed.port or 5432),
        'CONN_MAX_AGE': 60,
        'OPTIONS': {
            'sslmode': sslmode,
        },
    }


SECRET_KEY = os.getenv(
    'DJANGO_SECRET_KEY',
    'dropcode-insecure-dev-secret-key-please-override-in-production',
)
DEBUG = _env_bool('DEBUG', False)
PORT = int(os.getenv('PORT', '10000'))

ALLOWED_HOSTS = [
    h.strip()
    for h in os.getenv('ALLOWED_HOSTS', '*').split(',')
    if h.strip()
]

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'corsheaders',
    'rest_framework',
    'transfers',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'dropcode_backend.urls'
APPEND_SLASH = False

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'dropcode_backend.wsgi.application'
ASGI_APPLICATION = 'dropcode_backend.asgi.application'

DATABASES = {
    'default': _parse_database_config(),
}

AUTH_PASSWORD_VALIDATORS = []

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# CORS Configuration
CORS_ALLOWED_ORIGINS = [
    origin.strip().rstrip('/')
    for origin in os.getenv(
        'CORS_ALLOWED_ORIGINS',
        'https://windowdrop.vercel.app,http://localhost:5173',
    ).split(',')
    if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
]

CSRF_TRUSTED_ORIGINS = list(CORS_ALLOWED_ORIGINS)

# DRF Configuration (custom Bearer + guest cookie auth handled explicitly)
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [],
    'DEFAULT_PERMISSION_CLASSES': [],
    'EXCEPTION_HANDLER': 'transfers.auth.dropcode_exception_handler',
}

# DropCode Security & Transfer Settings
STAGING_DIR = Path(os.getenv('STAGING_DIR', str(BASE_DIR / 'staging_data')))
STAGING_MASTER_KEY = os.getenv('STAGING_MASTER_KEY', '')
CODE_PEPPER = os.getenv('CODE_PEPPER', '')
IP_ENCRYPTION_KEY = os.getenv('IP_ENCRYPTION_KEY', '')
FIREBASE_PROJECT_ID = os.getenv('FIREBASE_PROJECT_ID', 'dropcode-7568e')
ALLOW_DEV_TOKENS = _env_bool('ALLOW_DEV_TOKENS', DEBUG)

DROPCODE_CONFIG = {
    'codeTtlSeconds': int(os.getenv('CODE_TTL_SECONDS', '300')),
    'downloadWindowSeconds': int(os.getenv('DOWNLOAD_WINDOW_SECONDS', '900')),
    'maxAttempts': int(os.getenv('MAX_CODE_ATTEMPTS', '5')),
    'freeLimitBytes': 500_000_000,
    'standardLimitBytes': 5_368_709_120,
    'maxTransferBytes': 21_474_836_480,
    'prices': {
        'standardPaise': 4900,
        'largePaise': 7900,
    },
    'planValidDays': 365,
    'executableExtensions': [
        '.exe', '.msi', '.bat', '.cmd', '.ps1', '.vbs', '.js', '.jse',
        '.scr', '.com', '.pif', '.sh', '.app', '.dmg', '.pkg', '.deb',
        '.rpm', '.apk',
    ],
}

# Allow large file uploads (handled in streaming chunks in upload view)
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024
