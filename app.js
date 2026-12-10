const KEY = "flashbot_workspace_v4";
const DEFAULT_MODEL = "openai/gpt-oss-20b";
const MODELS = ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"];
const MODES = ["auto", "web_search", "thinking", "ultra", "study", "research", "coding"];
const state = {
  chats: [],
  activeChatId: null,
  model: DEFAULT_MODEL,
  mode: "auto",
  controller: null,
  streaming: false,
  toastTimer: null,
  pendingFiles: []
};
const $ = id => document.getElementById(id);
const ui = {
  sidebar: $("sidebar"),
  scrim: $("sidebar-scrim"),
  history: $("history-list"),
  count: $("chat-count"),
  search: $("history-search"),
  welcome: $("welcome-view"),
  messages: $("message-list"),
  input: $("message-input"),
  form: $("composer-form"),
  send: $("send-button"),
  stop: $("stop-button"),
  model: $("model-select"),
  composerModel: $("composer-model-select"),
  mode: $("mode-select"),
  title: $("topbar-title"),
  toast: $("toast"),
  attach: $("attach-button"),
  fileInput: $("file-input"),
  attachments: $("attachment-list")
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && Array.isArray(saved.chats)) {
      state.chats = saved.chats
        .filter(chat => chat && typeof chat.id === "string" && Array.isArray(chat.messages))
        .slice(0, 60)
        .map(chat => ({
          ...chat,
          title: typeof chat.title === "string" ? chat.title : "New conversation",
          messages: chat.messages
            .filter(message => message && ["user", "assistant"].includes(message.role) && typeof message.content === "string")
            .slice(-100)
            .map(message => ({ ...message, attachments: Array.isArray(message.attachments) ? message.attachments.map(file => ({ name: file.name, type: file.type, size: file.size })) : [] }))
        }));
      state.activeChatId = saved.activeChatId || null;
      state.model = MODELS.includes(saved.model) ? saved.model : DEFAULT_MODEL;
      state.mode = MODES.includes(saved.mode) ? saved.mode : "auto";
    }
  } catch {
    state.chats = [];
    state.activeChatId = null;
  }
  if (!getChat()) state.activeChatId = state.chats[0]?.id || null;
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      chats: state.chats.slice(0, 60).map(chat => ({
        ...chat,
        messages: chat.messages.map(message => ({
          ...message,
          attachments: Array.isArray(message.attachments) ? message.attachments.map(file => ({ name: file.name, type: file.type, size: file.size })) : []
        }))
      })),
      activeChatId: state.activeChatId,
      model: state.model,
      mode: state.mode
    }));
  } catch {
    toast("Penyimpanan perangkat penuh. Hapus beberapa percakapan lama.", true);
  }
}
function makeId() {
  return "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function getChat() {
  return state.chats.find(chat => chat.id === state.activeChatId) || null;
}
function newChat() {
  if (state.streaming) stop();
  state.activeChatId = null;
  persist();
  render();
  closeSidebar();
  ui.input.focus();
}
function selectChat(chatId) {
  if (state.streaming) stop();
  state.activeChatId = chatId;
  persist();
  render();
  closeSidebar();
}
function deleteChat(chatId) {
  if (state.streaming && state.activeChatId === chatId) stop();
  state.chats = state.chats.filter(chat => chat.id !== chatId);
  if (state.activeChatId === chatId) state.activeChatId = state.chats[0]?.id || null;
  persist();
  render();
  toast("Percakapan dihapus");
}
function clearHistory() {
  if (!state.chats.length) return;
  if (!confirm("Hapus semua percakapan dari perangkat ini?")) return;
  if (state.streaming) stop();
  state.chats = [];
  state.activeChatId = null;
  persist();
  render();
  toast("Semua percakapan dihapus");
}
function render() {
  renderHistory();
  renderMessages();
  const chat = getChat();
  if (ui.title) ui.title.textContent = chat ? chat.title : "Flashbot";
  ui.count.textContent = state.chats.length;
  ui.model.value = state.model;
  ui.composerModel.value = state.model;
  ui.mode.value = state.mode;
}
function renderHistory() {
  const query = ui.search.value.trim().toLowerCase();
  const list = state.chats.filter(chat =>
    !query ||
    chat.title.toLowerCase().includes(query) ||
    chat.messages.some(message => message.content.toLowerCase().includes(query))
  );
  ui.history.replaceChildren();
  if (!list.length) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = query ? "No conversations match your search." : "Your conversations will appear here.";
    ui.history.append(empty);
    return;
  }
  list.forEach(chat => {
    const item = document.createElement("div");
    item.className = "history-item" + (chat.id === state.activeChatId ? " active" : "");
    const open = document.createElement("button");
    open.type = "button";
    open.className = "history-open";
    open.setAttribute("aria-label", "Buka " + chat.title);
    open.addEventListener("click", () => selectChat(chat.id));
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.8-3A7.5 7.5 0 1 1 20 11.5Z");
    icon.append(path);
    const title = document.createElement("span");
    title.className = "history-title";
    title.textContent = chat.title || "New conversation";
    open.append(icon, title);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "history-delete";
    remove.setAttribute("aria-label", "Hapus percakapan " + chat.title);
    remove.title = "Hapus percakapan";
    remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>';
    remove.addEventListener("click", () => deleteChat(chat.id));
    item.append(open, remove);
    ui.history.append(item);
  });
}
function renderMessages() {
  const chat = getChat();
  const hasMessages = !!(chat && chat.messages.length);
  ui.welcome.hidden = hasMessages;
  ui.messages.classList.toggle("visible", hasMessages);
  ui.messages.replaceChildren();
  if (!hasMessages) return;
  chat.messages.forEach((message, index) => ui.messages.append(createRow(message, index)));
  scrollBottom(false);
}
function createRow(message, index) {
  const row = document.createElement("article");
  row.className = "message-row " + (message.role === "user" ? "user" : "assistant");
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = message.role === "user" ? "You" : "F";
  const body = document.createElement("div");
  body.className = "message-body";
  const author = document.createElement("div");
  author.className = "message-author";
  const name = document.createElement("span");
  name.textContent = message.role === "user" ? "You" : "Flashbot";
  const time = document.createElement("time");
  time.textContent = message.createdAt
    ? new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "";
  author.append(name, time);
  const content = document.createElement("div");
  content.className = "message-content";
  content.innerHTML = markdown(message.content || "");
  body.append(author, content);
  if (message.role === "user" && Array.isArray(message.attachments) && message.attachments.length) {
    const files = document.createElement("div");
    files.className = "message-attachments";
    message.attachments.forEach(file => {
      const chip = document.createElement("span");
      chip.className = "message-file";
      chip.textContent = "▧ " + file.name;
      files.append(chip);
    });
    body.append(files);
  }
  if (message.role === "assistant" && !message.pending) {
    enhanceCodeBlocks(content);
    body.append(actions(message.content, index));
  }
  row.append(avatar, body);
  return row;
}
function actions(content, index) {
  const wrap = document.createElement("div");
  wrap.className = "message-actions";
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "message-action";
  copy.textContent = "Copy";
  copy.addEventListener("click", () => copyText(content, copy));
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "message-action";
  retry.textContent = "↻ Regenerate";
  retry.addEventListener("click", () => regenerate(index));
  wrap.append(copy, retry);
  return wrap;
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function markdown(input) {
  let source = String(input || "").replace(/\r\n?/g, "\n");
  const fence = String.fromCharCode(96).repeat(3);
  const blocks = [];
  const fencePattern = new RegExp(fence + "([\\w+-]*)\\n?([\\s\\S]*?)" + fence, "g");
  source = source.replace(fencePattern, (_all, language, code) => {
    const token = "%%FLASHBOT_CODE_" + blocks.length + "%%";
    blocks.push(
      '<div class="code-block"><div class="code-head"><span>' +
      escapeHTML(language || "code") +
      '</span></div><pre><code>' +
      escapeHTML(code.replace(/\n$/, "")) +
      "</code></pre></div>"
    );
    return "\n" + token + "\n";
  });
  source = escapeHTML(source)
    .replace(/\x60([^\x60\n]+)\x60/g, "<code>$1</code>")
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/^&gt; (.+)$/gm, "<blockquote>$1</blockquote>")
    .replace(/^---+$/gm, "<hr>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  const output = [];
  let paragraph = [];
  let list = "";
  const flushParagraph = () => {
    if (paragraph.length) {
      output.push("<p>" + paragraph.join("<br>") + "</p>");
      paragraph = [];
    }
  };
  const closeList = () => {
    if (list) {
      output.push("</" + list + ">");
      list = "";
    }
  };
  source.split("\n").forEach(line => {
    const token = line.trim().match(/^%%FLASHBOT_CODE_(\d+)%%$/);
    if (token) {
      flushParagraph();
      closeList();
      output.push(blocks[Number(token[1])] || "");
      return;
    }
    const unordered = line.match(/^\s*[-*•]\s+(.+)/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)/);
    if (unordered || ordered) {
      flushParagraph();
      const type = unordered ? "ul" : "ol";
      if (type !== list) {
        closeList();
        list = type;
        output.push("<" + list + ">");
      }
      output.push("<li>" + (unordered || ordered)[1] + "</li>");
      return;
    }
    closeList();
    if (!line.trim()) {
      flushParagraph();
      return;
    }
    if (/^<(h[1-3]|blockquote|hr)/.test(line)) {
      flushParagraph();
      output.push(line);
      return;
    }
    paragraph.push(line);
  });
  flushParagraph();
  closeList();
  return output.join("");
}
function enhanceCodeBlocks(container) {
  container.querySelectorAll(".code-block").forEach(block => {
    if (block.querySelector(".code-copy")) return;
    const code = block.querySelector("pre code");
    const head = block.querySelector(".code-head");
    if (!code || !head) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy";
    button.textContent = "Copy code";
    button.addEventListener("click", () => copyText(code.textContent, button));
    head.append(button);
  });
}
async function copyText(value, button) {
  const original = button?.textContent;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(String(value || ""));
    } else {
      const helper = document.createElement("textarea");
      helper.value = String(value || "");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.append(helper);
      helper.select();
      const copied = document.execCommand("copy");
      helper.remove();
      if (!copied) throw new Error("copy failed");
    }
    if (button) {
      button.textContent = "Copied";
      setTimeout(() => { button.textContent = original; }, 1200);
    }
    toast("Disalin ke clipboard");
  } catch {
    toast("Clipboard tidak tersedia di browser ini", true);
  }
}
function scrollBottom(smooth) {
  ui.messages.scrollTo({ top: ui.messages.scrollHeight, behavior: smooth ? "smooth" : "auto" });
}
function toast(message, error = false) {
  clearTimeout(state.toastTimer);
  ui.toast.textContent = message;
  ui.toast.className = "toast show" + (error ? " error" : "");
  state.toastTimer = setTimeout(() => { ui.toast.className = "toast"; }, 2600);
}
function setStreaming(active) {
  state.streaming = active;
  ui.send.hidden = active;
  ui.stop.hidden = !active;
  ui.input.disabled = false;
  resize();
}
function stop() {
  state.controller?.abort();
}
function resize() {
  ui.input.style.height = "auto";
  ui.input.style.height = Math.min(ui.input.scrollHeight, 180) + "px";
  ui.send.disabled = !ui.input.value.trim() && !state.pendingFiles.length;
}
function processSSEEvent(event, onDelta) {
  const data = event.split(/\r?\n/)
    .filter(line => line.startsWith("data:"))
    .map(line => line.slice(5).trim())
    .join("\n");
  if (!data) return false;
  if (data === "[DONE]") return true;
  let payload;
  try {
    payload = JSON.parse(data);
  } catch {
    return false;
  }
  if (payload.error) throw new Error(payload.error.message || payload.error);
  const delta = payload.choices?.[0]?.delta?.content;
  if (typeof delta === "string" && delta) onDelta(delta);
  return false;
}
async function sendMessage(prefill) {
  if (state.streaming) return;
  const prompt = (typeof prefill === "string" ? prefill : ui.input.value).trim();
  if (!prompt && !state.pendingFiles.length) return;
  if (["web_search", "research"].includes(state.mode) &&
      !["openai/gpt-oss-20b", "openai/gpt-oss-120b"].includes(state.model)) {
    toast((state.mode === "research" ? "Research Mode" : "Web Search") +
      " membutuhkan GPT-OSS 20B atau GPT-OSS 120B. Ganti model terlebih dahulu.", true);
    return;
  }
  if (["web_search", "research"].includes(state.mode) &&
      state.pendingFiles.some(file => file.type.startsWith("image/") || /\\.(jpe?g|png|webp)$/i.test(file.name))) {
    toast("Lampiran gambar belum kompatibel dengan Web Search/Research. Ganti mode terlebih dahulu.", true);
    return;
  }
  const attachedFiles = state.pendingFiles.slice();
  const attachmentMeta = attachedFiles.map(file => ({ name: file.name, type: file.type, size: file.size }));
  const messageText = prompt || "Tolong analisis file yang aku lampirkan.";
  if (!getChat()) {
    const chat = {
      id: makeId(),
      title: "New conversation",
      createdAt: Date.now(),
      messages: []
    };
    state.chats.unshift(chat);
    state.activeChatId = chat.id;
  }
  const chat = getChat();
  chat.messages.push({ role: "user", content: messageText, attachments: attachmentMeta, createdAt: Date.now() });
  if (chat.messages.length === 1) {
    chat.title = Array.from(messageText.replace(/\s+/g, " ")).slice(0, 44).join("") || "New conversation";
  }
  state.pendingFiles = [];
  renderAttachments();
  ui.input.value = "";
  resize();
  persist();
  render();
  const pending = { role: "assistant", content: "", createdAt: Date.now(), pending: true };
  chat.messages.push(pending);
  const row = createRow(pending, chat.messages.length - 1);
  const body = row.querySelector(".message-body");
  const content = row.querySelector(".message-content");
  content.innerHTML = '<span class="typing-dots"><i></i><i></i><i></i></span>';
  ui.messages.append(row);
  scrollBottom(true);
  const controller = new AbortController();
  state.controller = controller;
  setStreaming(true);
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "text/event-stream" },
      body: JSON.stringify({
        model: state.model,
        mode: state.mode,
        messages: chat.messages
          .filter(message => !message.pending && message.content)
          .slice(-32)
          .map(message => ({ role: message.role, content: message.content })),
        files: attachedFiles.map(file => ({
          name: file.name,
          type: file.type,
          data: file.data
        }))
      }),
      signal: controller.signal
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || "Request failed (" + response.status + ")");
    }
    if (!response.body) throw new Error("Streaming is not supported by this connection.");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let done = false;
    const appendDelta = delta => {
      pending.content += delta;
      content.innerHTML = markdown(pending.content);
      enhanceCodeBlocks(content);
      scrollBottom(true);
    };
    while (!done) {
      const part = await reader.read();
      if (part.done) {
        buffer += decoder.decode();
        break;
      }
      buffer += decoder.decode(part.value, { stream: true });
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() || "";
      for (const event of events) {
        if (processSSEEvent(event, appendDelta)) {
          done = true;
          break;
        }
      }
    }
    if (!done && buffer.trim()) processSSEEvent(buffer, appendDelta);
    if (!pending.content.trim()) throw new Error("Model returned an empty response. Please try again.");
    delete pending.pending;
    pending.createdAt = Date.now();
    content.innerHTML = markdown(pending.content);
    enhanceCodeBlocks(content);
    body.append(actions(pending.content, chat.messages.indexOf(pending)));
    persist();
    renderHistory();
  } catch (error) {
    if (error.name === "AbortError") {
      if (pending.content.trim()) {
        delete pending.pending;
        content.innerHTML = markdown(pending.content);
        enhanceCodeBlocks(content);
        body.append(actions(pending.content, chat.messages.indexOf(pending)));
      } else {
        const index = chat.messages.indexOf(pending);
        if (index !== -1) chat.messages.splice(index, 1);
        if (state.activeChatId === chat.id) renderMessages();
      }
      toast("Generation dihentikan");
    } else if (pending.content.trim()) {
      delete pending.pending;
      content.innerHTML = markdown(pending.content);
      enhanceCodeBlocks(content);
      const warning = document.createElement("p");
      warning.className = "message-error";
      warning.textContent = "Koneksi terputus. Jawaban di atas mungkin belum lengkap.";
      content.append(warning);
      body.append(actions(pending.content, chat.messages.indexOf(pending)));
      toast(error.message || "Terjadi kesalahan", true);
    } else {
      const index = chat.messages.indexOf(pending);
      if (index !== -1) chat.messages.splice(index, 1);
      if (state.activeChatId === chat.id) renderMessages();
      toast(error.message || "Terjadi kesalahan", true);
    }
    persist();
    renderHistory();
  } finally {
    state.controller = null;
    setStreaming(false);
    persist();
  }
}

