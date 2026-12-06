# Deploying

## Backend on Render
1. Push the repo to GitHub.
2. Render -> New -> Blueprint, pick the repo (it reads `render.yaml`), or create a Web Service by hand with root directory `backend`.
3. Set env vars in the dashboard:
   - `GEMINI_API_KEY` (from Google AI Studio)
   - `ALLOWED_ORIGINS` = your Vercel URL (comma separated if more than one, no trailing slash)
4. Check `https://<service>.onrender.com/health` returns `{"status":"ok"}`.

The free plan sleeps after ~15 minutes idle, the first request after that takes about 30-50 seconds.

## Frontend on Vercel
1. Import the repo, set **Root Directory** to `frontend`.
2. Add env var `NEXT_PUBLIC_API_URL` = the Render URL (no trailing slash).
3. Deploy, then put the Vercel URL into the backend's `ALLOWED_ORIGINS` and redeploy the backend.

## Smoke test after deploy
- open the site, paste a JD, upload a PDF, get a result
- download DOCX and PDF
- try a `.txt` file and a 6 MB file to see the error messages
