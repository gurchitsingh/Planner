# Planner 2027

A private daily planner with points, scores and fitness ratings. Next.js, with data in a private Vercel Blob store.

- `lib/plan.ts` holds the points, the calendar rules and every score.
- `lib/auth.ts` and `lib/store.ts` hold the login and saving.
- `components/` holds the screens. They show one column on an iPhone and two on an iPad.
- `public/sw.js` lets the app open without a connection.
- Saving waits up to 45 seconds and sends changes together, because Vercel's free plan allows 2,000 storage writes a month. The server stops at 1,700.

Run it locally: `npm install`, then `PLANNER_DATA_DIR=.data SESSION_SECRET=<32+ characters> SETUP_CODE=<any code> npm run dev`.

Forgot the password? Change `SETUP_CODE` in the Vercel project settings and redeploy. The app then asks for the new code and a new password. Your data stays.
