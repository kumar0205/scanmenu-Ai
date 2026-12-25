---
id: customer-ordering-and-qr
title: Customer QR Menu, Browsing, Cart, and Ordering
category: customer-experience
audience: prospective-owners, customers, restaurant-staff
sourceFiles: src/components/landing/HowItWorksSection.tsx, src/components/landing/FeaturesShowcase.tsx, src/pages/customer/MenuPage.tsx, src/components/DeliveryCheckout.tsx, src/pages/customer/RatingPage.tsx
---

## Four-Step Dine-In Ordering Flow
ScanMenu handles table ordering in four steps:
1. **Scan:** Each table has its own printable QR code generated from the owner dashboard (`/{restaurantSlug}?table={tableNumber}&p={token}`). Guests point their phone camera at the QR code and open the menu directly in their browser with zero app downloads.
2. **Explore:** Guests browse dishes organized by category with instant search, Veg and Non-Veg filters, popular tags, price sorting, and combo meal sizes (for example, 1, 2, or 4 Pax).
3. **Order:** Guests add items to their cart, adjust quantities, attach cooking notes, optionally mark items for takeaway/parcel, and submit directly from their phone.
4. **Enjoy:** Incoming orders appear immediately inside the owner and waiter dashboard with table numbers, quantities, and notes. Staff advance each order through live statuses from pending to served.

## Smart Menu Browsing and Discovery
The customer menu (`/:restaurantSlug`) supports:
- Category-based navigation and real-time search across dish names.
- Dietary filtering for Veg and Non-Veg dishes.
- Price sorting and top-rated / popular dish highlights.
- Combo meal pricing supporting multiple party sizes (Pax tiers).
- Live availability indicators reflecting sold-out or paused items managed by the owner.
- Branded presentation using the restaurant's logo, cover images, name, address, and currency.

## Cart, Notes, and Mid-Meal Extra Items
Before submitting an order, guests can:
- Add or remove dishes and modify quantities in the cart.
- Enter a customer name and special cooking notes (for example, spice preference or oil instructions).
- Toggle **Takeaway / Parcel** packing for dine-in orders.
- View their active order history directly from the menu page.
- Add more items later during the same meal using the **+ Add Extra Items** flow, attaching additions directly to the active table order without waiting to flag down a waiter.

## Dine-In Payment vs Optional Delivery Checkout
ScanMenu handles dine-in and delivery checkout separately:
- **Dine-In Ordering:** Orders go straight to the restaurant dashboard with no mandatory online payment gate. Guests settle directly with the restaurant.
- **Optional Delivery Ordering:** When enabled by the owner, customers visiting without a table parameter can use the delivery checkout flow. Delivery checkout supports:
  - Saved customer delivery addresses (stored in Firestore for signed-in users or locally as fallback).
  - Area/place-based delivery fees configured by the restaurant, plus optional platform fee and CGST/SGST tax breakdown.
  - Minimum order validation.
  - Promo/coupon code application (percentage or flat discount, with minimum order, expiry, and usage limits).
  - Cash on Delivery (cash or UPI at handover).
  - Order tracking view for delivery status updates.

## Order Ratings and Feedback Rewards
After an order, guests can visit `/:restaurantSlug/rate/:orderId` to submit a 1–5 star rating and optional comment. Ratings are linked to the order and marked as submitted once completed to prevent duplicate rating entries. When the owner enables **Customer Rewards** and a guest leaves a 4-star or 5-star rating, the page offers the restaurant's configured reward choices (a discount label or a free dessert reward) and can direct guests to the restaurant's Google Business review link if configured.

