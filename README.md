# Flashbot

A lightweight AI chat workspace built with vanilla HTML, CSS, and JavaScript, deployed on Vercel and powered by Groq.

## Project structure
- `index.html` — semantic application shell
- `styles.css` — responsive design system and layout
- `app.js` — chat state, history, streaming UI, and file attachments
- `api/chat.js` — server-side Groq chat proxy, document extraction, and image vision
- `vercel.json` — Vercel function configuration

## File attachments
Flashbot accepts up to 3 files per message, with a combined upload limit of 2.5 MB:
- PDF (text-based PDFs; scanned PDFs are not OCR-processed)
- DOCX
- TXT, MD, CSV, JSON, LOG
- JPG, PNG, WEBP

PDF and DOCX text is extracted on the server. Images are sent to Groq's Qwen 3.8 27B vision model. Image attachments automatically select the vision model for that request. Attachments are processed in the request and are not stored as uploaded files by Flashbot.

## Setup
1. Import this repository into Vercel.
2. Add `GROQ_API_KEY` in Project Settings → Environment Variables.
3. Redeploy the project after changing dependencies or environment variables.

The API key is read only on the server. Never add it to frontend files or commit it to GitHub.

## API abuse protection

The chat endpoint applies best-effort per-IP limits before calling Groq:
- 12 requests per minute per IP.
- 120 requests per rolling 24-hour window per IP.
- At most 2 concurrent requests per IP.
- 50,000 combined message characters per request.
- Existing attachment limits remain 3 files and 2.5 MB total; completion output is capped at 4,096 tokens.

When a limit is reached, the endpoint returns HTTP 429 and a `Retry-After` header. IP addresses are hashed before being used as in-memory limiter keys.

**Deployment limitation:** Vercel serverless instances do not share in-memory state. These limits are therefore best-effort per warm instance and can reset on cold starts or be split across instances. They are not a durable global daily quota and are not sufficient as the only protection for a public launch. Before opening Flashbot to a large public audience, connect a shared Redis/Upstash rate-limit store and enforce the same limits atomically across instances. IP-based quotas can also affect multiple people sharing one public IP.

## Models
The model selector offers Groq chat model IDs configured in `api/chat.js`. The default is `openai/gpt-oss-20b`.

## Local preview
Serve the repository root with any static HTTP server. The chat endpoint requires a Vercel-compatible serverless runtime and a configured `GROQ_API_KEY`.

## AI modes
- Auto — standard chat behavior.
- Web Search — Groq Browser Search; requires GPT-OSS 20B or GPT-OSS 120B.
- Thinking — medium reasoning effort on supported configured models.
- Thinking Ultra — highest configured reasoning effort supported by the selected model (high; Qwen's high setting selects its native xhigh mode).
- Study — tutor-style instructions; available across the configured chat models.
- Research — multi-source web research with Browser Search; requires GPT-OSS 20B or GPT-OSS 120B.
- Coding — software-engineering focused instructions; available across the configured chat models.

The API validates Web Search and Research model compatibility server-side. These modes are rejected with a model-switch message when an incompatible model is selected. Image attachments use Qwen 3.8 27B Vision and therefore cannot be combined with Web Search or Research in the same request. Study and Coding are instruction modes; they do not add a separate code-execution runtime.
