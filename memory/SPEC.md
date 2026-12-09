# Harvest Pool — App Spec

## What it is
A pooled-harvest agricultural marketplace (college demo project rebuilt on the Emergent
farm-ts stack: FastAPI + MongoDB backend, Vite + React 19 + TypeScript frontend).
Buyers post one bulk crop order; farmers contribute quantities against it; buyers
review/approve/confirm; admin oversees users, orders, contributions and demo payments.

## Demo-only notices (by explicit user choice)
- Auth is DEMO email+password with signed-JWT httpOnly cookie sessions (`hp_session`).
  NOT real secure authentication — labelled in the UI.
- Signup requires a 6-digit OTP step; the code is DISPLAYED IN THE UI (demo mode).
- Admin is NOT in public signup — separate hidden entry `/admin-login` with passcode
  `HP-xaxc5-Nj-NPtqi83G-W6` (backend/.env ADMIN_PASSCODE).
- Payments are DEMO records only; no real money moves.

## Data model (Mongo, db "app")
- users: id(uuid str), name, email(unique), phone, role(farmer|buyer|admin), location,
  language, password_hash, email_verified, created_at
- orders: id, order_code("HP-XXXXXX" unique), buyer_id, buyer_name, buyer_phone, crop,
  quantity_required_kg, price_per_kg, quality, delivery_location, delivery_address,
  deadline(YYYY-MM-DD), notes, status(open|shortage_window|completed|cancelled),
  counters: submitted_kg, approved_kg, rejected_kg, accepted_kg, paid_kg;
  remaining_kg (computed = required − (submitted − rejected)); deadline_notified,
  target_notified, shortage_window_end, created_at
- contributions: id, order_id, order_code, buyer_id/buyer_name, farmer_id/farmer_name/
  farmer_phone, crop, quantity_kg, price_per_kg (copied from order server-side),
  quality_notes, status(pending|approved|rejected|accepted), payment_status(unpaid|paid),
  image_id/image_url (Mongo-stored crop photo), ai_assessment (embedded AiAssessment),
  estimated_earnings, decided_at, created_at
- notifications: id, user_id, type, title, message, read, order_id, created_at
- crop_images: id, filename, content_type, data(Binary, ≤5MB), uploaded_by, created_at
- payments: id, contribution_id(unique), order_id, order_code, farmer_id, farmer_name,
  amount (accepted qty × price/kg), status "recorded", method "demo", recorded_by, created_at

## Business rules
- Contribution capacity guard is ATOMIC (find_one_and_update with $expr): pending
  contributions reserve capacity; rejection releases it. Price always comes from the
  order server-side.
- Approve: order.approved_kg incremented first with over-allocation guard, then
  contribution flips pending→approved (rolled back if flip fails). Target-reached
  notification fires once (target_notified flag).
- Reject: pending→rejected + order.rejected_kg += qty.
- Accept: buyer confirms received quantity, approved→accepted, order.accepted_kg += qty.
- Pay: admin-only, accepted+unpaid only → payments row + payment_status=paid +
  order.paid_kg += qty. Duplicate payment blocked (unique contribution_id index + guard).
- Deadline reminders: generated once per order (deadline_notified) when listing orders,
  ≤2 days out. Notified: buyer + admins.
- Order close: buyer/admin can set shortage_window (same order — never a new order for
  the remainder) or completed; cancelled only via admin status select.

## API surface (all under /api, registered on api_router)
- /api/auth: signup(201+demo_otp), verify-otp, resend-otp, login(needs_otp or user),
  logout, GET me (200 + null when signed out), PATCH me, admin-login(passcode)
- /api/orders: POST (buyer), GET (role-scoped), /orders/public (homepage, no auth),
  GET /{id}, PATCH /{id}/status (buyer own / admin)
- /api/contributions: POST (farmer), GET ?order_id= (owner buyer/admin), GET /mine,
  POST /{id}/approve|reject|accept (buyer owner/admin), /pay (admin)
- /api/notifications: GET (mine), POST /{id}/read, POST /read-all
- /api/uploads: POST /crop-image (farmer; multipart ≤5MB; real type sniffed from magic bytes:
  jpg/png/webp), GET /{image_id} (uploader, admin, or buyer whose order got the photo; else 404)
- /api/ai: POST /assess-image {image_id, expected_crop} (farmer, own uploaded image only) — Gemini via
  emergentintegrations, EMERGENT_LLM_KEY backend-only; result is stored on the crop_images doc and
  copied onto the contribution SERVER-SIDE (only if ai_expected_crop == order crop) — the client
  never sends ai_assessment; returns available:false/ok:false with message instead of
  failing when key missing/invalid. NEVER auto-approves — manual review only.
- /api/admin/*: stats, stats/full, users?role=, orders, contributions, payments,
  notifications, notifications/broadcast (all admin-gated)

## Frontend
- i18n: src/lib/i18n.tsx — LanguageProvider (React Context), 6 languages
  (en, kn, hi, ta, te, ml), persisted in localStorage "hp_language", mirrored to the
  user profile via PATCH /auth/me. Navbar + dashboard sidebar both carry the selector.
- Routes: / (home), /login, /signup, /verify-otp, /admin-login, /farmer, /buyer, /admin
  (last three behind RequireAuth role guard).
- Dashboards: dark-olive sidebar (#1C2415) layout, KPI stat cards, tables/cards with
  status badges, progress bars (submitted/approved/accepted vs required), contribution
  photo + AI grade badge, approve/reject/confirm actions, notification bell (15s polling).
- Theme: terracotta #C94F32 primary, olive #718B4A secondary, orange #F28C28 accent,
  cream #FFF3E8 panels, page bg #FAF8F5. Fonts: Outfit (heading) + DM Sans (body).

## Seed data (backend/seed.py, idempotent)
- Admin: admin@harvestpool.in / Admin@123 (role admin, verified)
- Buyers: buyer@demo.in / Buyer@123 (Anita Deshmukh), buyer2@demo.in / Buyer@123
- Farmers: farmer@demo.in / Farmer@123 (Raju Patil), farmer2@demo.in / Farmer@123
- 6 open orders: Sona Masoori Rice 50,000kg, Byadgi Chilli 15,000kg, Alphonso Mangoes
  8,000kg, Malabar Black Pepper 5,000kg, Nashik Red Onions 40,000kg, Organic Turmeric
  10,000kg — deadlines 6–20 days out (IST).

## Env (backend/.env)
MONGO_URL, DB_NAME, CORS_ORIGINS, APP_URL, JWT_SECRET, ADMIN_PASSCODE=HP-xaxc5-Nj-NPtqi83G-W6,
APP_TZ=Asia/Kolkata, EMERGENT_LLM_KEY (Emergent universal key), GEMINI_MODEL=gemini-3.5-flash

## Security hardening (post-audit)
- JWT_SECRET required (≥32 chars) — backend refuses to start without it (no fallback).
- Session cookie: HttpOnly + Secure + SameSite=Lax.
- In-memory per-IP attempt limits (429): login 10/5min, signup 10/10min, verify-otp 10/10min,
  resend-otp 5/10min, admin-login 5/15min. Admin passcode compared in constant time.
- CORS: explicit origins from CORS_ORIGINS only; "*" is ignored.
