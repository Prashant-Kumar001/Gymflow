# Deploying GymFlow: Render (API) + Vercel (web) + MongoDB Atlas

```
Browser ──▶ your-site.vercel.app ──┬─▶ static React app
                                   └─▶ /api/*  ──(Vercel proxy)──▶ Render API ──▶ MongoDB Atlas
```

**Why Vercel proxies `/api`:** `vercel.app` and `onrender.com` are different sites, so a browser will not send the login
(refresh) cookie from one to the other. Proxying `/api` through Vercel makes the browser see a single origin, so the
cookie stays first-party and the app works as built, with no code changes.

Do the steps in this order (each URL is needed by the next step).

## 0. Put the code on GitHub

```bash
cd gymflow
git init && git add . && git commit -m "GymFlow"
git branch -M main
git remote add origin https://github.com/<you>/gymflow.git   # create the empty repo on GitHub first
git push -u origin main
```
`.gitignore` already excludes `node_modules`, `dist` and `.env`. Never commit a `.env`.

## 1. MongoDB Atlas (database)

1. Create a free cluster (M0). Pick a region near your Render region (Render is set to Singapore in `render.yaml`).
2. **Database Access** -> add a user with a long random password (letters and digits avoid URL-encoding problems).
3. **Network Access** -> add `0.0.0.0/0`. Render's free tier has no fixed outbound IPs, so the password is your protection. Keep it strong.
4. **Connect -> Drivers** -> copy the connection string and add the database name before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/gymflow?retryWrites=true&w=majority`

## 2. Email provider (Resend)

Render's free web services **block outbound SMTP** (ports 25, 465, 587), so classic SMTP will not work there. The API
therefore supports an HTTP email API:

1. Create a Resend account and an API key.
2. Verify a sending domain you own, then use an address on it as `MAIL_FROM`, e.g. `GymFlow <no-reply@yourgym.com>`.
   Without a verified domain Resend restricts who you can email (see their docs), so reset and invitation emails would not reach real members.

Skip this only for a quick test. Without it, emails are just printed in the Render logs and **forgot-password and
member/staff invitations will not work for real users.**

## 3. Render (API)

1. Render dashboard -> **New -> Blueprint** -> select your repo. It reads `render.yaml`.
2. Fill the prompted values:
   - `MONGO_URI`: from step 1
   - `CLIENT_URL`: a placeholder for now, e.g. `https://placeholder.vercel.app` (you set the real one in step 5)
   - `RESEND_API_KEY` and `MAIL_FROM`: from step 2
3. Deploy. When it is live, open `https://<service>.onrender.com/api/health`. You should see `{"success":true,"status":"ok",...}`.
4. Copy the service URL. Render may add a suffix if `gymflow-api` was taken.

## 4. Vercel (web app)

1. Edit `client/vercel.json`: replace `REPLACE-WITH-YOUR-RENDER-SERVICE.onrender.com` with your Render host. Commit and push.
2. Vercel -> **Add New -> Project** -> import the repo.
   - **Root Directory:** `client`
   - Framework preset: Vite (auto-detected). Build `npm run build`, output `dist`.
   - Environment variables: none. Leave `VITE_API_URL` unset so the app calls `/api` on its own origin.
3. Deploy and copy your production URL (or attach your own domain under Settings -> Domains).

## 5. Point the API at the real site

Render -> your service -> **Environment** -> set `CLIENT_URL` to the Vercel URL (no trailing slash; a custom domain if you
added one). Save; Render redeploys. Emails use this URL for their links, so it must be right.

## 6. Create the first admin (run on your own computer)

Never run `npm run seed` against production: it creates demo accounts with a known password.

```bash
cd server && npm install
MONGO_URI="<atlas uri from step 1>" CLIENT_URL="<your vercel url>" \
ADMIN_NAME="Your Name" ADMIN_EMAIL="you@yourgym.com" npm run create-admin
```
It prints a one-time link (valid 3 days). Open it, choose a password, then sign in. From then on add managers,
trainers and members from inside the app.

## 7. Verify (do not skip)

| Check | What you should see | If not |
|---|---|---|
| Sign in, then **reload the page** | Still signed in | The `/api` rewrite is wrong (step 4.1) or the Render URL is mistyped |
| **Audit log** -> IP column after your login | Your real public IP | Your IP is wrong, usually a Vercel/Render address. Change `TRUST_PROXY` on Render (try `3`, or `1`). This matters: with the wrong value every user shares one rate-limit bucket (30 login attempts per 15 min for everyone) |
| Forgot password for your admin email | Email arrives, link opens on your Vercel site | Check `RESEND_API_KEY`, the verified domain and `MAIL_FROM`; Render logs show Resend errors |
| Add a member | Invitation email arrives | Same as above |

Once emails are confirmed working you can set `REQUIRE_EMAIL_VERIFICATION=true` on Render.

## Free-tier realities

- **Render free sleeps after about 15 minutes idle.** The next request waits for a cold start (often tens of seconds), so
  the first login of the day can look stuck. A paid instance stays always-on. The expiry-reminder job runs inside the
  API process, so it also does not run while the service sleeps.
- **Atlas M0** is for trials: to my knowledge it has no automated backups. Move to a paid cluster before real member data matters.
- **Vercel Hobby** is intended for personal projects. This is a business app, so check Vercel's current plan terms; you may need Pro.
- Paid Render instances can use plain SMTP instead of Resend if you prefer (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`).

## Updating

Push to `main`. Render and Vercel both redeploy automatically.
