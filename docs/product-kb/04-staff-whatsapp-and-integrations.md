---
id: staff-whatsapp-and-integrations
title: Staff Access, Roles, WhatsApp Ordering, and Platform Architecture
category: integrations-and-admin
audience: restaurant-owners, technical-evaluators, super-admins
sourceFiles: src/pages/Login.tsx, src/components/layout/RoleGuard.tsx, firestore.rules, api/whatsapp/twilio.js, server/src/index.js, functions/src/index.ts, src/components/layout/SuperAdminLayout.tsx, src/pages/super-admin/PlatformSettings.tsx
---

## Role-Based Access and Waiter PIN Login
ScanMenu enforces role-based access using Firebase Authentication and Firestore security rules across three dashboard roles:
- **Owner (`owner`):** Full access to their own restaurant's dashboard, menu, tables, orders, ratings, analytics, subscription, and settings.
- **Waiter (`waiter`):** Signed in through the **Waiter** tab on `/login` using the restaurant's **Restaurant Code** (`slug`) plus a staff PIN configured by the owner in Settings. Waiters are scoped strictly to `/admin/orders` and can only transition orders along allowed statuses (`pending` → `accepted` → `preparing` → `ready` → `served`/`completed`/`out_for_delivery` → `delivered`, or `cancelled`).
- **Super Admin (`superAdmin`):** Platform-level operator signing in via `/super-admin/login` with access to platform management screens.
Customers browsing menus use guest checkout or anonymous Firebase Authentication when needed.

## WhatsApp Ordering Integrations
ScanMenu includes a dedicated **WhatsApp Business delivery ordering** feature for customers who are not inside the restaurant and want food delivered by simply chatting with the restaurant's dedicated WhatsApp Business number (no app download required).

**Customer WhatsApp ordering flow:**
- Customers chat with the restaurant's WhatsApp Business number to browse categories, pick dishes, and choose quantities.
- They enter their full delivery address (House No / Building, Street / Area, optional Landmark) and choose a delivery zone.
- They pick a payment method right in chat: **Cash on Delivery** or **UPI (on delivery)**.
- ScanMenu replies with a clear **Order Summary** showing items, subtotal, delivery fee, total, delivery address, payment method, and estimated delivery time, and asks the customer to reply to confirm or cancel.
- After confirmation, the order lands directly in the restaurant's live owner/waiter dashboard (`orderSource: 'whatsapp'`), the customer receives progress updates as the order moves through preparation and delivery, and they can reply `MENU` anytime to reorder.

Under the hood, the repository implements this via two rule-based conversation backends (separate from the Gemini AI assistant):
- **Vercel Serverless Twilio Webhook (`/api/whatsapp/twilio`):** Maps the receiving Twilio number to a `restaurantId` via `whatsappNumbers`, runs the full guided conversation flow, recomputes prices server-side from Firestore, creates delivery orders, and replies via Twilio REST API.
- **Standalone Express Meta WhatsApp Server (`server/`):** Express service on port 3001 exposing `/webhook` and `/health`, running an `orderWatcher` and notification `retryQueue` for Meta WhatsApp Cloud API delivery ordering and live status notifications.

## Media Uploads and Firebase Cloud Functions
Server-side Cloud Functions in `functions/src/index.ts` provide:
- **`createCloudinarySignature`:** Issues signed Cloudinary upload parameters for authenticated non-anonymous users, scoped per user UID and restricted to allowed folders (`menu-items`, `logos`, `covers`, `menuqr`).
- **`submitOrder`:** Callable server-side order submission endpoint validating restaurant existence, item IDs, and integer quantities (1–20, up to 50 items).

## Super Admin Platform Controls
The `/super-admin` console lets the platform owner manage multi-tenant operations across:
- **Overview (`/super-admin/overview`)**
- **Restaurants (`/super-admin/restaurants`)**
- **Owners (`/super-admin/owners`)**
- **Orders (`/super-admin/orders`)**
- **Revenue (`/super-admin/revenue`)**
- **Platform Settings (`/super-admin/settings`):** Configures global defaults stored at `platform/settings`, including platform commission fee per order, default delivery base fee, default delivery radius, maintenance mode toggle, and support contact number.

## Technical Stack and Hosting Overview
- **Frontend:** React 18, TypeScript, Vite 5, React Router 6, Zustand, Tailwind CSS 3, Framer Motion, Recharts, Lucide icons.
- **Database & Auth:** Cloud Firestore (`asia-south1`) and Firebase Authentication.
- **Serverless APIs & Hosting:** Vercel (`vercel.json` rewrites `/api/(.*)` to serverless handlers and SPA fallback to `/index.html`), plus Firebase Hosting config for static SPA serving.
- **Mobile:** Progressive Web App (`vite-plugin-pwa`).
- **AI:** Google Gemini via `@google/genai` SDK (server-side only; `GEMINI_API_KEY` is never exposed in browser bundles).

