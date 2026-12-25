# ScanMenu

**Your Restaurant. Your Menu. Your Customers. Your Control.**

ScanMenu is a digital menu and QR ordering platform built for restaurants, cafes, and food outlets. Guests scan a table-specific QR code to browse a branded mobile menu and place orders directly into the restaurant's live dashboard — with no app download required.

The platform also includes an optional direct delivery flow, real-time waiter and owner views, analytics, ratings with rewards, a RAG-powered restaurant AI Menu Assistant, an isolated landing-page Product AI chatbot, and WhatsApp ordering integrations.

---

## Features

### Customer Experience
- **Table QR Menu (`/:restaurantSlug?table=...&p=...`):** Instant browser menu with categories, search, Veg/Non-Veg filters, combo Pax pricing, and live item availability.
- **Dine-In & Delivery Ordering:** Table-verified dine-in orders go straight to the kitchen/order queue; optional delivery ordering supports delivery zones/fees, coupons, and Cash on Delivery checkout.
- **AI Menu Assistant:** Per-restaurant RAG assistant backed by Google Gemini (`gemini-2.5-flash` + `gemini-embedding-001`) that answers menu, diet, budget, and offer questions using live Firestore data. Supports an optional two-step **AI Auto-Order** confirmation flow.
- **Order Success & Ratings (`/:restaurantSlug/success/:orderId`, `/:restaurantSlug/rate/:orderId`):** Order confirmation and customer feedback flow with optional reward claims and Google Business review links.
- **Custom Domain Support:** Non-platform hostnames automatically serve the customer menu at `/`.

### Owner & Staff Dashboard (`/admin`)
- **Dashboard:** Today's order count, revenue, menu item count, table occupancy, and recent orders.
- **Live Orders:** Real-time order queue (`pending` → `accepted` → `preparing` → `ready` → `served`/`completed`, plus delivery statuses) accessible to owners, super admins, and waiters.
- **Menu Management:** Categories, dishes, availability toggles, combos, Cloudinary image uploads, bulk CSV import, and one-click AI menu sync.
- **Tables & QR Codes:** Create/manage tables, rotate 4-character `qrToken`s, and download or print QR codes.
- **Analytics:** Day, week, and month breakdowns powered by Recharts with peak hours, top-selling items, category revenue, and automated insights.
- **Ratings & Rewards:** Moderation/verification queue for customer reviews and reward claims.
- **Settings:** Branding, cover photos, CGST/SGST tax configuration, ordering toggles, delivery areas/fees, notification sound, Waiter PIN provisioning, AI indexing/auto-order controls, multi-language UI (`en`, `te`, `hi`), and PWA install instructions.

### Super Admin Panel (`/super-admin`)
- Platform overview, restaurant and owner management, global order tracking, revenue summary, and platform-wide defaults (`platform/settings`).

### Product AI Chatbot (Landing Page)
- Isolated knowledge-base chatbot (`POST /api/product-chat`) grounded strictly on Markdown docs in `docs/product-kb/` stored in the top-level `scanmenu_product_knowledge` Firestore collection (kept separate from restaurant menus).

### Built-In Interactive Preview Mode
Try the app without signing up using the built-in **Spice Restaurant** demo:
- **Customer Menu Preview:** `/spice-restaurant?table=1` (includes simulated local AI chat)
- **Owner Dashboard Preview:** `/admin/dashboard` (with reset button and Owner Sign In link at `/login`)

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 5, React Router 6, Tailwind CSS 3, Zustand, Framer Motion, Recharts, Lucide React
- **PWA:** `vite-plugin-pwa` (installable web app + Workbox runtime caching)
- **Backend / Database / Auth:** Firebase Authentication, Cloud Firestore (`asia-south1`), Firebase Cloud Functions (`functions/`)
- **Serverless API:** Vercel serverless functions (`api/`) — also served locally in dev by the custom `local-ai-api` Vite middleware in `vite.config.ts`
- **AI:** Google Gemini via `@google/genai` (server-side only)
- **Media:** Cloudinary uploads (`browser-image-compression`)
- **WhatsApp:** Twilio Sandbox webhook (`api/whatsapp/twilio.js`) and standalone Express Meta WhatsApp Cloud API server (`server/`)

