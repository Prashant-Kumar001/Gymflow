# GymFlow - Gym Management (MERN + TypeScript)

Full-stack gym management with secure authentication, role-based dashboards and the day-to-day tools a gym actually uses.

- **Server:** Node 20+, Express 4, MongoDB (Mongoose 8), Zod validation, JWT
- **Client:** React 19, Vite, Tailwind CSS 4, shadcn/ui (Radix), TanStack Query, Recharts, React Hook Form
- **Language:** TypeScript end to end

## Quick start

```bash
# 1. MongoDB (or point MONGO_URI at Atlas / your own instance)
docker compose up -d

# 2. API
cd server
cp .env.example .env        # then set the two JWT secrets (see below)
npm install
npm run seed                # demo data + logins (optional)
npm run dev                 # http://localhost:5000

# 3. Web app (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173  (proxies /api to :5000)
```

Generate strong secrets:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Demo logins (after `npm run seed`, password `Gym@12345`)

| Role | Email |
|---|---|
| Admin | admin@gymflow.dev |
| Manager | manager@gymflow.dev |
| Trainer | trainer@gymflow.dev |
| Member | member5@gymflow.dev (trainer assigned, email unverified so you can see the verify banner) |

In development, emails (verification, reset, invitations) are printed to the **server console** when SMTP is not configured.

## Features

**Authentication & account security**
- Register, login, logout, forgot / reset password, email verification (optional enforcement)
- Short-lived access token (15 min, kept in memory) + rotating refresh token in an `httpOnly` cookie
- Refresh-token **reuse detection**: replaying an old token revokes that whole login chain
- Account lockout after 5 failed attempts (15 min), constant-time login to avoid user enumeration
- "Forgot password" gives the same response whether or not the email exists
- Change password signs out all other devices; view and revoke active sessions per device
- Invite flow: staff/members created by an admin get an emailed link to set their own password (no shared passwords)
- Suspending a user kills their sessions immediately; role changes apply on the next request (role is read from DB, not trusted from the token)

**Role-based access (RBAC)** - enforced on the API, mirrored in the UI

| Capability | Admin | Manager | Trainer | Member |
|---|:-:|:-:|:-:|:-:|
| Dashboard (gym-wide, revenue) | yes | yes | - | - |
| Dashboard (own members) | - | - | yes | - |
| Personal dashboard, streak, self check-in | - | - | - | yes |
| View members | all | all | assigned only | self |
| Add / edit members, sell memberships, cancel | yes | yes | - | - |
| Delete members / staff | yes | - | - | - |
| Manage team (trainers, managers) | yes (+ admins) | trainers & members | - | - |
| Change roles | yes | - | - | - |
| Plans: view / create / edit | yes | yes | view | view |
| Plans: delete | yes | - | - | - |
| Front-desk check-in/out | yes | yes | assigned members | self |
| Audit log | yes | - | - | - |
| CSV export of members | yes | yes | - | - |

**Gym operations**
- Membership plans with features and duration; plans with history are archived, never deleted
- Sell / renew memberships (renewals stack automatically after the current plan), record payment method, cancel
- Attendance: member self check-in, front-desk check-in by search or member code, live "in gym now", automatic closing of forgotten check-outs
- Check-in is blocked without an active membership
- Expiry reminder emails (3 days before) via a background job
- Audit log of sensitive actions (kept 12 months), CSV export

**Dashboards**
- Admin/Manager: KPIs, revenue and member-growth charts, plan mix, daily check-ins, expiring memberships, live check-ins
- Trainer: the same, scoped to assigned members (no revenue)
- Member: days remaining with progress bar, workout streak, 14-day activity, trainer card, recent visits

**UI:** shadcn/ui components, responsive (mobile drawer navigation, scrollable tables), light/dark/system theme, loading skeletons, empty states, confirm dialogs, server-side field errors mapped onto forms.

## Hardening already included

helmet, strict CORS allowlist, global + per-auth rate limits, request-size limit, NoSQL-injection sanitizing plus Zod validation on every input, bcrypt (cost 12), hashed reset/verify/refresh tokens in the database, CSV formula-injection guard, no stack traces in production, graceful shutdown, env validation that fails fast.

## Deploying

Step-by-step guide for **Render (API) + Vercel (web) + MongoDB Atlas**: see [DEPLOY.md](DEPLOY.md).

## Production checklist

1. `NODE_ENV=production`, strong unique `JWT_*` secrets, real `MONGO_URI` (Atlas or replica set with backups).
2. Serve the site and API from the **same site** (e.g. `app.yourgym.com` + `api.yourgym.com`, or one domain with `/api` reverse-proxied). Keep `COOKIE_SAMESITE=lax`. Use `none` only for fully cross-site setups (requires HTTPS).
3. Behind a proxy/load balancer set `TRUST_PROXY=1` so rate limiting sees real IPs.
4. Configure SMTP (`SMTP_*`) and set `REQUIRE_EMAIL_VERIFICATION=true` if you want verified emails before login.
5. Set `CLIENT_URL` to your real site origin(s), comma separated. Run the background job (`ENABLE_JOBS=true`) on **one** instance only.
6. Build: `cd server && npm run build && npm start`; `cd client && npm run build` and serve `client/dist` with SPA fallback to `index.html`.
7. Change/remove the demo seed accounts. Never run `npm run seed -- --fresh` against real data.

## Project layout

```
server/src
  config/        env validation (zod), db
  models/        User, Plan, Membership, Attendance, AuditLog, RefreshSession
  middleware/    auth + authorize (RBAC), validate, rate limit, sanitize, errors
  controllers/   auth, users, plans, memberships, attendance, dashboard, audit
  routes/        single route table with the RBAC rule on every line
  jobs/          membership expiry reminders
  scripts/seed.ts
client/src
  components/ui      shadcn/ui primitives
  components/common  shared pieces (StatCard, Field, pagination, ...)
  components/forms   dialogs for users, plans, memberships, check-in
  context/           Auth + Theme
  pages/auth         login, register, forgot/reset, verify
  pages/dashboard    overview, members, team, plans, memberships, attendance, audit, profile
```

## Known limits / ideas for next steps

- Payments are *recorded* (cash/UPI/card) but there is no online payment gateway integration yet (Razorpay/Stripe would plug into `membership.controller.ts`).
- No automated test suite yet; no refresh of the UI in real time (dashboard polls every 60 s).
- Possible additions: workout/diet plans, class scheduling and bookings, QR check-in, invoices (PDF), 2FA, push/SMS reminders.
