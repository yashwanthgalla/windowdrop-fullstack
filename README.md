# DropCode ⚡
> High-security, code-based ephemeral file and folder transfer engine.

DropCode is a secure file-transfer web platform where a **Sender** uploads files or directories, the server issues a short-lived (5 min default) 8-character single-use code, and an authorized **Receiver** enters that code to verify and stream-download the package.

**Zero permanent file storage**: Payloads exist only temporarily in staging buffers encrypted on-the-fly with **AES-256-GCM** in 1 MiB frames using HKDF-SHA256 derived keys. Objects are purged immediately upon delivery, cancellation, or expiration. Permanent database storage in **MySQL 8** retains only transaction metadata, filenames, paths, and size audit records — never the file contents.

---

## 🏛️ Core Architecture & Tech Stack

- **Backend**:
  - Java 21 LTS
  - Spring Boot 3.3.4
  - Maven
  - Spring Security with Firebase Authentication (Firebase Admin SDK)
  - MySQL 8.0+ with Flyway Database Migrations
  - Spring Data JPA and Hibernate (schema validation)
  - Ephemeral AES-256-GCM encrypted staging engine & AWS SDK v2 S3 support
  - OpenAPI 3.0 / Swagger UI (`/swagger-ui.html`)
  - JUnit 5 & Mockito test suite (25 automated tests)
- **Frontend**:
  - React 18, TypeScript, Vite, Tailwind CSS, Lucide icons, Framer Motion, Zustand
  - Firebase Web SDK Auth (`dropcode-7568e`)

---

## 📋 Subscription Plans & File-Size Limits

| Plan | Price | File Size Limit | Key Features |
|---|---|---|---|
| **Free** | ₹0 / year | **500 MB** (500,000,000 bytes) | Code-based file sharing, sender/receiver history, basic status |
| **Premium** | ₹49 / year | **5 GB** (5,000,000,000 bytes) | Up to 5 GB files, directory/folder sharing, executables allowed |
| **Pro** | ₹79 / year | **10 GB** (10,000,000,000 bytes) | Up to 10 GB files, priority transfer, full annual pass |

Limits are strictly validated and enforced on the server. Any file one byte over the plan limit is immediately rejected.

---

## 🚀 Quickstart & Execution

### 1. MySQL Setup
Ensure MySQL 8 is running, and initialize the `dropcode` database:
```sql
CREATE DATABASE IF NOT EXISTS dropcode CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'dropcode'@'%' IDENTIFIED BY 'dropcode_secret';
GRANT ALL PRIVILEGES ON dropcode.* TO 'dropcode'@'%';
FLUSH PRIVILEGES;
```

### 2. Run the Backend (Port 4000)
```bash
cd backend

# Run the 25 automated tests
./mvnw test

# Package standalone JAR
./mvnw clean package -DskipTests

# Start the application
java -jar target/dropcode-backend-1.0.0.jar
```
*(On Windows, use `.\mvnw.cmd`)*

- Health Checks:
  - Liveness: `http://localhost:4000/healthz`
  - Readiness: `http://localhost:4000/readyz`
- Swagger UI: `http://localhost:4000/swagger-ui.html`

### 3. Run the Frontend (Port 5173)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. All API requests are proxied seamlessly to the backend at `http://localhost:4000`.
