---
id: ai-menu-assistant
title: Restaurant AI Menu Assistant (RAG Feature)
category: ai-features
audience: restaurant-owners, prospective-owners, customers
sourceFiles: api/ai/chat.ts, api/ai/index-menu.ts, api/ai/_lib/gemini.ts, api/ai/_lib/embeddings.ts, api/ai/_lib/retrieval.ts, api/ai/_lib/prompts.ts, src/components/AiMenuAssistant.tsx, src/pages/admin/Settings.tsx, src/components/landing/AiAssistantSection.tsx
---

## What Is the AI Menu Assistant?
ScanMenu includes a built-in, per-restaurant **AI Menu Assistant** embedded inside the customer menu page (`/:restaurantSlug`). Guests tap the floating **Ask AI** button to ask natural-language questions about that specific restaurant's menu, such as:
- Best vegetarian or non-vegetarian options.
- Dishes under a specific budget (e.g., "under ₹300").
- Combos, active delivery coupons, and feedback rewards.
- Category listings, spicy picks, or details about specific dishes.

Each restaurant's assistant is isolated to its own live catalog and indexed menu knowledge — it never mentions or reveals other restaurants.

## How the Restaurant RAG Pipeline Works
The restaurant chatbot runs through server-side Vercel API routes using Google Gemini (`@google/genai`):
1. **Indexing (`POST /api/ai/index-menu`):** Triggered manually by the restaurant owner from **Settings → AI Menu Assistant** ("Index Menu for AI" / "Re-index Menu for AI") or the **Sync AI** action in **Menu**. It builds an overview chunk (info, delivery, rewards, coupons) plus category-grouped item chunks (up to 22 items per chunk), generates embeddings with `gemini-embedding-001`, removes stale chunks, writes vectors to `restaurants/{restaurantId}/ai_knowledge/{chunkId}`, and records metadata in `aiIndexMeta`.
2. **Retrieval & Grounded Generation (`POST /api/ai/chat`):** Embeds the guest's question, ranks stored chunks with cosine similarity (top 4 matches), and also injects live available/unavailable menu items (up to 140 items) and active coupons into the prompt for `gemini-2.5-flash`. Responses are returned as validated JSON and kept concise (2–4 lines unless listing a category).

## Optional AI Auto-Order (Two-Step Confirmation)
Restaurant owners can toggle **AI Auto-Order** in **Settings**. When enabled (and the store is open for the customer's mode):
- Guests can ask to order dishes (e.g., "order 1 Paneer Tikka and 2 Garlic Butter Naan") or order items already in their cart.
- **Step 1 (Draft):** The assistant returns a structured interactive **Confirm Order** (dine-in) or **Add Items to Cart** (delivery) card with server-verified prices, combo Pax sizing, CGST/SGST tax calculation, and optional name, cooking note, and parcel fields.
- **Step 2 (Confirm):** Only after the customer explicitly confirms does the order proceed to be placed or added to the cart.
When AI Auto-Order is turned off, the assistant only answers questions and guides customers to use the menu and cart button.

## Honest Boundaries and Guardrails
The AI Menu Assistant enforces strict grounding rules:
- Never invents dishes, prices, combos, or offers missing from the restaurant's live data.
- Never recommends sold-out items as available.
- Obeys dietary (Veg/Non-Veg) and budget filters specified by the customer.
- When asked about **ingredients or allergens** not explicitly written in a dish description, it refuses to guess and directs the guest to confirm with the restaurant.
- When asked about **opening hours** (which are not stored in the menu schema), it states they are not listed and advises checking with the restaurant.
- Rate-limited per IP (20 requests per 60 seconds per serverless instance).
- In the **Spice Restaurant** preview demo, chat runs locally using a deterministic preview simulation (`previewAiChat.ts`) rather than calling live Gemini APIs.

## Separation From ScanMenu Product Knowledge
The restaurant AI Menu Assistant (`api/ai/*` and `restaurants/{id}/ai_knowledge`) strictly serves **individual restaurant menus and diner questions**. General questions about the ScanMenu platform itself belong to a separate, isolated ScanMenu product knowledge base stored in the top-level `scanmenu_product_knowledge` collection so restaurant menu data and platform documentation never mix.

