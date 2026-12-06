# Resume Tailor

A web app that tailors your resume to a job description. You paste the JD, upload your resume (PDF or DOCX), and an LLM rewrites it to fit the role. You can look at the result, see what changed, check how well it matches, and download it.

**Live app:** https://resume-tailor-ivory-gamma.vercel.app
**API health check:** https://resume-ranker-m86t.onrender.com/health

> The backend runs on Render's free plan, so the first request after a while can take 30-50 seconds while the server wakes up.

## Screenshots

The screenshots below use a made-up resume and a made-up job description.

**Start screen**

![Start screen](docs/screenshot-home.png)

**Tailored resume, with the skills that match the job highlighted**

![Tailored resume](docs/screenshot-resume.png)

**What changed (word-level diff against the original)**

![Diff view](docs/screenshot-changes.png)

**Scores, found keywords and suggested keywords**

![Scores and keywords](docs/screenshot-scores.png)

**On a phone**

<img src="docs/screenshot-mobile.png" alt="Mobile view" width="300">

## What it does

Required features from the assignment:

- Paste a job description (validated: not empty, 100 to 10,000 characters)
- Upload a resume as PDF or DOCX (file name and size are shown, max 5 MB)
- Backend extracts the text, sends it with the JD to Gemini, and gets back a tailored resume
- The LLM rewrites the summary, puts the matching skills first, reorders and rephrases experience bullets, and suggests missing keywords
- The tailored resume is shown in the UI and can be downloaded as **DOCX, PDF or TXT**
- Errors are handled with readable messages: wrong file type, large file, empty input, scanned PDF, LLM down or rate limited

Bonus features I added:

| Feature | How it works |
|---|---|
| Match score | % of the JD's keywords found in the resume, shown before and after |
| ATS score | Rule-based estimate out of 100 with a breakdown (contact info, sections, keywords, bullet length, resume length, numbers) |
| Diff view | Word-level diff between the original and the tailored text |
| Multiple versions | Generate again with a different style (balanced, keyword focused, concise) and compare versions side by side |
| Section-wise customization | Choose which of summary, skills, experience and projects the LLM may change |
| Cover letter | Generates a cover letter from the tailored resume and the JD, formal or friendly tone |

