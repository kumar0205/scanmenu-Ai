---
id: plans-faq-and-limitations
title: Subscription Plans, FAQs, and Verified Limitations
category: pricing-and-faq
audience: prospective-owners, restaurant-owners, general
sourceFiles: src/pages/admin/Subscription.tsx, src/context/I18nContext.tsx, functions/src/index.ts, api/ai/_lib/prompts.ts
---

## Current Subscription Plans
The ScanMenu admin Subscription screen (`/admin/subscription`) defines three plan tiers: **Free**, **Pro**, and **Business**.

**Important pricing note:** In the current application codebase, all three tiers (`Free`, `Pro`, and `Business`) are currently listed at **₹0** (no paid billing gateway amounts are configured in the app yet). Confirm finalized commercial pricing and billing terms directly with ScanMenu before making purchasing commitments.

Listed features per tier in the app UI:
- **Free (`₹0/forever`):** 1 restaurant, up to 15 menu items, 4 tables, basic QR codes, WhatsApp ordering, and "ScanMenu" branding on the menu.
- **Pro (`₹0/month` — highlighted as Most Popular):** Everything in Free, unlimited menu items, unlimited tables, remove ScanMenu branding, real-time order dashboard, customer ratings system, basic analytics, and priority support.
- **Business (`₹0/month`):** Everything in Pro, multiple branches, staff accounts, advanced analytics, Google Business integration, customer rewards system, custom domain support, and dedicated support.

## Frequently Asked Questions
These Q&As match the Subscription FAQ defined in ScanMenu's localization files (`src/context/I18nContext.tsx`):
- **Can I change my plan later?** Yes, you can upgrade or downgrade your plan at any time. Simply contact us and we will adjust your subscription.
- **What payment options do you support?** We support all major payment methods including UPI, Credit/Debit cards, Net Banking, and digital wallets.
- **Is there a setup fee?** No, there are no hidden setup fees. You only pay the listed price for your chosen plan.
- **Can I cancel my subscription?** Yes, you can cancel your subscription at any time. Your plan will remain active until the end of the billing period.

## Verified Product Boundaries and Current Limitations
To stay accurate and avoid overpromising, note these verified behaviors in the current codebase:
- **No mandatory online dine-in payment gateway:** Dine-in table orders go straight to the kitchen dashboard so guests settle directly with the restaurant. Delivery checkout currently operates with Cash on Delivery (cash or UPI at handover).
- **Deep-sleep push notifications:** Server-side Firebase Cloud Messaging (FCM) push notifications for sleeping mobile devices are **not yet implemented** in `functions/src/index.ts`. Notifications currently use the browser `Notification` API and audio alerts when the web app is open.
- **Opening hours & allergen data:** Standard restaurant menu records do not store structured opening hours or full allergen/ingredient lists; the AI Menu Assistant honestly declines to guess when those details are missing.
- **Manual AI menu indexing:** Owners trigger menu embedding updates manually via Settings or the Menu sync button rather than automatic real-time re-embedding on every dish edit (though the restaurant chat also injects live item availability and prices on every request).
- **No unverified claims:** Specific SLA percentages, customer counts, or response-time guarantees are not defined. For setup requests or commercial pricing details, contact `cjvkumarraja@gmail.com` or use the **Contact** form (`#contact`) on the ScanMenu landing page.