---

## Project Structure

```text
.
├── api/
│   ├── ai/                  # Restaurant AI Menu Assistant (chat.ts, index-menu.ts, _lib/)
│   ├── product-ai/_lib/     # Isolated ScanMenu Product KB chunking, embeddings, retrieval
│   ├── product-chat.ts      # POST /api/product-chat serverless handler
│   ├── whatsapp/twilio.js   # Twilio WhatsApp Sandbox webhook handler
│   └── _lib/                # Shared server helpers (Firebase Admin, Twilio, logger, etc.)
├── docs/product-kb/         # Markdown source files for the Product AI knowledge base
├── functions/               # Firebase Cloud Functions (orders, staff PIN auth, Cloudinary signing)
├── public/                  # Static icons, logos, PWA assets, landing demo images
├── scripts/
│   ├── ingest-product-kb.mjs     # Ingest docs/product-kb/ into Firestore vector collection
│   ├── seed-firestore.mjs        # Seed sample Spice Restaurant data via Admin SDK
│   └── seed-demo-firestore.mjs   # Demo Firestore seed script
├── server/                  # Standalone Express server for Meta WhatsApp Cloud API (port 3001)
├── src/
│   ├── components/          # UI, landing, layout, delivery, AI assistant, admin components
│   ├── context/             # AuthContext, I18nContext
│   ├── firebase/            # Firebase client config, Firestore helpers, transactions, staffAuth
│   ├── hooks/               # useDashboardMetrics, useMenu, useNow, useOrders, usePWA, useRestaurant
│   ├── lib/                 # Preview demo data and local preview store
│   ├── pages/               # Landing, Login, NotFound, admin/*, customer/*, super-admin/*
│   ├── store/               # Zustand stores (useCartStore, useAnalyticsStore)
│   ├── types/               # Shared TypeScript types
│   ├── utils/               # AI API clients, analytics insights, Cloudinary, QR, notifications
│   └── vendor/zoro-avatar/  # Vendored Zoro avatar (MIT) used by the Product AI chat widget
├── firebase.json            # Firestore, Functions, and Firebase Hosting config
├── firestore.rules          # Cloud Firestore security rules
├── vercel.json              # Vercel rewrites (/api/* and SPA fallback)
└── vite.config.ts           # Vite, PWA, chunking, and local /api/* dev middleware
```

---

## Getting Started

### Prerequisites
- Node.js (v18+ for the web app and Cloud Functions; v20+ recommended for `server/` and newer dependency engines)
- npm
- A Firebase project with Authentication and Cloud Firestore enabled
- Optional: Gemini API key (for AI features), Cloudinary account (for uploads), Twilio / Meta credentials (for WhatsApp)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

