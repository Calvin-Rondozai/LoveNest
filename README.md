<p align="center">
  <img src="assets/logo.png" alt="LoveNest logo" width="96" />
</p>

<h1 align="center">LoveNest Gifts</h1>

<p align="center"><em>Gifts for every moment, delivered with love.</em></p>

LoveNest is a gift-shopping mobile app for Zimbabwe, built with Expo and React Native. Customers browse gifts by occasion, add a personal touch, and have them delivered in Mutare, paying by EcoCash.
Built by Calvin Rondozai.

> **Status:** production-ready code. The app and admin dashboard run on the real API in [`server/`](server/README.md). To go live, create the service accounts and follow **Going live** in the server README.

---

## Features

**Shopping**
- Home dashboard with a branded logo and wordmark header, a notification button in the app bar, an always-visible pill-shaped search bar with no leading icon, a brightened themed promotional carousel with script badges, auto-scroll and indicators, **Shop by Occasion** shortcuts and a **Latest Gifts** list with stock counts. Search and **Shop Now** open the market.
- Market (Categories tab) with an **All** view by default, icon-free pill category filters (a left rail on wider screens), a responsive 2 to 5 column grid with larger product cards, brand-coloured prices and colour-coded remaining stock pills (green in stock, amber low stock, red sold out), app bar search that morphs open, and search across product names, descriptions and categories.
- Product details, cart, and a 4-step checkout: **Cart → Delivery → Confirm → Payment**. Delivery is Mutare only; recipient name and phone are pre-filled from the account and can be edited on Confirm. Payment is EcoCash: the payment screen explains the real flow (tap Pay, the phone dialer opens with the EcoCash USSD code, follow the prompts, then upload your screenshot). Whole-dollar totals include the amount in the code, while totals with cents open with the shop number only. Choose a screenshot in the upload card and tap **Upload the confirmation screenshot**. Delivery fee is US$5 under US$50 subtotal, US$10 at US$50+.
- **Order tracking**: My Orders shows each order's status and a colour-coded progress bar; Order Details shows a colour-coded step-by-step timeline (Order placed, Confirmed, Being prepared, Out for delivery, Delivered, or Cancelled), notes from the shop and items. The summary card holds the order status, payment method, colour-coded payment status and delivery details, with no duplicate Payment card. The Cancel Order button is available only while the order is placed and the EcoCash screenshot is awaiting approval; after the admin approves the EcoCash payment the order can no longer be cancelled in the app, so contact the shop on WhatsApp to stop it. After you upload a screenshot the order shows Payment pending verification until an admin confirms the money arrived; **Check status** refreshes the order and opens My Orders. Status changes arrive as in-app notifications. Pull down to refresh.

**Accounts**
- Email/password sign-up and login. Sign-up collects name, email, phone, password and a **security question**, then opens Login. After the first sign-in, the app stays signed in until you log out, delete the app, or delete the account. New users land on Create Account; Login is shown after logout.
- Forgot password uses the **security question** chosen at sign-up. Older accounts without a question contact LoveNest on WhatsApp.
- Signing up requires accepting the Terms and Privacy Policy and confirming age 18+. The accepted version is recorded.
- Profile: **Edit My Details** (name and phone), **Change Password**, a Light/Dark pill toggle, **Contact Support** and in-app **Delete Account** (as Google Play requires). Row icons and destructive actions are red, Log Out is red, and Contact Support uses normal text with a green WhatsApp icon.
- Product details show the full product photo without cropping, a brand-coloured price and a colour-coded remaining-stock pill.

**Security**
- Shared form validation (`src/utils/validation.ts`) for email, names, passwords (8+ characters, a letter and a number), addresses and phone numbers.
- Client-side rate limiting (`src/utils/rateLimit.ts`) on login, sign-up, reset-code requests, code entry and order placement, with lockouts that double each time and a live countdown. Network failures never count as failed attempts.
- Phone numbers can be typed locally (`0771 234 567`) or internationally (`+263…`) and are always stored in full international form (`+263771234567`).
- Upload validation: every product photo and EcoCash screenshot is checked on the server as a real JPEG, PNG or WebP picture, up to 5 MB and 25 megapixels. Validation checks file signatures, container and marker structure, PNG CRCs, decoded pixel data and dimensions, rejects unknown critical chunks, truncated files, renamed scripts and trailing hidden payloads, and strips PNG metadata before storage. The stored content type and bytes come from the validator, and API image responses add `nosniff` and a sandboxed content security policy.

