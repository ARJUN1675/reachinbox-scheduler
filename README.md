# ReachInbox Full-Stack Email Job Scheduler
link: [reachinbox-scheduler-psi.vercel.app](https://reachinbox-scheduler-psi.vercel.app/)

A production-grade, fault-tolerant email scheduling and delivery platform designed for high scale, zero data loss, strict throttling, hourly rate limiting, Slack alerting, and full-text search indexing via Elasticsearch.

Built to mirror the official Figma specifications with a pixel-perfect React/Tailwind frontend, BullMQ + Redis job engine, PostgreSQL (Prisma) persistence, and Nodemailer multi-sender Ethereal SMTP delivery.

---

## Architecture & Design Highlights

```
                               +-----------------------------------------+
                               ¦  Vite + React (TypeScript + Tailwind)  ¦
                               ¦  Figma Pixel-Perfect Dashboard & Compose ¦
                               +-----------------------------------------+
                                                    ¦ HTTP / REST
                                                    ?
                               +-----------------------------------------+
                               ¦       Express.js TypeScript Backend      ¦
                               ¦   - Routes & Controllers                ¦
                               ¦   - Reconciler on Startup               ¦
                               ¦   - Bull-Board Live Queue Monitor UI    ¦
                               +-----------------------------------------+
                                       ¦            ¦            ¦
            +--------------------------+            ¦            +-------------------------+
            ?                                       ?                                      ?
+-----------------------+               +-----------------------+              +-----------------------+
¦  PostgreSQL (Prisma)  ¦               ¦   BullMQ + Redis 7    ¦              ¦  Elasticsearch 8.x    ¦
¦  - EmailJob State     ¦               ¦   - Persistent Queue  ¦              ¦  - Full-Text Search   ¦
¦  - Users & Senders    ¦               ¦   - Delayed Jobs      ¦              ¦  - Fast Filtering     ¦
¦  - RateLimit Logs     ¦               ¦   - Atomic Windows    ¦              ¦  - Multi-match Index  ¦
+-----------------------+               +-----------------------+              +-----------------------+
                                                    ¦
                                                    ?
                               +-----------------------------------------+
                               ¦      BullMQ Background Workers          ¦
                               ¦  - Configurable Concurrency (env)       ¦
                               ¦  - Per-Sender Delay Pacing              ¦
                               ¦  - Zero-Drop Hourly Rate Limiting       ¦
                               +-----------------------------------------+
                                            ¦               ¦
                                            ?               ?
                               +-----------------+   +------------------------+
                               ¦  Ethereal SMTP   ¦   ¦  Slack Webhook Alert   ¦
                               ¦  (Fake Test Box) ¦   ¦  (Live Rate-Limit Hit) ¦
                               +-----------------+   +------------------------+
```

---

## Key Features Implemented

### 1. Persistent Queue & Zero-Cron Guarantee
* **Zero Cron Jobs**: Strictly adheres to the requirement—**no OS crontab**, no `node-cron`, no `agenda`.
* **BullMQ Delayed Jobs**: All scheduled emails utilize BullMQ delayed jobs (`{ delay: targetTime - now, jobId: emailJob.id }`) persisted in Redis sorted sets (`zset`).
* **Server Crash & Restart Resilience**:
  * If the server restarts, Redis retains all delayed jobs. Future scheduled emails fire at their exact target timestamp.
  * An automated startup reconciler inspects PostgreSQL for any unsent jobs and ensures Redis queue alignment with zero duplication (guaranteed by deterministic `jobId`).

### 2. Throughput, Concurrency & Smart Rate Limiting
* **Configurable Worker Concurrency**: Set via `WORKER_CONCURRENCY` (default: `5`). Workers process jobs safely in parallel without race conditions.
* **Provider Delay Throttling**:
  * Configurable minimum delay (e.g. minimum 2 seconds between individual email sends) per sender account.
  * Enforced using Redis epoch timestamps (`last_sent:{senderEmail}`) to prevent provider throttling.
* **Per-Sender Hourly Rate Limiting**:
  * Backed by atomic Redis counters (`ratelimit:{senderEmail}:{YYYY-MM-DD-HH}`) with 2-hour TTL.
  * Configurable via request or `MAX_EMAILS_PER_HOUR_PER_SENDER`.
  * **Zero-Drop Policy**: When the limit is reached, jobs are **never discarded or failed**. The worker computes the exact remaining delay until the next hour window (`(3600 - elapsedSeconds) * 1000`) and reschedules the job automatically into BullMQ.
* **Live Slack Alerting**:
  * When a sender hits their hourly limit, the backend automatically dispatches a rich Slack Block Kit notification with the sender email, limit count, and rescheduled time.
  * Connect via the dashboard UI using incoming webhooks or OAuth tokens. If disconnected, rate-limiting continues gracefully without crashing.

### 3. Elasticsearch 8.x Full-Text Search
* All scheduled and sent emails are automatically indexed into Elasticsearch (`emails` index).
* Real-time search bar queries Elasticsearch using fuzzy `multi_match` across `subject`, `body`, `recipientEmail`, and `senderEmail`.
* Includes seamless fallback to PostgreSQL `ILIKE` if Elasticsearch is momentarily offline.

### 4. Multi-Sender Ethereal Fake SMTP
* Supports sending from multiple accounts (e.g., `Oliver Brown`, `Amanda Clark`, `ReachInbox Support`).
* Automatically provisions official Ethereal test mailboxes via Nodemailer.
* Captures and stores real Ethereal preview URLs (`https://ethereal.email/message/...`) so reviewers can view the rendered email and headers in a browser.

### 5. Pixel-Perfect Figma Dashboard
* **Screen 1 (Login)**: Google OAuth button + email/password fallback in clean ReachInbox aesthetic.
* **Screen 2 & 4 (Main Dashboard)**: Sidebar with stylized "ONE" logo, Oliver Brown profile pill, rounded "Compose" button, "Scheduled" and "Sent" tabs with dynamic badge counts.
* **Screen 3 (Compose Modal)**: "From" multi-sender selector, "To" lead parser with CSV lead upload, inline "Delay between 2 emails" and "Hourly Limit" controls, rich text formatting toolbar, and "Send Later" popover with date/time picker and presets ("Tomorrow", "Tomorrow, 10:00 AM", etc.).
* **Screen 5 (Email Detail View)**: Detailed email pane with back button, sender initial avatar, timestamp, styled yellow alert banner, and attachment cards.
* **Live BullMQ Board**: Embedded BullMQ dashboard (`@bull-board/express`) accessible at `/admin/queues` or in-app to inspect Waiting, Active, Delayed, Completed, and Failed jobs.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Node.js, TypeScript, Express.js |
| **Queue** | BullMQ 5.x + Redis 7 |
| **Database** | PostgreSQL 16 with Prisma ORM |
| **Search Engine** | Elasticsearch 8.15.3 |
| **SMTP Delivery** | Nodemailer with Ethereal Email |
| **Live Queue UI** | Bull-Board (`@bull-board/express`) |
| **Alerts** | Slack Incoming Webhook / OAuth API |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Lucide Icons |

---

## Quickstart Guide

### Prerequisites
- Node.js (v18+)
- Docker & Docker Compose (for PostgreSQL, Redis, Elasticsearch)

### Step 1: Start Infrastructure (Docker)
Run the preconfigured containers:
```bash
docker-compose up -d
```
Verify the services are running:
- PostgreSQL on `localhost:5432`
- Redis on `localhost:6379`
- Elasticsearch on `localhost:9200`

### Step 2: Configure & Start Backend
Navigate to the `backend` folder:
```bash
cd backend
npm install
```

Ensure `.env` contains:
```env
PORT=5000
DATABASE_URL="postgresql://reachinbox:reachinbox@localhost:5432/reachinbox?schema=public"
REDIS_HOST="localhost"
REDIS_PORT=6379
ELASTICSEARCH_NODE="http://localhost:9200"
ELASTICSEARCH_INDEX="emails"
JWT_SECRET="reachinbox_super_secret_jwt_key_2026"
WORKER_CONCURRENCY=5
MIN_DELAY_BETWEEN_EMAILS_SECONDS=2
MAX_EMAILS_PER_HOUR_PER_SENDER=100
FRONTEND_URL="http://localhost:5173"
SLACK_WEBHOOK_URL=""
```

Initialize the database and seed initial data:
```bash
npx prisma db push
npm run build
node dist/prisma/seed.js
```

Start the backend server & worker:
```bash
npm start
# Server will listen at http://localhost:5000
# BullMQ Dashboard at http://localhost:5000/admin/queues
```

### Step 3: Configure & Start Frontend
In a new terminal window:
```bash
cd frontend
npm install
npm run dev
# Frontend will be live at http://localhost:5173
```

---

## Testing & Verification Guide

### 1. Test Scheduling an Email
1. Open `http://localhost:5173`.
2. Click **Compose**.
3. Select a sender (e.g., `Oliver Brown`), input a recipient (or click **Upload Leads** with a CSV).
4. Click the **Clock icon** (Send Later), pick a time 10–20 seconds into the future, or select **Tomorrow, 10:00 AM**.
5. Click **Schedule**.
6. Switch to the **Scheduled** tab: notice the orange badge (e.g., `?? Tue 9:15:12 AM`).
7. Once the time arrives, the BullMQ worker delivers the email via Ethereal SMTP, moves the item to **Sent**, and attaches an **Ethereal** preview link!

### 2. Test Server Restart Persistence
1. Compose an email and schedule it for 45 seconds in the future.
2. Confirm it appears in the **Scheduled** tab and in Bull-Board (`http://localhost:5000/admin/queues`).
3. Stop the backend server process (`Ctrl + C`).
4. Wait 15 seconds.
5. Start the backend server again (`npm start`).
6. Observe the log: the job was safely retained in Redis and fires accurately at the 45-second mark without duplication!

### 3. Test Rate Limiting & Slack Alert
1. In the sidebar, click **Slack Alerts**.
2. Paste your Slack incoming webhook URL (or click **Trigger Rate-Limit Alert** for a live simulation).
3. In Compose, set **Hourly Limit** to `2` and upload 4 leads.
4. Emails 1 & 2 will be sent immediately; emails 3 & 4 will be rescheduled into the next hour window, and a live Slack alert will be dispatched to your channel!

### 4. Test Elasticsearch Search
1. In the top search bar, type `Sarah`, `Project`, or `Support`.
2. The search results will update dynamically from Elasticsearch using multi-field matching.

---

## Submission Details

- **GitHub Repository**: Monorepo with `backend/` and `frontend/`.
- **Collaborator Access**: Mitrajit and Yadav036.

## DemoVideo link 
https://drive.google.com/drive/folders/1WIt8ouKyNSmxMRIxECvmm3E89QMUoLX-?usp=drive_link
