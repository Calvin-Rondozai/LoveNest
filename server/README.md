# LoveNest API

The backend for the LoveNest mobile app and admin dashboard: accounts, products, orders and payments. It also serves the admin dashboard at `/admin` and the legal pages at `/legal`.

| | |
|---|---|
| Runtime | Node.js 20 (TypeScript, ES modules) |
| Web framework | Hono 4 on `@hono/node-server` |
| Auth | Better Auth 1.7: email and password, phone, security-question password reset, admin roles, suspension, Expo |
| Database | Turso (libSQL / SQLite) via Drizzle ORM; a local SQLite file in development |
| Photos | Cloudinary or the LoveNest database |
| Payments | EcoCash send-money USSD plus a confirmation screenshot |
| Hosting | Render free web service + UptimeRobot |

## What it does

- **Accounts**: sign-up with phone and a security question (Terms acceptance required and recorded), immediate sign-in, password reset by answering the security question, change password, update profile, delete account, 30-day sessions.
- **Admin users API**: list, create (with a temporary password the user must change), rename, change role, suspend or reactivate (signs them out), delete. You can never remove your own admin access or the last admin.
- **Catalog**: public categories and visible products for the app; admins create, edit, hide and delete products and upload photos (validated as real JPEG, PNG or WebP pictures, max 5 MB, stored on Cloudinary or in the database). A product can also be created or updated with its photo in a single multipart request; the image is validated before any database write.
- **Serving**: text responses are compressed with gzip/deflate (images and fonts are left alone), versioned admin assets are served with immutable long-lived cache headers, and HTML and legal pages are always revalidated.
- **Checkout**: prices, totals and stock come from the database only. Stock is reserved in the same transaction as the order, so the last item can't be sold twice. Every checkout carries an idempotency key, so a retry never creates a second order.
- **Payments**: the app opens EcoCash send-money USSD (`*153*1*1*` plus the shop number, with whole-dollar totals adding the amount and totals with cents opening with the shop number only). The customer uploads a confirmation screenshot, validated as a real image and stored with product photos. An admin checks EcoCash and approves the payment, which confirms the order. Delivery is Mutare only.
- **Order progress**: admins move orders one step at a time (or cancel while the EcoCash screenshot awaits approval, which returns stock) with an optional note; customers see each step and note in the app.

## Run it locally

```bash
cd server
npm install
cp .env.example .env            # then edit .env
npx auth secret                 # paste the output into BETTER_AUTH_SECRET
npm run db:migrate
npm run db:seed                 # categories, starter products, first admin from SEED_ADMIN_*
npm run dev                     # http://localhost:3000
```

- Health: http://localhost:3000/health
- Admin dashboard: http://localhost:3000/admin
- Legal pages: http://localhost:3000/legal

Without Cloudinary keys, photos and payment screenshots are stored in the database and served at `/images/:id`. Set `ECOCASH_MERCHANT_NUMBER` to the shop EcoCash number shown in the app.

### Running the mobile app against your PC

In the project root, create `.env` from `.env.example` and set `EXPO_PUBLIC_API_URL`:
- Android emulator: `http://10.0.2.2:3000`
- Phone on the same Wi-Fi: `http://<your PC IP>:3000` (find it with `ipconfig`)

Restart `npx expo start` after changing `.env`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with auto-reload |
| `npm test` | Tests against a throwaway database (auth, checkout, stock, EcoCash screenshot payment, image upload validation, admin rules, security) |
| `npm run typecheck` | TypeScript check |
| `npm run build` / `npm start` | Production build and start (migrations, and seeding if `SEED_ADMIN_*` is set, run on start) |
| `npm run db:generate` | Create a migration after changing `src/db/app-schema.ts` |
| `npm run db:migrate` / `npm run db:seed` | Apply migrations / seed (both safe to re-run) |
| `npm run auth:schema` | Regenerate `src/db/auth-schema.ts` after changing Better Auth plugins or fields |

## Going live: step by step

None of these services asks for a credit card. Do them in this order; each step says which settings to copy.