const MAX_ATTACHMENTS = 3;
const MAX_TOTAL_FILE_SIZE = 2.5 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = new Set(["pdf","docx","txt","md","csv","json","log","jpg","jpeg","png","webp"]);
function formatBytes(bytes) {
  return bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + " KB" : (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
function renderAttachments() {
  if (!ui.attachments) return;
  ui.attachments.replaceChildren();
  state.pendingFiles.forEach((file, index) => {
    const chip = document.createElement("div");
    chip.className = "attachment-chip";
    const label = document.createElement("span");
    label.textContent = file.name + " · " + formatBytes(file.size);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Hapus " + file.name);
    remove.addEventListener("click", () => {
      state.pendingFiles.splice(index, 1);
      renderAttachments();
    });
    chip.append(label, remove);
    ui.attachments.append(chip);
  });
  ui.attachments.hidden = state.pendingFiles.length === 0;
}
function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve({
        name: file.name,
        type: file.type || "",
        size: file.size,
        data: result.slice(result.indexOf(",") + 1)
      });
    };
    reader.onerror = () => reject(new Error("Gagal membaca " + file.name));
    reader.readAsDataURL(file);
  });
}
async function addFiles(fileList) {
  const selected = Array.from(fileList || []);
  if (!selected.length) return;
  const includesImage = selected.some(file => file.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(file.name));
  if (includesImage && ["web_search", "research"].includes(state.mode)) {
    toast("Mode Web Search/Research belum mendukung lampiran gambar. Ganti mode terlebih dahulu.", true);
    return;
  }
  if (state.pendingFiles.length + selected.length > MAX_ATTACHMENTS) {
    toast("Maksimal 3 file per pesan.", true);
    return;
  }
  const existingSize = state.pendingFiles.reduce((sum, file) => sum + file.size, 0);
  const selectedSize = selected.reduce((sum, file) => sum + file.size, 0);
  if (existingSize + selectedSize > MAX_TOTAL_FILE_SIZE) {
    toast("Total ukuran file maksimal 2,5 MB.", true);
    return;
  }
  for (const file of selected) {
    const ext = file.name.split(".").pop().toLowerCase();
    if (!ACCEPTED_EXTENSIONS.has(ext)) {
      toast("Format " + ext + " belum didukung.", true);
      continue;
    }
    if (state.pendingFiles.some(item => item.name === file.name && item.size === file.size)) {
      toast("File tersebut sudah ditambahkan.");
      continue;
    }
    try {
      state.pendingFiles.push(await readFile(file));
    } catch (error) {
      toast(error.message, true);
    }
  }
  renderAttachments();
  if (state.pendingFiles.some(file => file.type.startsWith("image/"))) {
    changeModel("qwen/qwen3.8-27b");
    toast("Model Qwen Vision dipilih untuk membaca gambar.");
  }
  resize();
}

