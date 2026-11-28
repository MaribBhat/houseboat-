# KASHMIR HOTEL — Hospitality Website, Direct Reservation Engine & Property Management System

A full-stack hospitality web platform built for a premium 3–4 star contemporary hotel in Srinagar, Jammu & Kashmir, India. It combines two interconnected applications backed by a single persistent relational database and server-authoritative reservation engine:

1. **Application A — Public Hotel Website (`/`)**: Editorial boutique hospitality experience featuring dynamic rooms, offers, dining menus, Kashmir experiences, gallery, interactive booking engine (`/book`), guest self-service lookup (`/manage-booking`), and a grounded Guest Concierge.
2. **Application B — Hotel Management System (`/admin`)**: Role-based property management dashboard for operations overview, reservations, physical rooms, conflict-guarded inventory calendar, dynamic pricing rules, promotions, guests, website CMS (including global hotel renaming), real media uploads, reports with CSV export, and staff RBAC + audit logs.

---

## Quick Start

```bash
npm install
npm run dev
```

The Express + Vite server listens on `http://localhost:3000`.

### Production Build & Start

```bash
npm run build
npm start
```

### Automated Unit Tests

```bash
npm test
```

Runs `tsx --test src/server/*.test.ts` verifying integer-paise pricing rules, occupancy calculations, promo validation, atomic inventory holds, concurrency double-booking prevention, booking state transitions, and modification/cancellation inventory restoration.

---

## First-Administrator Setup (`/admin`)

No hardcoded default admin credentials are shipped. On first visit to `/admin`:

1. When zero staff users exist in `staff_users`, `/admin` automatically presents the **Create First Owner Account** bootstrap screen.
2. Create the initial `OWNER` account with a strong password (minimum 8 characters).
3. If `ADMIN_BOOTSTRAP_TOKEN` is set in `.env`, the bootstrap form requires that token before creating the first owner.
4. Once an account exists, bootstrap is permanently disabled and `/admin` switches to standard email + password sign-in. Additional staff (`MANAGER`, `RECEPTIONIST`, `CONTENT_MANAGER`) can be created inside **Staff & Audit Logs**.

---

## Environment Variables (`.env.example`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | Recommended in prod | HMAC-SHA256 signing secret for `HttpOnly` staff session cookies |
| `ADMIN_BOOTSTRAP_TOKEN` | Optional | Protects first-owner creation on `/admin` in hosted deployments |
| `RAZORPAY_KEY_ID` | Optional | Live/test Razorpay Key ID for online payment orders |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay Key Secret for server-side signature verification |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Razorpay Webhook HMAC secret for `/api/webhooks/razorpay` |
| `RESEND_API_KEY` | Optional | Resend API key for transactional confirmation emails |
| `EMAIL_FROM` | Optional | Verified sender email address for Resend |
| `WHATSAPP_ACCESS_TOKEN` | Optional | Meta WhatsApp Business Cloud API token |
| `WHATSAPP_PHONE_NUMBER_ID` | Optional | Meta WhatsApp phone number ID |
| `GEMINI_API_KEY` | Optional | Enables Gemini-powered grounded responses in the Guest Concierge |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional | Optional map embedding enhancement |
| `APP_URL` | Optional | Canonical origin for `sitemap.xml` and links |

---

## Database Architecture (`data/kashmir_hotel.db`)

SQLite (`better-sqlite3`, WAL mode, foreign keys enforced) with serialized `BEGIN IMMEDIATE` transactions for atomic inventory holds and zero double-booking. All monetary values are stored as integer **paise** (`INR × 100`).

### Normalized Entities (30 Tables)
- **Property & CMS**: `hotel_settings`, `hotel_locations`, `website_pages`, `media_assets`, `dining_menus`, `experiences`, `testimonials`, `faqs`
- **Rooms & Inventory**: `room_categories`, `physical_rooms`, `room_amenities`, `daily_inventory`, `inventory_holds`
- **Pricing & Promotions**: `rate_plans`, `daily_rates`, `addons`, `promotions`
- **Reservations & Guests**: `guests`, `bookings`, `booking_nights`, `booking_addons`, `cancellation_records`
- **Payments & Reconciliation**: `payments`, `payment_webhook_events`, `refunds`
- **Communications & Enquiries**: `contact_enquiries`, `dining_enquiries`, `newsletter_subscribers`, `notification_logs`
- **Security & Operations**: `staff_users`, `audit_logs`

### Sample Catalog & Renaming
- The working hotel name (**KASHMIR HOTEL**) is stored centrally in `hotel_settings.hotel_name` and can be renamed globally at any time in **Admin → Website & CMS → Branding & Property Settings**.
- Initial demonstration rooms, dining menus, and experiences are flagged with `is_demo = 1` and can be cleared or reseeded from **Admin → Website & CMS**.

---

## Payment Gateway & Webhook Flow

- When `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are configured, checkout creates a real Razorpay Order via `POST /api/booking/payment/order` and verifies the checkout signature server-side via `POST /api/booking/payment/verify`.
- `POST /api/webhooks/razorpay` validates `x-razorpay-signature` against the raw request body using `RAZORPAY_WEBHOOK_SECRET` and logs idempotent webhook events to `payment_webhook_events`.
- **Honest unconfigured behavior**: If Razorpay keys are not set, the application never fabricates a paid production booking. Guests can submit a reservation request recorded as `pending_payment` / `unpaid`, which front-desk staff can confirm after offline payment verification inside `/admin/reservations`.

---

## Known Honest Limitations

- **Photography**: Until authentic property photography is uploaded via **Admin → Media Library** (stored on disk in `/uploads/`), the site displays clearly marked bespoke architectural SVG visual-reference plates (`/media/*.svg`).
- **External Integrations**: Email (Resend), WhatsApp Cloud API, Razorpay live settlement, and Gemini Concierge require their respective environment keys to operate externally; when unset, notification attempts are transparently recorded with `status = 'not_configured'` in `notification_logs`, and the concierge falls back to deterministic CMS-grounded responses.