**Engagement and support**
- 3-page onboarding shown on first launch.
- In-app notification centre (bell on Home) with an unread badge, mark-as-read, order updates, a new-arrival alert whenever newly uploaded products are synced (on launch, foreground or a one-minute refresh while active), and links to orders, products or the market.
- One-tap WhatsApp chat with the shop, with a pre-filled message.
- Light and dark mode with Apple-inspired semantic colours: system backgrounds, layered surfaces, balanced greys, accessible text and status colours, and a restrained LoveNest red accent. Every screen adapts to both themes and to small and large displays.

**Admin dashboard** (`admin/`)
- Separate web dashboard in HTML, CSS, JavaScript and Bootstrap 5, designed to Apple's Human Interface Guidelines. It has a modern white theme with light, dark and system appearance modes; the choice is saved in the browser and can be switched from the toolbar or the sign-in screen.
- **Overview**: open orders, customers, new sign-ups and products, an "Orders to handle" list (oldest first), recent sign-ups and products.
- **Orders**: search by order number, customer or recipient; filter To verify, Active, Delivered, Cancelled or All. To verify shows EcoCash screenshots waiting for approval. Open an order to see the customer, recipient (tap to call), items, payment screenshot and full history, then approve payment, move it to the next step with an optional message, or cancel it only while the EcoCash screenshot is awaiting approval and the order is still placed. Orders only move forward one step at a time; delivered and cancelled orders are locked. Cancelled paid orders are flagged "Refund due".
- **Products**: search, filter by category, add and edit with photo upload (JPG, PNG or WebP only: real file signatures are checked, images are decoded and their dimensions are verified, then they are resized and re-encoded to stay under the server's 2 MB limit), hide or show in the app, delete. A product is saved with its photo in a single request. Add or delete shop categories (a category can be deleted only when it has no products).
- **Users**: search, filter by role, create (with a generated temporary password), edit name, role and status, suspend or reactivate, delete. You can't delete or demote yourself or the last admin.
- Sidebar on wide screens and a floating tab bar on phones; follows the light, dark or system mode; 44pt tap targets; confirmation only for deletes that can't be undone.
- Search inputs are debounced, and list updates after a mutation come from the response instead of refetching every list. The server compresses text responses and sends versioned admin assets with long-lived immutable cache headers; HTML always revalidates.

**Legal**
- Privacy Policy, Terms of Use and Returns & Refunds Policy in the app (Profile → Legal & Account) and as generated public web pages.

## Tech stack

| | |
|---|---|
| Framework | Expo SDK 57 · React Native 0.86 · React 19 · TypeScript |
| Navigation | React Navigation 7 (native stack + bottom tabs) |
| State | Zustand, persisted with AsyncStorage |
| Fonts | Poppins + Pacifico (`@expo-google-fonts`) |
| Icons | `@expo/vector-icons` (Ionicons, MaterialCommunityIcons) |
| Admin dashboard | HTML, CSS, vanilla JavaScript, Bootstrap 5.3 and Bootstrap Icons (bundled in `admin/vendor`) |

## Getting started

```bash
npm install
npm start          # Expo dev server, then press a (Android), i (iOS) or w (web)
```

Requires Node 20+. Read the [Expo SDK 57 docs](https://docs.expo.dev/versions/v57.0.0/) before changing native or Expo APIs.

### Backend and admin dashboard

Start the API first (see [server/README.md](server/README.md)):

```bash
cd server && npm install && cp .env.example .env   # fill BETTER_AUTH_SECRET and SEED_ADMIN_*
npm run db:migrate && npm run db:seed && npm run dev
```

The admin dashboard is served by the API at **http://localhost:3000/admin**. Sign in with the `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` you set.

Then point the app at it: copy `.env.example` to `.env` in the project root and set `EXPO_PUBLIC_API_URL` (Android emulator: `http://10.0.2.2:3000`; phone on the same Wi-Fi: `http://<your PC IP>:3000`).

### Development build (APK)

```bash
npx expo run:android            # builds the debug APK, installs it on the running emulator or phone
npx expo start                  # afterwards, just start the dev server and open the LoveNest app
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. A release APK is `android/app/build/outputs/apk/release/app-release.apk` (`npx expo run:android --variant release`). The `android/` folder is generated and not committed. The Play Store package name is `com.lovenest.gifts`. Production AABs are built with `npx eas-cli build -p android --profile production`.

### Trying it in development

- **Sign-up**: create an account, then sign in on the Login screen.
- **Password reset**: Forgot password, enter your email, answer the security question you chose at sign-up, then set a new password.
- **Mobile money**: Pay opens EcoCash USSD (`*153*1*1*` plus the shop number; whole-dollar totals add the amount without decimals, while totals with cents open with the shop number only). Choose the confirmation screenshot in the upload card and tap **Upload the confirmation screenshot**. In the admin dashboard, **To verify** lists those orders so you can approve payment.
- **Onboarding again**: clear the app's storage, or reinstall.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the Expo dev server |
| `npm run android` / `ios` / `web` | Start and open on a platform |
| `npm run legal:site` | Generate the public legal pages into `legal-site/` from `src/legal/content.ts` |
| `npx tsc --noEmit` | Type-check the project |

## Project structure

```
App.tsx                     Fonts, splash screen and storage loading, theme provider
src/
  navigation/               Root stack (onboarding → login screens → app) and bottom tabs
  screens/                  Home, Categories (market), Cart, checkout, Orders, Profile, Notifications, Onboarding
    auth/                   Login, Sign up, Forgot password, Security question, Reset password
    legal/                  Legal document viewer, Delete account
  components/               Shared UI: Button, FormField, SelectField, OtpInput, SearchBar, ProductCard, PromotionalCarousel, AuthLayout…
  store/                    Zustand stores: auth, cart, checkout, orders, notifications, onboarding, toast
  utils/                    validation, rateLimit, phone, whatsapp, stock labels, EcoCash USSD
  legal/content.ts          Single source of truth for the Privacy Policy, Terms and Refund Policy
  data/catalog.ts           Categories and products (static for now)
  data/orderStatus.ts       Order steps shared with admin/js/orderStatus.js and the server
  data/securityQuestions.ts Preset questions chosen at sign-up for password reset
  theme.ts                  Semantic colour tokens for light and dark mode, spacing, radii, fonts
scripts/build-legal-site.mjs  Builds legal-site/*.html from the legal content
server/                     Backend API (Hono, Better Auth, Drizzle, Turso); see server/README.md
admin/                      Admin dashboard (static site)
  index.html                Sign in, app shell, pages, sheets and alerts
  css/admin.css             Apple HIG styling, light and dark palettes
  js/api.js                 Data layer: calls the LoveNest API (same origin)
  js/orderStatus.js         Order steps, mirrors src/data/orderStatus.ts
  js/app.js                 UI logic, validation, routing
  vendor/                   Bootstrap 5.3.3 and Bootstrap Icons 1.11.3 (MIT)
assets/                     App icon, splash, adaptive icons, logo (brand assets, see NOTICE)
PLAY_STORE.md               Google Play launch checklist and Data safety answers
```

## Brand and design

All colours live in `src/theme.ts` as semantic tokens shared by every screen and component.

| Token | Light | Dark |
|---|---|---|
| Brand / Primary | `#E2233F` | `#E2233F` |
| Primary text and icons | `#C01C35` | `#FF8A9A` |
| Primary soft tint | `#FCEBEE` | `#2A171B` |
| Background | `#F2F2F7` | `#121214` |
| Surface | `#FFFFFF` | `#1C1C1E` |
| Surface alt | `#F7F7FA` | `#242426` |
| Fill | `#E9E9EF` | `#2C2C2E` |
| Text | `#1C1C1E` | `#F5F5F7` |
| Text muted | `#636366` | `#AEAEB2` |
| Border | `#E5E5EA` | `#333336` |
| Success | `#1F7A35` | `#30D158` |
| Warning | `#8A5200` | `#FFB340` |
| Danger / destructive | `#C93400` | `#FF9F0A` |

Typography: **Poppins** for UI and **Pacifico** for script accents. The app icon, splash screen and Android adaptive/monochrome icons are all generated from `assets/logo.png`.

## Backend

### Chosen stack (all free, no credit card required)

| Piece | Service |
|---|---|
| Database (users, products, orders) | **Turso** (5 GB free), accessed through Drizzle so it can move to Postgres later |
| Product photos | **Cloudinary** (25 free credits a month, automatic resizing for mobile) |
| Server (login, payments, admin API) | **Render** free web service, kept awake by an **UptimeRobot** ping |
| Login | **Better Auth** on that server: email and password, phone on the account, security-question password reset |
| Payments | **EcoCash** send-money USSD plus a confirmation screenshot. An admin marks the order paid after checking EcoCash. |

Not chosen: Supabase (free projects pause after a week of inactivity), Vercel (free plan bans commercial use), Neon Auth (no official Expo support), and Fly.io, Railway and Koyeb (need a card). When the shop is earning, Render's paid plan (about $7 a month) removes the sleep issue.

### Status

All six stages are built: accounts, products, orders and payments run on the API in [`server/`](server/README.md), and both the app and the admin dashboard use it. The server README has the step-by-step **Going live** guide (Turso, Cloudinary, EcoCash, Render, UptimeRobot). Deployment is described in `render.yaml`.

The client-side checks are for user experience only. Before launch, the backend **must**:
- own the order lifecycle: accept status changes from admins only, allow just "next step" or "cancel", and record each change with a timestamp and optional note;
- let the app fetch the signed-in customer's orders (`GET /orders`) so admin updates appear in My Orders, and later send push notifications for each change;
- re-validate every field and enforce its own rate limits, returning `429` + `Retry-After` (already mapped to the app's lockout UI);
- hash passwords, hash security answers, and rate-limit password recovery;
- use idempotency keys when creating orders and payments;
- actually delete account data within the 30 days promised in the Privacy Policy.

See [`PLAY_STORE.md`](PLAY_STORE.md) for the full launch checklist.

## Legal documents

All legal text lives in [`src/legal/content.ts`](src/legal/content.ts) and is shown in the app and on the generated web pages.

1. Contact details live in `LEGAL_INFO` (`src/legal/content.ts`): LoveNest, 7928 Area 16 Dangamvura, Mutare, Zimbabwe, moseskatsande89@gmail.com.
2. When the app's behaviour changes what data is collected or how orders work, **update the policies and bump `LEGAL_VERSION` and `EFFECTIVE_DATE`**.
3. Run `npm run legal:site` and re-publish `legal-site/`.
4. Have a lawyer review the text before launch.

## Licence

The source code is licensed under the [Apache License 2.0](LICENSE).

The **LoveNest name, logo and brand images are not covered** by that licence and remain all rights reserved. See [`NOTICE`](NOTICE). Forks must use their own branding.

## Changelog

### 2026-12-31 (admin sign-in visible again)
- Admin dashboard: the live site was a blank dark page because a duplicated appearance-mode block called `.forEach` on a single element (`querySelector` instead of `querySelectorAll`) and crashed before sign-in could be shown. The sign-in screen is visible in the HTML by default, any init error still reveals it, and session restore no longer leaves both views hidden while `/api/me` runs. Admin asset URLs were bumped so browsers do not keep the broken cached `app.js`.
- No data collection, order, payment or legal rules changed, so `src/legal/content.ts`, `legal-site/` and `PLAY_STORE.md` were not updated.

### 2026-12-30 (admin dashboard modernisation)
- Admin dashboard: modern white theme with light, dark and system appearance modes, saved in the browser and switchable from the toolbar and the sign-in screen; the theme also updates the theme color and follows the device for system.
- Admin uploads: product details and photo are sent in one multipart request; the client checks real JPG, PNG or WebP signatures, decodes the file and verifies dimensions, then resizes and re-encodes adaptively so uploads stay under the server 2 MB limit; invalid files show a field error and a status line, and the upload drop is busy while checking.
- Admin performance: search inputs are debounced, list updates after a mutation come from the response instead of refetching every list, and form uploads use a longer timeout.
- Server: text responses are compressed with gzip/deflate, versioned admin assets get long-lived immutable cache headers, HTML and legal pages are no-cache, and product create/update accept multipart form data with the image validated before any database write.

### 2026-12-30 (Order Details cleanup and in-app cancel window)
- Order Details: removed the redundant Payment card. The first summary card now shows the order status, payment method, colour-coded payment status and the delivery details together with the order status, and the separate Delivery To card was removed.
- The Cancel Order button is back in Order Details, but only while the order is placed and the EcoCash screenshot is awaiting approval. Once the admin approves the EcoCash payment the order can no longer be cancelled in the app; contact the shop on WhatsApp to stop it.
- Legal: updated the Terms of Use and Returns & Refunds Policy for the in-app cancel window. `PLAY_STORE.md` needs no changes because no data collection or sharing changed.

### 2026-12-30 (payment flow, status colours, label colours and upload validation)
- Payment screen: rebuilt the payment page around the real EcoCash flow. It now explains that tapping Pay opens the phone dialer with the send-money USSD code, that you follow the prompts on your phone, and then upload the confirmation screenshot. Removed the old wording that said EcoCash would open for entering a PIN inside the app.
- Payment pending: **Check status** now awaits the server, shows a checking state and status feedback, and opens the **Orders** tab. If the check fails, the error is shown and you stay on the screen to try again.
- Order tracking: restored distinct colours for every step in the progress bar and timeline (Order placed, Confirmed, Being prepared, Out for delivery, Delivered and Cancelled) and for payment states. Added semantic `orderStatus`, `paymentStatus`, `onStatus`, `warning` and `warningSoft` tokens to `src/theme.ts`.
- Product labels: product cards and product details now show the price in the brand accent colour and the remaining-items label as a colour-coded pill (green in stock, amber low stock, red sold out), using the shared `src/utils/stock.ts` helper.
- Upload validation: product photos and EcoCash screenshots are validated on the server as real JPEG, PNG or WebP pictures before storage. Checks cover file signatures, JPEG/PNG/WebP structure, PNG CRCs and decoded pixel data, image dimensions, unknown critical PNG chunks and hidden trailing payloads. PNG metadata chunks are stripped before storage, stored content type and bytes come from the validator, and JSON base64 screenshot uploads must be valid base64 within the 5 MB limit. Added `server/test/storage.test.ts` and API rejection tests.
- No new data was collected and no order, payment, delivery or refund rules changed, so `src/legal/content.ts`, `legal-site/` and `PLAY_STORE.md` were not updated.

### 2026-12-30 (upload card and EcoCash dialer)
- Payment pending screen: removed **Cancel Order**, **View My Orders** and **Open EcoCash again**. Replaced the plain preview and separate choose/submit buttons with a dashed upload card that previews the chosen screenshot and a full-width **Upload the confirmation screenshot** button directly below it. **Check status** remains while payment is pending verification.
- EcoCash dialer: removed decimal amounts from USSD codes. Whole-dollar totals such as $15 open `*153*1*1*<shop number>*15#`; totals with cents such as $4.50 skip the amount and open `*153*1*1*<shop number>#` only.
- Cancellation is still available from Order Details while payment is pending, so order, payment and refund behaviour is unchanged. No data collection changed, so `src/legal/content.ts`, `legal-site/` and `PLAY_STORE.md` were not updated.

### 2026-12-30 (home search bar, support row and new arrival alerts)
- Home: search is back as an always-visible pill-shaped bar below the header with no app bar search button and no leading magnifier. The **Latest Gifts** row now keeps the API's newest-first order so freshly uploaded gifts appear first.
- Profile: **Contact Support** now uses the default text colour with a green WhatsApp icon; all other row icons, Log Out and Delete Account stay red.
- New product notifications: the catalog store tracks product IDs it has already seen and pushes a **New arrival** in-app notification when a sync finds products uploaded in the admin dashboard. The app refreshes the catalog on launch, on returning to the foreground, and once a minute while signed in and active. Tapping a single new-arrival notification opens that product; a multi-product alert opens the market.
- Added a semantic `whatsapp` green token to `src/theme.ts`; all colours still live in the theme file.
- Local in-app notifications only, with no new data collection, permissions or background push service. `src/legal/content.ts`, `legal-site/` and `PLAY_STORE.md` were not changed.

### 2026-12-30 (responsive market, app bar search and profile polish)
- Home: moved search into an app bar button that morphs the search field open below the header, removed the tinted wells behind occasion icons, brightened the promotional carousel tones in both themes, and switched carousel badges to the Pacifico script accent with bolder titles and buttons.
- Categories: icon-free pill category buttons, a left-side category rail on wider screens, a responsive grid that shows 2 cards per row on phones and up to 5 on large screens, larger square product photos, app bar search that morphs open, and remaining stock counts on every product card.
- Product details: larger uncropped product photo with `contain` fit and a remaining-stock pill showing how many items are left.
- Profile: red icons across the page, red Log Out, Delete Account and Contact Support actions, Contact Support moved into the account list directly before Delete Account, and the selected Light/Dark option again uses the filled pill highlight.
- All back buttons now use the chevron-back icon instead of the long arrow.
- UI only. No data, order, payment or account behaviour changed, so `src/legal/content.ts`, `legal-site/` and `PLAY_STORE.md` were not updated.

### 2026-12-30 (Home redesign and semantic theme)
- Home was audited and redesigned: logo-only header with notification bell, rounded search field, rebuilt promotional carousel with responsive proportions, semantic tones, auto-scroll, accessible indicators and a clear **Shop Now** action, occasion shortcuts, and a horizontal **Latest Gifts** list using real catalog products. Added loading and empty states, a content width cap for large screens, and bottom clearance for the floating tab bar.
- Replaced the colour setup with Apple-inspired semantic tokens in `src/theme.ts`: system backgrounds, layered surfaces, fills, text hierarchy, borders, brand primary and text tints, success and warning pairs, inverse surfaces, image overlays and promo tones. Light mode uses soft grouped greys; dark mode uses deep charcoal surfaces instead of pure black. Every screen and shared component now consumes the shared tokens with no hard-coded colours outside the theme.
- Refined UI across all screens and components: pill inputs and buttons, consistent corner radii, card borders and restrained shadows, 44 pt touch targets where space allows, pressed states, clear focus and error colours, accessible text contrast in both themes, safe-area handling, larger-screen content width caps, and fresh navigation theme wiring. The carousel arrow uses a real northeast arrow icon and the promo tones adapt to both themes.
- The floating bottom tab bar was tightened and narrowed: max width 332 px, 24 px side margins (20 px on compact phones), 2 px row padding, 7 px active pill padding, 21 px icons, 54 px height and a 10 px bottom gap above the safe area. The selected tab still expands only to fit its icon and label while inactive icons stay evenly spaced, all with smooth width and label animations.
- UI only. No data, order, payment or account behaviour changed, so `src/legal/content.ts`, `legal-site/` and `PLAY_STORE.md` were not updated.

### 2026-12-30 (floating tab bar animation)
- The floating bottom tab bar now animates the active pill width and label reveal when switching tabs. The selected tab expands to fit its icon and label while the other icons shift smoothly to make room.
- The active pill stays centred with 24 px side margins (20 px on compact phones) and sits above the bottom safe area. Tab screens now leave enough bottom padding so content is not covered by the bar.
- UI only. No data, order or payment behaviour changed, so `src/legal/content.ts`, `legal-site/` and `PLAY_STORE.md` were not updated.

### 2026-10-29 (Play package name)
- Android package name is `com.lovenest.gifts`. EAS production builds an AAB pointed at the Render API. No legal change.

### 2026-10-29 (security answer check and contact details)
- Reset password now checks the security-question answer on the server before the new-password screen. A wrong answer stays on that screen.
- Privacy Policy, Terms and Refunds use LoveNest, 7928 Area 16 Dangamvura, Mutare, Zimbabwe and moseskatsande89@gmail.com. `LEGAL_VERSION` is 2026-10-29.

### 2026-10-27 (legal: EcoCash cancel and screenshots)
- Privacy Policy, Terms of Use and Returns & Refunds now match EcoCash screenshots, admin payment checks, photo-library access, and in-app cancel only before a screenshot is uploaded. `LEGAL_VERSION` stays 2026-10-27.

### 2026-10-27 (hide cancel after proof)
- Cancel Order is hidden in the app after the EcoCash screenshot is uploaded. The shop can still cancel from the admin dashboard. No legal change.

### 2026-10-27 (screenshot upload)
- The app sends the EcoCash screenshot as JSON (base64). React Native fetch cannot attach a gallery file URI, which showed as "Can't reach LoveNest". Multipart upload still works for tests. No legal change.

### 2026-10-27 (order screenshot columns)
- Startup now adds `payment_proof_url` and `payment_proof_public_id` if they are missing. Drizzle had skipped migration 0005 because its journal timestamp was older than the previous migration, so Pay and the admin order list returned 500. No legal change.

### 2026-10-27 (EcoCash screenshot)
- Checkout opens EcoCash USSD (`*153*1*1*shop number*amount#`), then the customer uploads a confirmation screenshot. Screenshots are stored with product photos. Admins approve payment in the dashboard (**To verify**), which confirms the order.
- Privacy Policy and Terms updated for EcoCash screenshots and the removal of Paynow. `LEGAL_VERSION` is 2026-10-27.

### 2026-10-27 (Create Account to Login)
- A successful Create Account opens Login so you sign in with the new email and password. Email is pre-filled. There is still no verification code.
- Privacy Policy wording matches this sign-in step. No new data is collected (`LEGAL_VERSION` stays 2026-10-27).

### 2026-10-27 (sign in after Create Account)
- Create Account no longer emails a verification code and the app no longer calls Resend for sign-up.
- Privacy Policy and Terms updated: no verification emails, Resend is not a processor. `LEGAL_VERSION` is 2026-10-27.

### 2026-10-27 (Create Account on Render)
- The production API trusts Expo native origins (`lovenest://`, `exp://`) so Create Account from a development build works against the deployed Render backend. Metro LAN `http://` origins are still rewritten to the app scheme and are not trusted as websites.
- No legal change (same sign-up; origin check only).

### 2026-10-21 (invalid origin)
- Create Account from a development build no longer fails with Invalid origin. Native Expo origins (including Metro LAN URLs) are treated as the app scheme.
- No legal change (same sign-up; origin check only).

### 2026-10-21 (security question UI)
- Create Account uses a dropdown for the security question and a labelled text box for the answer. The button shows Creating account, not Sending code.
- No legal change (same data as the security-question reset).

### 2026-10-21 (security question reset)
- Forgot password no longer emails a reset code. At Create Account you choose a security question and answer; that answer (hashed) is how you reset the password. Email OTP remains for verifying a new account. Accounts without a question (created earlier or by an admin) are directed to WhatsApp.
- Privacy Policy and Terms updated for the security question, hashed answers, and WhatsApp recovery. `LEGAL_VERSION` is 2026-10-21.

### 2026-10-20 (splash)
- Native splash screen background is black.
- No legal change (visual only).

### 2026-10-20 (unpaid orders)
- Checkout no longer marks an order as placed on the phone until EcoCash payment succeeds. Failed or waiting payments show Payment failed or Awaiting payment, with an empty progress bar.
- No legal change (same orders and payments; only when "placed" is shown).

### 2026-10-20 (payment + categories)
- Payment pre-fills the EcoCash number from the customer's registered phone; they can still change it.
- Admin dashboard can add and delete shop categories. Category dropdowns follow light and dark mode. Products → Categories opens the editor; Add in the sheet header saves a new category.
- No legal change (same phone already collected; categories are shop data, not customer data).

### 2026-10-20 (stay signed in)
- After the first successful sign-in, the app opens on the shop instead of Login. Login shows for new users, after logout, after reinstall, or after account deletion.
- No legal change (same session already described in the Privacy Policy).

### 2026-10-20 (OTP delivery)
- Verification and password-reset codes are sent through `/api/otp`, which waits for Resend and returns an error if the email was not accepted. Existing accounts created before email verification was required can sign in without a code.
- No legal change (same email codes, no new data collected).

### 2026-10-09 (delivery polish + auth fixes)
- Delivery Details: removed apartment field; Mutare-only note is italic red text at the bottom of the page (not a card). Recipient phone still pre-fills from the account.
- Profile save refreshes the session after update. Forgot-password sends a 6-digit code by email.
- No legal change (apartment was optional; no new data collected).

### 2026-10-09 (accounts, delivery, fees)
- Removed Google sign-in. Sign-up now collects phone number and requires a 6-digit email verification code before login.
- Delivery pre-fills account name and phone; Confirm lets you edit delivery details. Profile has Edit My Details.
- Delivery fee is tiered: US$5 under US$50 subtotal, US$10 at US$50+. EcoCash PIN is approved on the phone (Paynow), with clearer waiting copy in the app.
- Privacy Policy and Terms updated for phone, email verification, Mutare delivery, fees and EcoCash PIN handling.

### 2026-10-08 (Mutare + EcoCash only)
- Delivery city is fixed to Mutare (city/town field removed from checkout).
- Cash on delivery removed; EcoCash is the only payment method.
- Privacy Policy, Terms and Data safety updated. No new data types collected.

### 2026-10-08 (development build)
- Added `expo-dev-client`; built and installed a debug APK (`com.lovenest.app`, development placeholder package name) on the Android emulator.
- No legal or Play Store changes needed.

### 2026-10-08 (keyboard fix)
- Text fields on Delivery, Payment, the payment waiting screen and all sign-in and account screens now stay above the on-screen keyboard on Android (edge-to-edge in Expo SDK 57) and iOS, with the bottom button kept visible. Dragging the form closes the keyboard. Verified on an Android emulator.
- No legal or Play Store changes needed.

### 2026-10-08 (production backend)
- Full API: admin users, products with Cloudinary photo upload, server-priced checkout with stock reservation and idempotency keys, Paynow EcoCash with hash-verified results and amount checks, order status changes, customer cancellation, account deletion that keeps order records for accounting.
- The API serves the admin dashboard at `/admin` (same origin, strict CSP) and the legal pages at `/legal`.
- Admin dashboard now uses the real API: real sign-in, forced password change for temporary passwords, photo uploads, live users and orders. Demo data removed.
- Mobile app now uses the real API through the Better Auth Expo client (session in SecureStore): sign-up, sign-in, Google sign-in (development build), reset codes by email, change password, delete account, live catalog with offline cache, checkout with EcoCash, a payment waiting screen, order history and notifications for status and payment changes. Signing out wipes personal data from the device.
- Production safety: the server refuses to start without email, photo and payment keys; development uses a terminal email log, local photo storage and a Paynow simulator.
- Deployment: `render.yaml` (Node 20, free plan, Frankfurt), migrations and first-admin seeding on start.
- 37 server tests; dashboard tested end to end in a browser against the real API.
- Privacy Policy now names Paynow, Render, Turso, Resend, Cloudinary and Google, what each receives, and that data is stored in the EU and US.

### 2026-10-08 (backend stage 1)
- New `server/` backend: Hono 4, Better Auth 1.7 (email and password, 6-digit email codes, admin roles, Expo), Drizzle ORM with libSQL (local SQLite now, Turso in production).
- Database schema for users, sessions, rate limits, categories, products, orders, order items and order events. Money stored in cents.
- Migrations run automatically on start; idempotent seed creates the catalog and the first admin.
- Security: validated configuration, security headers, strict CORS for the admin dashboard, body size limits, database-backed rate limits on sign-in, sign-up, reset codes and password changes.
- 10 automated tests (health, CORS, seeding, sign-up, sign-in, rate limiting, password reset with a 6-digit code).
- App `tsconfig.json` now excludes `server/`, `admin/` and generated folders.
- No legal changes needed yet: nothing is deployed and no new service receives customer data. The Privacy Policy will name Turso, Render, Resend, Cloudinary and Paynow when they go live.

### 2026-10-08 (orders)
- Admin dashboard **Orders** page: list, search and filter orders, open an order, advance it to the next step with a message to the customer, or cancel it (with confirmation and a refund reminder for paid orders). Overview shows open orders and an "Orders to handle" list.
- App: orders are now saved on the device with full details and history. New **Order Details** screen with a progress timeline, and progress bars on My Orders. Status changes create in-app notifications. Development builds include a "simulate next admin update" button until the backend connects the two.
- Order steps are defined once per codebase (`src/data/orderStatus.ts`, `admin/js/orderStatus.js`) with matching keys.
- Privacy Policy: order copies and progress stored on the device; delivery progress updates and team notes. Terms: order tracking in the app, and what happens when we cancel an order.

### 2026-10-08 (later)
- Admin dashboard in `admin/`: sign in, overview, product management with photo upload, and user management (create, edit, suspend, delete). Apple HIG design, responsive from phones to desktops, light and dark mode, Bootstrap bundled locally so it works on weak connections.
- **Change Password** screen in the app (Profile, Legal & Account), with lockout after repeated wrong current passwords.
- Removed all em dashes and emojis from the app, docs and generated pages.
- Backend stack finalized (see [Backend](#backend)).
- Privacy Policy: explains administrator access through the admin dashboard. Terms: password changes, accounts created by LoveNest with temporary passwords, and what suspension means.

### 2026-10-08
- Licensed under Apache 2.0 with a NOTICE excluding brand assets; added this README.
- Checkout reordered to **Cart → Delivery → Confirm → Payment**: confirm the order before paying. The Order Summary screen was merged into Confirm.
- Delivery phone number: the `+` is optional; local numbers (`077…`) are accepted and saved as `+263…`.
- Working notification centre with unread badge on the Home bell.
- WhatsApp "Order Now / Enquiries" banner opens a chat directly.
- Home search and **Shop Now** open the market, which has its own search and an empty-results state.
- Delete Account styled in brand red.
- Terms and Privacy Policy updated: open-source licence vs brand assets, confirm-before-pay, data stored on the device, WhatsApp.

### 2026-10-07
- Login, sign-up, forgot password, 6-digit verification code and reset password screens.
- Shared form validation and client-side rate limiting across all forms.
- Privacy Policy, Terms of Use, Returns & Refunds, in-app account deletion and a generated public legal site.
- 3-page onboarding; app icon, splash and adaptive icons generated from the LoveNest logo.
- **All** category as the default market view; tab bar lifted above the system navigation bar; green border on the WhatsApp icon.