function regenerate(index) {
  if (state.streaming) return;
  const chat = getChat();
  if (!chat || chat.messages[index]?.role !== "assistant") return;
  const previous = chat.messages[index - 1];
  if (!previous || previous.role !== "user") return;
  const prompt = previous.content;
  const draft = ui.input.value;
  chat.messages.splice(index - 1);
  persist();
  renderMessages();
  sendMessage(prompt);
  ui.input.value = draft;
  resize();
}
function openSidebar() {
  ui.sidebar.classList.add("open");
  ui.scrim.classList.add("open");
  $("mobile-menu").setAttribute("aria-expanded", "true");
}
function closeSidebar() {
  ui.sidebar.classList.remove("open");
  ui.scrim.classList.remove("open");
  $("mobile-menu").setAttribute("aria-expanded", "false");
}

ui.attach.addEventListener("click", () => ui.fileInput.click());
ui.fileInput.addEventListener("change", async () => {
  await addFiles(ui.fileInput.files);
  ui.fileInput.value = "";
});
ui.form.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage();
});
ui.input.addEventListener("input", resize);
ui.input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!ui.send.disabled) sendMessage();
  }
});
ui.stop.addEventListener("click", stop);
$("new-chat").addEventListener("click", newChat);
$("mobile-menu").addEventListener("click", openSidebar);
$("sidebar-close").addEventListener("click", closeSidebar);
ui.scrim.addEventListener("click", closeSidebar);
$("clear-history").addEventListener("click", clearHistory);
ui.search.addEventListener("input", renderHistory);
function changeModel(value) {
  if (!MODELS.includes(value)) return;
  state.model = value;
  ui.model.value = value;
  ui.composerModel.value = value;
  persist();
  toast("Model updated");
}
function changeMode(value) {
  if (!MODES.includes(value)) return;
  state.mode = value;
  ui.mode.value = value;
  persist();
  const labels = {
    auto: "Auto mode aktif",
    web_search: "Web Search aktif · gunakan GPT-OSS 20B/120B",
    thinking: "Thinking aktif",
    ultra: "Thinking Ultra aktif · level tertinggi model",
    study: "Study Mode aktif",
    research: "Research aktif · gunakan GPT-OSS 20B/120B",
    coding: "Coding Mode aktif"
  };
  toast(labels[value] || "Mode updated");
}
ui.model.addEventListener("change", () => changeModel(ui.model.value));
ui.composerModel.addEventListener("change", () => changeModel(ui.composerModel.value));
ui.mode.addEventListener("change", () => changeMode(ui.mode.value));
$("suggestion-grid").addEventListener("click", event => {
  const card = event.target.closest("[data-prompt]");
  if (!card) return;
  ui.input.value = card.dataset.prompt;
  resize();
  ui.input.focus();
});
document.addEventListener("keydown", event => {
  const target = event.target;
  const typing = target && (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    newChat();
  } else if (event.key === "/" && !typing) {
    event.preventDefault();
    ui.search.focus();
  } else if (event.key === "Escape") {
    closeSidebar();
  }
});
loadState();
render();
resize();
