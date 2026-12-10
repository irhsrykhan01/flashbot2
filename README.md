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
