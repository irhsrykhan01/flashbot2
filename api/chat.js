const ALLOWED_MODELS = new Set([
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b"
]);
const DEFAULT_MODEL = "openai/gpt-oss-20b";
const MAX_MESSAGES = 32;
const MAX_MESSAGE_LENGTH = 12000;

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GROQ_API_KEY is missing. Add it to Vercel Project Settings → Environment Variables." });
  }
  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const incoming = Array.isArray(body.messages) ? body.messages : [];
    if (!incoming.length || incoming.length > MAX_MESSAGES) {
      return res.status(400).json({ error: "Send between 1 and " + MAX_MESSAGES + " messages." });
    }
    const messages = [];
    for (const item of incoming) {
      if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
        return res.status(400).json({ error: "Invalid message format." });
      }
      const content = item.content.trim();
      if (!content || content.length > MAX_MESSAGE_LENGTH) {
        return res.status(400).json({ error: "A message is empty or exceeds the allowed length." });
      }
      messages.push({ role: item.role, content });
    }
    const model = ALLOWED_MODELS.has(body.model) ? body.model : DEFAULT_MODEL;
    const controller = new AbortController();
    res.on("close", () => { if (!res.writableEnded) controller.abort(); });

    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: "You are Flashbot, a thoughtful and capable AI assistant. Reply in the language used by the user. Be clear, accurate, and natural. Do not claim to have performed actions you have not performed." }, ...messages],
        max_completion_tokens: 4096,
        temperature: 0.7,
        stream: true
      }),
      signal: controller.signal
    });
    if (!upstream.ok) {
      const data = await upstream.json().catch(() => ({}));
      const message = data?.error?.message || "The AI provider returned an error (" + upstream.status + ").";
      return res.status(upstream.status).json({ error: message });
    }
    if (!upstream.body) return res.status(502).json({ error: "The AI provider did not return a response stream." });
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no"
    });
    const reader = upstream.body.getReader();
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        if (!res.write(Buffer.from(part.value))) await new Promise(resolve => res.once("drain", resolve));
      }
      res.end();
    } catch (error) {
      if (!res.destroyed) res.end();
    } finally {
      reader.releaseLock();
    }
  } catch (error) {
    if (res.headersSent) { if (!res.writableEnded) res.end(); return; }
    return res.status(500).json({ error: error?.message || "Unexpected server error." });
  }
};