Not done: login and streaming responses (see [Limitations](#limitations-and-trade-offs)).

## Tech stack

| Layer | Used |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, `diff` |
| Backend | Python, FastAPI, Pydantic |
| Parsing | `pdfplumber` (PDF), `python-docx` (DOCX) |
| Export | `python-docx` (DOCX), `reportlab` (PDF) |
| LLM | **Google Gemini, model `gemini-2.5-flash`** via the `google-genai` SDK |
| Tests | pytest (backend), Vitest + Testing Library + MSW (frontend) |
| Hosting | Render (backend), Vercel (frontend) |

I used Gemini because the free tier from Google AI Studio is enough for this project. The model name is an environment variable, so it can be changed without touching code.

## How it works

```
 Browser (Next.js)
   JD textarea, file upload, options
        |
        |  POST /api/customize   (multipart: jd, resume, sections, style)
        v
 FastAPI backend
   1. rate limit (per IP) and validate input
   2. parser.py     PDF/DOCX -> clean text
   3. llm.py        prompt + JSON schema -> Gemini -> structured resume
   4. scoring.py    keyword match, ATS score, checks on what the model returned
   5. exporter.py   DOCX / PDF / TXT (used by /api/download)
        |
        v
 Google Gemini API
```

The browser never talks to Gemini directly, so the API key stays on the server.

### Why the LLM is only called once

One request returns everything: the tailored resume, the JD keywords, suggested keywords and a list of changes. The scores are calculated in Python afterwards. This keeps it fast and saves the free-tier quota.

### Prompt design

The prompt is in [`backend/app/prompts.py`](backend/app/prompts.py). The main ideas:

- **Structured output.** Gemini is given a JSON schema (`response_schema`), so the answer always parses into the same shape.
- **No inventing.** The model may rephrase and reorder but must not add employers, dates, tools or numbers. It must also not change the scope of a claim ("CI" must stay "CI", "basic SQL" must stay "basic SQL").
- **Honest keywords.** A JD keyword with no evidence in the resume is not added to the resume. It goes to "suggested keywords" instead.
- **Real title.** The summary keeps the candidate's real title, so a student reads like a student and a career switcher reads like one.
- **Nothing dropped.** Sections like Achievements or Awards go into `other_sections` so they are not lost.
- **Prompt injection.** Resume and JD are wrapped in tags and treated as data. Closing tags inside the pasted text are removed so they cannot break out of the wrapper.
- A short before/after example, and a style hint (balanced, keyword focused or concise).

### Checks done in code after the LLM answers

I tested the prompt on a few different resumes (3 years of experience, a fresher, a career switcher) and the model still made mistakes sometimes, for example adding a skill that was not in the resume. So the backend does not trust the output blindly:

- Skills that are not in the original resume are **removed** and a warning is shown
- New numbers, companies or institutions that are not in the original are **flagged**
- New tools or acronyms (for example "CI" turning into "CI/CD") are **flagged**
- The keyword lists are built in code, so every JD keyword ends up either matched or missing

## Project structure

```
resume-tailor/
  backend/
    app/
      main.py            app setup, CORS, error handlers, upload size guard
      config.py          settings from environment variables
      prompts.py         all prompts
      schemas.py         Pydantic models
      ratelimit.py       per-IP rate limiter
      routes/            customize.py, cover_letter.py, download.py
      services/          parser.py, llm.py, scoring.py, exporter.py
    tests/
    .env.example
    requirements.txt
  frontend/
    app/                 page.tsx, layout.tsx
    components/          UI pieces (upload, tabs, diff view, score cards ...)
    lib/                 api client, validation, diff, version history
    tests/               unit, component and integration tests
    .env.example
  render.yaml            Render config for the backend
  DEPLOY.md              deployment steps
```

## Run it locally

You need Python 3.12+, Node 20+ and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

**Backend**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env               # then put your key in GEMINI_API_KEY
uvicorn app.main:app --reload --port 8000
```

**Frontend** (in a second terminal)

```bash
cd frontend
npm install
cp .env.example .env.local         # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

Open http://localhost:3000.

### Environment variables

Backend (`backend/.env`):

| Name | Default | Meaning |
|---|---|---|
| `GEMINI_API_KEY` | none | your Gemini key (required) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | model to use |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | comma separated frontend URLs allowed by CORS |
| `MAX_FILE_MB` | `5` | upload size limit |
| `RATE_LIMIT_PER_MIN` | `8` | requests per minute per IP on the LLM endpoints |

Frontend (`frontend/.env.local`):

| Name | Meaning |
|---|---|
| `NEXT_PUBLIC_API_URL` | URL of the backend |

Real keys are never committed. `.env` files are git-ignored, only the `.env.example` files are in the repo.

## API

| Method | Path | What it does |
|---|---|---|
| POST | `/api/customize` | multipart form: `jd`, `resume` (file), `sections` (comma separated), `style`. Returns the tailored resume, scores, keywords, changes and warnings |
| POST | `/api/cover-letter` | JSON: `jd`, `resume`, `tone`. Returns the letter text |
| POST | `/api/download` | JSON: `resume`, `format` (`docx`, `pdf`, `txt`). Returns the file |
| GET | `/health` | health check |

Errors always come back as `{"detail": "readable message"}` with a proper status code (415 wrong type, 413 too large, 422 bad input, 429 too many requests or LLM rate limit, 502 LLM problem).

## Tests

```bash
cd backend  && python -m pytest          # 97 tests
cd frontend && npm test                  # 112 tests
```

- **Backend unit tests:** parser, scoring, exporter, retry and cache logic
- **Backend integration tests:** the real routes, parser and exporter run together and only the Gemini client is faked. They check what ends up in the prompt, the full flow (customize, download, cover letter), CORS, size limits and the guards above
- **Frontend unit tests:** validation, diff, version history, API client (against a mock server)
- **Frontend component and integration tests:** the whole page flow with errors, retries, multiple versions, history and downloads
- Normal test runs never call Gemini, so they do not use the free quota. One test that calls the real API is skipped unless you run `RUN_LIVE=1 python -m pytest tests/test_integration.py -k live`

## Things I handled on purpose

- **Free-tier friendly:** identical requests are served from an in-memory cache (32 entries). Retries with backoff (1s, 3s) happen only for 429, 500 and 503
- **Rate limit:** 8 requests per minute per IP, thread-safe, with bounded memory. It uses the last `X-Forwarded-For` entry, because that is the one the platform proxy adds
- **Upload safety:** the extension and the file's first bytes must agree, files over 5 MB are rejected, only the first 6 PDF pages are read, and a DOCX that unpacks to more than 20 MB is rejected (zip bomb)
- **Blocking work off the event loop:** the routes are plain `def`, so FastAPI runs the PDF parsing and the Gemini call in a threadpool
- **Download filenames** are reduced to plain ASCII, and characters that break DOCX/XML are stripped before exporting
- **Frontend:** broken or old data in localStorage is ignored instead of crashing the page, tabs support the keyboard (arrow keys, Home, End), and a request times out after 90 seconds with a clear message

## Limitations and trade-offs

- **The downloaded resume uses my own simple template.** The original layout, fonts and design of the uploaded file are not kept, only the content
- **Scanned (image) PDFs do not work** because there is no OCR. The user gets a message about it. Two-column PDFs can come out in a mixed-up order
- **The PDF export cannot show non-Latin text** (for example Hindi or Chinese) because it uses a built-in font. DOCX and TXT are fine
- **Match and ATS scores are estimates.** They count keywords and check a few rules. They are not a real ATS and not a promise of how a company's system will score the resume
- **Keyword matching is literal.** "REST API" and "RESTful services" are different words for the matcher
- **The LLM can still be wrong.** The checks in code catch a lot but not everything. The UI shows warnings and tells the user to review the result before sending it
- **No login.** History (up to 10 versions) is kept in the browser's localStorage, so it is per browser and is lost if the user clears it
- **No streaming.** The model returns structured JSON, and showing half a JSON on screen is not useful, so the user sees a loading state instead
- **Cache and rate limiter live in memory.** They reset on restart and are not shared if the app runs on more than one instance. Redis would be the next step
- **Render free plan:** cold start after idle time, and Gemini's free tier has its own limits, so heavy use will get a "busy, try again" message
- The upload size limit is checked from the `Content-Length` header, so a chunked upload skips that early check (the route still checks the size after reading)

## What I would improve next

- OCR for scanned PDFs
- Keep the original DOCX formatting and edit it in place instead of generating a new file
- A Unicode font for the PDF export
- Streaming a progress status while the LLM works
- Login with a database to save history across devices
- Better keyword matching (synonyms, stemming)
- Browser end-to-end tests with Playwright

## Deployment

See [DEPLOY.md](DEPLOY.md). In short: backend on Render using `render.yaml` (set `GEMINI_API_KEY` and `ALLOWED_ORIGINS` in the dashboard), frontend on Vercel with the root directory set to `frontend` and `NEXT_PUBLIC_API_URL` pointing to the Render URL.
