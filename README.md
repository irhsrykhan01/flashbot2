# Flashbot

A lightweight AI chat workspace built with vanilla HTML, CSS, and JavaScript, deployed on Vercel and powered by Groq.

## Project structure
- `index.html` — semantic application shell
- `styles.css` — responsive design system and layout
- `app.js` — chat state, history, streaming UI, and interactions
- `api/chat.js` — server-side Groq chat proxy
- `vercel.json` — Vercel function configuration

## Setup
1. Import this repository into Vercel.
2. Add `GROQ_API_KEY` in Project Settings → Environment Variables.
3. Redeploy the project.

The API key is read only on the server. Never add it to frontend files or commit it to GitHub.

## Models
The model selector offers Groq chat model IDs configured in `api/chat.js`. The default is `openai/gpt-oss-20b`.

## Local preview
Serve the repository root with any static HTTP server. The chat endpoint requires a Vercel-compatible serverless runtime and a configured `GROQ_API_KEY`.