#### Client-side (`VITE_*` — safe to expose in browser bundle)
| Variable | Description |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase web app API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |
| `VITE_FIREBASE_MEASUREMENT_ID` | Firebase Analytics measurement ID |
| `VITE_CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name for image uploads |

#### Server-side (never prefix with `VITE_`)
| Variable | Description |
| --- | --- |
| `FIREBASE_PROJECT_ID` | Firebase Admin SDK project ID |
| `FIREBASE_CLIENT_EMAIL` | Service account client email |
| `FIREBASE_PRIVATE_KEY` | Service account private key (with escaped `\n` newlines) |
| `GEMINI_API_KEY` | Google Gemini API key for AI chat and embeddings |
| `GEMINI_CHAT_MODEL` | Optional override (default: `gemini-2.5-flash`) |
| `GEMINI_EMBEDDING_MODEL` | Optional override (default: `gemini-embedding-001`) |
| `PRODUCT_GEMINI_API_KEY` | Optional isolated key for Product KB (falls back to `GEMINI_API_KEY`) |
| `PRODUCT_GEMINI_EMBEDDING_MODEL` | Optional embedding model override for Product KB |
| `PRODUCT_GEMINI_EMBEDDING_DIM` | Optional embedding dimension override (default: `768`) |
| `TWILIO_ACCOUNT_SID` | Twilio Account SID (WhatsApp Sandbox webhook) |
| `TWILIO_AUTH_TOKEN` | Twilio Auth token |
| `TWILIO_WHATSAPP_NUMBER` | Twilio WhatsApp sender (e.g. `whatsapp:+14155238886`) |

### 3. Run the development server
```bash
npm run dev
```
The app runs at `http://localhost:3000`. Local requests to `/api/ai/chat`, `/api/ai/index-menu`, and `/api/product-chat` are handled automatically by the `local-ai-api` plugin in `vite.config.ts`, reading server-side credentials from `.env` / `.env.local`.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server on port `3000` with local AI API routes |
| `npm run build` | Build production bundle and PWA service worker into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run TypeScript type checking (`tsconfig.app.json`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run kb:dry-run` | Preview chunking for `docs/product-kb/` without writing to Firestore |
| `npm run kb:ingest` | Embed and ingest `docs/product-kb/` into `scanmenu_product_knowledge` |

### Sub-packages
- **Firebase Cloud Functions (`functions/`):**
  ```bash
  cd functions && npm install && npm run build
  firebase deploy --only functions
  ```
- **Standalone Meta WhatsApp Server (`server/`):**
  ```bash
  cd server && npm install
  # configure server/.env from server/.env.example
  npm run dev
  ```

---

## API Endpoints

| Route | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/ai/chat` | `POST` | Public (rate-limited) | Restaurant RAG menu assistant & optional draft order builder |
| `/api/ai/index-menu` | `GET` / `POST` | Firebase Bearer token (owner) | Check AI index status or re-index a restaurant's menu |
| `/api/product-chat` | `POST` | Public (rate-limited) | Landing-page ScanMenu product Q&A assistant |
| `/api/whatsapp/twilio` | `POST` | Twilio webhook | WhatsApp Sandbox ordering webhook |

---

## Deployment

- **Vercel (recommended for full stack incl. `/api/*`):** `vercel.json` rewrites `/api/(.*)` to serverless functions and all other routes to `/index.html`. Add both `VITE_*` and server-side environment variables in your Vercel project settings.
- **Firebase (Firestore rules, Functions, Hosting):** Deploy rules/indexes/functions with `firebase deploy`. Note that Firebase Hosting alone only serves static SPA files in `dist/` and does not execute Vercel `/api/*` routes.

---

## Key Routes

| Path | Description |
| --- | --- |
| `/` | Marketing landing page (or customer menu on custom restaurant domains) |
| `/login` | Owner and Waiter sign-in |
| `/admin/dashboard` | Owner dashboard (falls back to Spice Restaurant preview if signed out) |
| `/admin/orders` | Live order queue (Owner, Super Admin, Waiter) |
| `/admin/menu` | Menu categories, dishes, combos, CSV import, AI sync |
| `/admin/tables` | Table management & QR code download/printing |
| `/admin/ratings` | Customer ratings & reward verification |
| `/admin/analytics` | Sales & revenue analytics |
| `/admin/subscription` | Subscription plan tiers & FAQ |
| `/admin/settings` | Restaurant settings, taxes, delivery, staff PINs, AI, PWA |
| `/super-admin/login` | Super Admin sign-in |
| `/super-admin/*` | Platform management (`overview`, `restaurants`, `owners`, `orders`, `revenue`, `settings`) |
| `/:restaurantSlug` | Customer digital menu (`?table=<num>&p=<qrToken>`) |
| `/:restaurantSlug/success/:orderId` | Order confirmation page |
| `/:restaurantSlug/rate/:orderId` | Order rating & reward claim page |

---

## Contact

For setup requests, onboarding, or commercial inquiries:
- Email: `cjvkumarraja@gmail.com`
- Landing page **Contact** section (`#contact`)
# scanmenu-Ai
