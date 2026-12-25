---
id: owner-dashboard-and-operations
title: Owner Dashboard, Menu Management, Analytics, and Settings
category: owner-dashboard
audience: restaurant-owners, prospective-owners
sourceFiles: src/pages/admin/Menu.tsx, src/pages/admin/Tables.tsx, src/pages/admin/Orders.tsx, src/pages/admin/Ratings.tsx, src/pages/admin/Analytics.tsx, src/pages/admin/Settings.tsx, src/context/I18nContext.tsx, vite.config.ts
---

## Owner Dashboard Overview
The ScanMenu admin workspace lives at `/admin` and supports both light and dark modes with a collapsible sidebar. Core sections available to owners (and superAdmins) are:
- **Dashboard (`/admin/dashboard`):** Live summary of today's orders, revenue, menu item count, active/occupied/available tables, quick actions, and recent orders.
- **Orders (`/admin/orders`):** Real-time incoming order queue accessible to owners, superAdmins, and waiters.
- **Menu (`/admin/menu`):** Category and dish management, availability toggles, combos, image uploads, CSV bulk import, and AI menu sync.
- **Tables (`/admin/tables`):** Table management, occupancy status, and QR code generation/printing/downloading.
- **Ratings (`/admin/ratings`):** Customer feedback review queue with pending/verified status and reward claim tracking.
- **Analytics (`/admin/analytics`):** Day, week, and month revenue and order insights.
- **Subscription (`/admin/subscription`):** Plan selection and subscription FAQs.
- **Settings (`/admin/settings`):** Branding, delivery, taxes, rewards, Google Business link, AI assistant controls, staff PIN access, PWA installation, and danger-zone controls.

## Live Order Status Workflow
Orders track real-time status transitions inside the dashboard:
- **Dine-in lifecycle:** `pending` → `accepted` → `preparing` → `ready` → `served` (or `completed`).
- **Delivery lifecycle:** `pending` → `accepted` → `preparing` → `ready` → `out_for_delivery` → `delivered`.
- **Cancellation:** Active orders can be moved to `cancelled`.
Daily order numbers reset per calendar day using IST (UTC+5:30) atomic counters (`dailyCounters`).

## Menu, Categories, and Bulk CSV Import
From `/admin/menu`, restaurant owners can:
- Create, edit, reorder, activate/deactivate, and delete menu categories.
- Add, edit, and delete dishes with name, description, price, Veg/Non-Veg indicator, image upload, and live availability toggle.
- Configure **Combo** items with multiple Pax pricing tiers (e.g., 1, 2, or 4 persons).
- Bulk import menu items via **CSV Import** (maximum file size 1 MB), complete with a downloadable sample template (`scanmenu_sample_import.csv`).
- Trigger **AI Menu Sync** directly from the Menu screen to re-index active items for the restaurant's AI Menu Assistant.

## Table Management and QR Code Generation
From `/admin/tables`, owners can add tables, track status (`available`, `occupied`, `inactive`), and generate table-specific QR codes containing the restaurant slug, table number, and a 4-character `qrToken` (`?table=...&p=...`). QR codes can be viewed, downloaded, or printed directly from the dashboard, and tokens can be regenerated if a table QR needs to be replaced.

## Analytics and Automated Insights
From `/admin/analytics`, owners can inspect **Day**, **Week**, and **Month** views powered by Recharts visualizations and Firestore daily/monthly rollups. Metrics include:
- Total orders, completed orders, cancelled orders, total revenue, average order value, and highest single order.
- Hourly revenue distribution and peak/best hour.
- Top-selling items (by count and revenue) and category revenue breakdown.
- Weekday revenue averages and daily revenue trends.
- Rule-based insights such as period-over-period revenue comparison (triggered when change exceeds 5%) and weekday extremes comparison (triggered when difference exceeds 30%).

## Settings, Localization, and Installable Apps
Key restaurant configuration options in `/admin/settings` include:
- **Branding & Photos:** Logo and cover photos (uploaded via Cloudinary).
- **Ordering Toggles & Fees:** Enable/disable QR dine-in ordering and delivery ordering, platform fee, base delivery fee, minimum order, estimated delivery time, and per-area delivery fees.
- **Tax Settings (CGST / SGST):** Independent toggles and percentage rates for CGST and SGST, shown as line-item breakdowns on order summaries.
- **Google Business & Customer Rewards:** Configure a Google Business review URL, toggle rewards on/off, and customize discount percentage/label and dessert label/description.
- **Custom Domain Support:** Restaurants can serve their customer menu directly on a custom domain; the root route handler automatically detects non-platform hosts and renders the customer menu.
- **Multi-language Admin UI:** Supports English (`en`), Telugu (`te`), and Hindi (`hi`).
- **Installable Web App (PWA):** Configured with `vite-plugin-pwa` for installability on mobile/desktop browsers (Android Chrome and iOS Safari Add to Home Screen instructions included in Settings).

