---
id: overview-and-audience
title: ScanMenu Overview and Target Audience
category: overview
audience: prospective-owners, customers, general
sourceFiles: src/pages/Landing.tsx, src/components/landing/LandingHero.tsx, src/components/landing/AudienceSection.tsx, src/components/landing/MarketplaceComparison.tsx, src/components/landing/landingData.ts
---

## What Is ScanMenu?
ScanMenu is a digital menu and in-premise QR ordering platform built for restaurants, cafes, and food outlets. It allows guests to scan a table-specific QR code with their smartphone camera, browse the restaurant's branded digital menu in a mobile browser with no app download required, customize items, and place orders directly into the restaurant's live management dashboard.

ScanMenu's core positioning is: "Your Restaurant. Your Menu. Your Customers. Your Control." In addition to QR dine-in ordering, ScanMenu also supports optional direct delivery ordering, a real-time owner and waiter dashboard, analytics, ratings with rewards, WhatsApp ordering integrations, and an optional RAG-powered AI Menu Assistant.

## Who Is ScanMenu Built For?
ScanMenu is designed for three primary groups:
- **Independent restaurants:** Give guests a branded, easy-to-browse digital menu at every table while keeping full control over categories, pricing, and daily availability.
- **Cafes and food outlets:** Handle quick walk-in turnover smoothly with instant QR scanning, clear Veg/Non-Veg filters, and direct browser ordering without app installs.
- **Owners digitizing dine-in ordering:** Move beyond static printed menus and manual slips with printable QR standees, waiter PIN access, live order tracking, and optional AI menu assistance.

## ScanMenu vs Food Delivery Marketplaces
ScanMenu is not a food delivery marketplace like Swiggy. Food delivery marketplaces and ScanMenu serve different moments:
- **Primary purpose:** Marketplaces focus on food discovery and delivery coordination; ScanMenu digitizes the restaurant's own dine-in table ordering experience.
- **Where customers use it:** Marketplaces are used remotely from home or work; ScanMenu is used inside the restaurant by scanning a QR code at the table.
- **Menu presentation:** Marketplaces list restaurants alongside competitors in a shared app; ScanMenu opens a restaurant-branded digital menu directly in the guest's browser.
- **Ordering flow:** Marketplaces route through marketplace dispatch and delivery; ScanMenu sends QR orders straight into the restaurant's own live order screen, including mid-meal extra items.
- **Customer relationship:** Marketplaces own the marketplace customer relationship; ScanMenu provides direct interaction with the restaurant's own ordering system and menu.
- **Menu management:** Marketplaces operate inside marketplace catalog workflows; ScanMenu gives restaurants direct ownership over menu presentation, categories, QR cards, and availability.

## Live Interactive Demo
ScanMenu includes a built-in interactive preview restaurant called **Spice Restaurant** so visitors can try both sides of the platform immediately without signing up:
- **Customer Menu Preview:** `/spice-restaurant?table=1` (opens Table 1 menu with sample dishes, categories, cart, and preview-mode AI menu assistant).
- **Owner Dashboard Preview:** `/admin/dashboard` (enters preview mode for Spice Restaurant, with a reset control and option to jump to Owner Sign In at `/login`).