### 1. Turso (database)

1. Sign up at [turso.tech](https://turso.tech) with GitHub.
2. Create a database named `lovenest`, location **Frankfurt** (closest to Render's Frankfurt region).
3. Open the database and copy its URL (`libsql://lovenest-<you>.turso.io`) into `DATABASE_URL`.
4. Create a token (Generate Token, read and write) and copy it into `DATABASE_AUTH_TOKEN`.

### 2. Email

Accounts do not send mail (no verification codes). Leave `RESEND_API_KEY` empty.

### 3. Cloudinary (product photos)

1. Sign up at [cloudinary.com](https://cloudinary.com).
2. Dashboard > API Keys: copy Cloud name, API Key and API Secret into `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`.

### 4. EcoCash (payments)

Set `ECOCASH_MERCHANT_NUMBER` to the shop EcoCash number in local form (`07XXXXXXXX`). Customers send money with `*153*1*1*` plus that number; whole-dollar totals include the amount without decimals, while totals with cents open with the number only. They then upload a screenshot, which you approve in the admin dashboard (**To verify**).

### 5. Render (hosting)

1. Push the repository to GitHub.
2. [render.com](https://render.com) > sign up with GitHub > New > **Blueprint** > pick the LoveNest repo. Render reads `render.yaml` (Node 20, Frankfurt, free plan, health check, generated `BETTER_AUTH_SECRET`).
3. Fill in the settings it asks for:
   - `BETTER_AUTH_URL`: the service URL Render shows, e.g. `https://lovenest-api.onrender.com` (you can set it after the first deploy, then redeploy)
   - everything from steps 1 to 4 (leave Cloudinary blank if using database photos)
   - `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`: your first admin (a strong password)
4. Deploy. Check `https://<url>/health` shows `"ok":true` and `"payments":"ecocash"`.
5. Sign in at `https://<url>/admin`, then **delete `SEED_ADMIN_PASSWORD`** from Render's Environment settings.

### 6. UptimeRobot (keep the free server awake)

1. [uptimerobot.com](https://uptimerobot.com) > Add New Monitor > HTTP(s).
2. URL `https://<your Render URL>/health`, interval 5 minutes.

Render's free plan sleeps after 15 minutes without traffic; the monitor prevents that so customers never hit a cold server. When the shop earns, Render's paid plan removes the need for this.

### 7. Point the app and legal links at production

- App `.env` (or EAS environment variables): `EXPO_PUBLIC_API_URL=https://<your Render URL>`.
- `src/legal/content.ts` > `LEGAL_INFO`: fill in the business details and set the three URLs to `https://<your Render URL>/legal/privacy.html`, `/legal/terms.html` and `/legal/delete-account.html`. Run `npm run legal:site` and push.
- Paste those URLs into the Google Play Console (see `PLAY_STORE.md`).

## Security notes

- All settings are validated at startup; production stops if a required key is missing or `BETTER_AUTH_SECRET` is weak.
- Passwords are hashed by Better Auth (scrypt) and never logged. Email codes are never logged in production.
- Rate limits: Better Auth limits sign-in, sign-up, password changes and account deletion in the database; checkout and screenshot upload have their own limits.
- Cross-site protection: the dashboard is served from the API's own origin with `SameSite=Lax` cookies, a strict Content Security Policy, and an origin check on every state-changing request.
- Payment safety: an order is only marked paid after an admin checks EcoCash and approves the screenshot. LoveNest never collects EcoCash PINs.
- Uploads: 5 MB limit and full picture validation before storage: file signature, container and marker structure, PNG CRCs, decoded PNG pixel data, dimensions up to 25 megapixels, unknown critical chunk rejection, and rejection of trailing hidden payloads. PNG metadata chunks are stripped, stored bytes and content type come from the validator, and Cloudinary re-encodes when configured.
- Node 20 reached end of life in April 2026 and no longer gets security fixes. Everything here runs on it, but plan to move to Node 22 LTS when you can (change `NODE_VERSION` in `render.yaml` and `engines` in `package.json`).
