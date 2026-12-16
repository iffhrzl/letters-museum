const $ = s => document.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

/* ---------- Choices ---------- */
const PAPERS = [
  { id: "cream", name: "Cream", base: "#fffaf1" },
  { id: "white", name: "White", base: "#ffffff" },
  { id: "blush", name: "Blush", base: "#fbe6e8" },
  { id: "aged", name: "Aged", base: "#f4e6c6", edge: "#dcc38e" },
  { id: "lined", name: "Lined", base: "#fffaf1", rule: "#e3b5bb" }
];
const FONTS = [
  { id: "typer", name: "Typewriter", fam: "Typer", css: 'Typer, "Courier New", monospace', scale: 1 },
  { id: "syne", name: "Syne Mono", fam: "Syne", css: 'Syne, "Courier New", monospace', scale: 1 },
  { id: "space", name: "Space Mono", fam: "Space", css: 'Space, "Courier New", monospace', scale: 0.95 },
  { id: "hand", name: "Handwriting", fam: "Hand", css: "Hand, cursive", scale: 1.5 },
  { id: "script", name: "Calligraphy", fam: "Script", css: "Script, cursive", scale: 1.65 },
  { id: "sans", name: "Clean sans", fam: "Sans", css: "Sans, system-ui, sans-serif", scale: 0.95 }
];
const ORIENTS = [
  { id: "portrait", name: "Portrait" },
  { id: "landscape", name: "Landscape" }
];
const INKS = [
  { id: "ink", name: "Ink", c: "#2d2a36" },
  { id: "rose", name: "Rose", c: "#8e3f4f" },
  { id: "blue", name: "Blue", c: "#2b4a8c" },
  { id: "sepia", name: "Sepia", c: "#6b4a2f" },
  { id: "green", name: "Green", c: "#2f5d4a" }
];
const SPACES = [
  { n: 0, name: "None" },
  { n: 1, name: "1 line" },
  { n: 2, name: "2 lines" }
];
// The address of the letters wall (a Google Apps Script web app that reads and writes the sheet).
const API = "https://script.google.com/macros/s/AKfycbzRxExfjxZmJ0DUNK0lLjXIyitRVxGuprOXEp4lhXzYIGLFDIjnH__hF6Rwuc3bBbw-/exec";
const COOLDOWN_MS = 30000;

const PROMPTS = [
  "Dear you,",
  "I never told you that",
  "Thank you for",
  "If I could write you one more line,",
  "To the person I was last year,"
];

/* ---------- Sound (made in the browser, no audio files) ---------- */
let audio = null, soundOn = true;
function ctx() {
  if (!audio) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; audio = new A(); }
  if (audio.state === "suspended") audio.resume();
  return audio;
}
function clack(heavy) {
  const c = ctx(); if (!c || !soundOn) return;
  const t = c.currentTime, n = Math.floor(c.sampleRate * 0.05);
  const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 0.9;
  f.frequency.value = heavy ? 900 : 1700 + Math.random() * 700;
  const g = c.createGain(); g.gain.value = heavy ? 0.9 : 0.6;
  src.connect(f).connect(g).connect(c.destination); src.start(t);
  const o = c.createOscillator(), og = c.createGain();
  o.frequency.setValueAtTime(heavy ? 110 : 160, t);
  o.frequency.exponentialRampToValueAtTime(60, t + 0.06);
  og.gain.setValueAtTime(0.35, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  o.connect(og).connect(c.destination); o.start(t); o.stop(t + 0.08);
}
function ratchet() { for (let i = 0; i < 6; i++) setTimeout(() => clack(true), i * 38); }
function bell() {
  const c = ctx(); if (!c || !soundOn) return;
  const t = c.currentTime;
  [2637, 3951].forEach((hz, i) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.value = hz;
    g.gain.setValueAtTime(i ? 0.08 : 0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.4);
  });
}

/* ---------- The Writing Room ---------- */
const MAX = 1000;
const paper = $(".paper"), wrap = $("#paper-wrap"), sheet = $(".sheet"), status = $("#status"), ta = $("#input");
let text = "", active = false, lastHeight = 0, lastPointer = 0;
let paperI = 0, fontI = 0, inkI = 0, gap = 0, orient = "portrait";
const lineHeight = () => parseFloat(getComputedStyle(paper).getPropertyValue("--lh")) || 30;
const visibleLines = () => Math.max(3, Math.floor((paper.clientHeight - 32) / lineHeight()));

function render() {
  sheet.replaceChildren();
  if (!text) sheet.append(el("div", "para ghost", "Start typing…"));
  else {
    const paras = text.split("\n");
    paras.forEach((p, i) => {
      const d = el("div", "para", p);
      if (i === paras.length - 1) d.append(el("span", "caret"));
      sheet.append(d);
    });
  }
  const h = sheet.offsetHeight, lh = lineHeight();
  sheet.style.setProperty("--off", Math.max(0, Math.ceil((h - visibleLines() * lh) / lh - 0.01)));
  $("#begin").disabled = text.length > 0;
  return h;
}

function applyStyle() {
  const p = PAPERS[paperI], f = FONTS[fontI], k = INKS[inkI];
  wrap.classList.toggle("landscape", orient === "landscape");
  wrap.style.background = p.edge ? `radial-gradient(ellipse at 50% 50%, ${p.base} 50%, ${p.edge} 100%)` : p.base;
  paper.style.setProperty("--rule", p.rule || "transparent");
  paper.classList.toggle("lined", !!p.rule);
  paper.style.fontFamily = f.css;
  paper.style.setProperty("--fs", f.scale);
  paper.style.color = k.c;
  sheet.style.setProperty("--gap", gap);
  document.fonts.load(`20px ${f.fam}`).then(() => { lastHeight = render(); });
  lastHeight = render();
}
new ResizeObserver(() => { lastHeight = render(); }).observe(wrap);

// The text lives in a hidden box on top of the page, so phone keyboards, paste and
// physical keys all work. The page below it draws the text and plays the typewriter sounds.
function setText(v) {
  const old = text;
  if (v.length > MAX) { v = v.slice(0, MAX); bell(); status.textContent = "The page is full. Tear it off to keep it."; }
  else status.textContent = "";
  const grew = v.length > old.length, enter = grew && v.endsWith("\n");
  text = v; ta.value = v; ta.setSelectionRange(v.length, v.length);
  if (v === old) return;
  if (!grew) clack(false); else if (enter) ratchet(); else clack(v.endsWith(" "));
  const h = render();
  // The bell rings when typing makes the line wrap, like reaching the margin.
  if (grew && !enter && h > lastHeight) setTimeout(bell, 60);
  lastHeight = h;
}
ta.addEventListener("input", e => {
  if (e.isComposing) { text = ta.value; lastHeight = render(); return; }
  setText(ta.value);
});
ta.addEventListener("compositionend", () => setText(ta.value));
const toEnd = () => requestAnimationFrame(() => ta.setSelectionRange(text.length, text.length));
ta.addEventListener("focus", toEnd);
ta.addEventListener("pointerup", toEnd);
ta.addEventListener("keydown", e => {
  if (/^(Arrow|Home|End|Page)/.test(e.key)) e.preventDefault();
});

new IntersectionObserver(([e]) => { active = e.isIntersecting; }, { threshold: 0.3 }).observe($("#write"));
document.addEventListener("pointerdown", () => { lastPointer = performance.now(); }, true);

// Typing anywhere in the Writing Room starts the letter, without clicking the page first.
document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]") || !active) return;
  if (e.target === ta || e.target.closest("#write button, #write a, #write select, input, textarea")) return;
  if (e.key !== "Backspace" && e.key !== "Enter" && e.key.length !== 1) return;
  e.preventDefault();
  if (document.activeElement !== document.body) document.activeElement.blur();
  ta.focus({ preventScroll: true });
  setText(e.key === "Backspace" ? text.slice(0, -1) : text + (e.key === "Enter" ? "\n" : e.key));
});

/* ---------- Controls ---------- */
// After picking with a mouse or finger, give the keyboard back to the typewriter.
const releaseFocus = el => { if (performance.now() - lastPointer < 1500) el.blur(); };

const paperSel = $("#paper-type"), fontSel = $("#font-type");
PAPERS.forEach((p, i) => paperSel.append(new Option(p.name, i)));
FONTS.forEach((f, i) => fontSel.append(new Option(f.name, i)));
paperSel.onchange = () => { paperI = +paperSel.value; applyStyle(); releaseFocus(paperSel); };
fontSel.onchange = () => { fontI = +fontSel.value; applyStyle(); releaseFocus(fontSel); };

function pick(group, i) {
  [...group.children].forEach((b, j) => b.setAttribute("aria-pressed", i === j));
}
INKS.forEach((k, i) => {
  const b = el("button", "swatch");
  b.type = "button"; b.style.background = k.c; b.setAttribute("aria-label", k.name);
  b.title = k.name;
  b.onclick = () => { inkI = i; pick($("#inks"), i); applyStyle(); releaseFocus(b); };
  $("#inks").append(b);
});
SPACES.forEach((s, i) => {
  const b = el("button", "segbtn", s.name);
  b.type = "button";
  b.onclick = () => { gap = s.n; pick($("#spaces"), i); applyStyle(); releaseFocus(b); };
  $("#spaces").append(b);
});
ORIENTS.forEach((o, i) => {
  const b = el("button", "segbtn", o.name);
  b.type = "button";
  b.onclick = () => { orient = o.id; pick($("#orient"), i); applyStyle(); releaseFocus(b); };
  $("#orient").append(b);
});
pick($("#inks"), 0); pick($("#spaces"), 0); pick($("#orient"), 0);

let beginIndex = 0;
$("#begin").onclick = e => {
  let t = PROMPTS[beginIndex++ % PROMPTS.length];
  if (/\w$/.test(t)) t += " ";
  setText(t); releaseFocus(e.target);
};

$("#sound").onclick = e => {
  soundOn = !soundOn;
  e.target.textContent = "Sound: " + (soundOn ? "on" : "off");
  e.target.setAttribute("aria-pressed", soundOn);
  releaseFocus(e.target);
};

let sure = null;
$("#clear").onclick = e => {
  if (text && !sure) {
    e.target.textContent = "Tap again to clear";
    sure = setTimeout(() => { sure = null; e.target.textContent = "Clear"; }, 3000);
    return;
  }
  clearTimeout(sure); sure = null; e.target.textContent = "Clear";
  setText(""); releaseFocus(e.target);
};

/* ---------- Tear off: draw the page onto a canvas and download it ---------- */
$("#tear").onclick = async e => {
  releaseFocus(e.target);
  if (!text.trim()) { status.textContent = "Write a few words first."; return; }
  const P = PAPERS[paperI], F = FONTS[fontI], K = INKS[inkI];
  const land = orient === "landscape";
  const W = land ? 1200 : 900, M = 90, textW = W - 2 * M;
  const scale = textW / (sheet.clientWidth || 376);
  const fontPx = parseFloat(getComputedStyle(paper).fontSize) * scale;
  const LH = lineHeight() * scale;
  await Promise.all([document.fonts.load(`${fontPx}px ${F.fam}`), document.fonts.load("84px Script"), document.fonts.load("26px Sans")]);

  const c = el("canvas"); c.width = W; c.height = 10;
  let g = c.getContext("2d");
  g.font = `${fontPx}px ${F.css}`;
  // Break the text into lines that fit the page, adding the chosen space between paragraphs.
  const lines = [];
  text.split("\n").forEach((para, pi, all) => {
    let line = "";
    for (let word of para.split(" ")) {
      while (g.measureText(word).width > textW && word.length > 1) {
        let n = word.length;
        while (n > 1 && g.measureText(word.slice(0, n)).width > textW) n--;
        if (line) { lines.push(line); line = ""; }
        lines.push(word.slice(0, n)); word = word.slice(n);
      }
      const test = line ? line + " " + word : word;
      if (line && g.measureText(test).width > textW) { lines.push(line); line = word; } else line = test;
    }
    lines.push(line);
    if (pi < all.length - 1) for (let i = 0; i < gap; i++) lines.push("");
  });

  const top = 310, H = Math.max(land ? 900 : 1200, Math.round(top + lines.length * LH + 300));
  c.height = H; g = c.getContext("2d");
  if (P.edge) {
    const grad = g.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.75);
    grad.addColorStop(0, P.base); grad.addColorStop(1, P.edge);
    g.fillStyle = grad;
  } else g.fillStyle = P.base;
  g.fillRect(0, 0, W, H);
  if (P.rule) {
    g.strokeStyle = P.rule; g.lineWidth = 2;
    for (let i = -1; ; i++) {
      const y = top + i * LH + LH * 0.3;
      if (y > H - 170) break;
      g.beginPath(); g.moveTo(M - 20, y); g.lineTo(W - M + 20, y); g.stroke();
    }
  }
  g.strokeStyle = "#c9808a"; g.lineWidth = 3; g.strokeRect(36, 36, W - 72, H - 72);
  g.textAlign = "center"; g.fillStyle = "#8e3f4f";
  g.font = "26px Sans"; g.fillText("THE MUSEUM OF", W / 2, 120);
  g.font = "84px Script"; g.fillText("Love Letters", W / 2, 215);
  g.textAlign = "left"; g.fillStyle = K.c; g.font = `${fontPx}px ${F.css}`;
  lines.forEach((l, i) => g.fillText(l, M, top + i * LH));
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  g.font = "26px Sans"; g.fillStyle = "#8e3f4f"; g.fillText("Written in the Writing Room · " + date, M, H - 90);
  g.save(); g.translate(W - 190, H - 200); g.rotate(-0.2);
  g.strokeStyle = "#9c4a58"; g.fillStyle = "#9c4a58"; g.lineWidth = 5;
  g.beginPath(); g.arc(0, 0, 72, 0, 7); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.stroke();
  g.textAlign = "center"; g.font = "20px Sans";
  g.fillText("KEPT", 0, -14); g.fillText("WITH LOVE", 0, 12); g.fillText(String(new Date().getFullYear()), 0, 38);
  g.restore();
  const a = el("a");
  a.href = c.toDataURL("image/png");
  a.download = "love-letter.png";
  a.click();
  status.textContent = "Your letter has been torn off and saved.";
};

/* ---------- The Wall ---------- */
let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 4000);
}
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const reportedIds = () => store.get("reported", []);
const stage = $("#stage");
const lookup = (list, id) => list.find(x => x.id === id) || list[0];
let wallData = [], freshId = null;

async function call(payload) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = payload
      ? await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), signal: ctl.signal })
      : await fetch(API, { signal: ctl.signal });
    const data = await res.json();
    if (!data || typeof data.ok !== "boolean") throw new Error("Unexpected reply");
    return data;
  } finally { clearTimeout(timer); }
}

function tidy(l) {
  if (!l || typeof l.text !== "string" || !l.text.trim()) return null;
  return {
    id: String(l.id), created: String(l.created || ""), text: l.text.slice(0, MAX),
    paper: lookup(PAPERS, l.paper).id, font: lookup(FONTS, l.font).id, ink: lookup(INKS, l.ink).id,
    spacing: [0, 1, 2].includes(Number(l.spacing)) ? Number(l.spacing) : 0,
    orientation: l.orientation === "landscape" ? "landscape" : "portrait"
  };
}
const fmtDate = iso => {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
const paperCss = p => p.edge ? `radial-gradient(ellipse at 50% 50%, ${p.base} 50%, ${p.edge} 100%)` : p.base;
function styleLike(node, l) {
  const p = lookup(PAPERS, l.paper), f = lookup(FONTS, l.font), k = lookup(INKS, l.ink);
  node.style.background = paperCss(p);
  node.style.fontFamily = f.css;
  node.style.color = k.c;
  node.style.setProperty("--fs", f.scale);
}

function message(text, label, fn) {
  const box = el("div", "msg");
  box.append(el("p", "", text));
  if (label) { const b = el("button", "btn main", label); b.type = "button"; b.onclick = fn; box.append(b); }
  stage.replaceChildren(box);
}

async function loadWall() {
  message("Hanging the letters…");
  try {
    const data = await call();
    if (!data.ok) throw new Error(data.error);
    wallData = (data.letters || []).map(tidy).filter(Boolean);
    renderWall();
  } catch (e) {
    message("The wall couldn't load just now.", "Try again", loadWall);
  }
}

function renderWall() {
  const gone = reportedIds();
  const letters = wallData.filter(l => !gone.includes(l.id));
  if (!letters.length) return message("The wall is waiting for its first letter.", "Write one", () => $("#write").scrollIntoView({ behavior: "smooth" }));
  const scatter = el("div", "scatter");
  letters.forEach(l => {
    const b = el("button", "exhibit " + l.orientation + (l.id === freshId ? " fresh" : ""));
    b.type = "button";
    const when = fmtDate(l.created);
    b.setAttribute("aria-label", "Read a letter" + (when ? " from " + when : ""));
    // Each letter is tilted and nudged a little, the same way every time, so the wall looks scattered.
    b.style.setProperty("--r", ((rand(l.id, 1) - 0.5) * 10).toFixed(1) + "deg");
    b.style.setProperty("--dx", ((rand(l.id, 2) - 0.5) * 36).toFixed(0) + "px");
    b.style.setProperty("--dy", (rand(l.id, 3) * 56).toFixed(0) + "px");
    const frame = el("span", "frame"), art = el("span", "art letter-preview");
    styleLike(art, l);
    art.append(el("span", "snip", l.text));
    frame.append(art);
    const plaque = el("span", "plaque");
    plaque.append(el("small", "", when || "A letter"));
    b.append(frame, plaque);
    b.onclick = () => openReader(l);
    scatter.append(b);
  });
  stage.replaceChildren(scatter);
}
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rand = (id, n) => (hash(id + ":" + n) % 1000) / 1000;

/* ---------- Reading and reporting a letter ---------- */
const reader = $("#reader"), reportBtn = $("#r-report");
let reading = null, sureReport = null;
function openReader(l) {
  reading = l;
  $("#r-date").textContent = fmtDate(l.created) || "A letter";
  const page = $("#r-page");
  reader.classList.toggle("landscape", l.orientation === "landscape");
  styleLike(page, l);
  page.style.setProperty("--gap", l.spacing);
  page.replaceChildren(...l.text.split("\n").map(t => el("div", "para", t)));
  $("#r-status").textContent = "";
  clearTimeout(sureReport); sureReport = null;
  reportBtn.textContent = "Report this letter"; reportBtn.disabled = false;
  reader.showModal();
}
reader.addEventListener("click", e => { if (e.target === reader) reader.close(); });
reportBtn.onclick = async () => {
  if (!sureReport) {
    reportBtn.textContent = "Tap again to report";
    sureReport = setTimeout(() => { sureReport = null; reportBtn.textContent = "Report this letter"; }, 4000);
    return;
  }
  clearTimeout(sureReport); sureReport = null;
  reportBtn.disabled = true; reportBtn.textContent = "Reporting…";
  try {
    const data = await call({ action: "report", id: reading.id });
    if (!data.ok) throw new Error(data.error);
    store.set("reported", [...reportedIds(), reading.id]);
    reader.close();
    toast("Thank you. The letter has been reported and hidden for you.");
    renderWall();
  } catch (e) {
    reportBtn.disabled = false; reportBtn.textContent = "Report this letter";
    $("#r-status").textContent = "That didn't go through. Please try again.";
  }
};

/* ---------- Hanging your own letter ---------- */
const confirmBox = $("#confirm"), cStatus = $("#c-status");
$("#hang").onclick = e => {
  releaseFocus(e.target);
  if (!text.trim()) { status.textContent = "Write a few words first."; return; }
  const wait = store.get("lastPost", 0) + COOLDOWN_MS - Date.now();
  if (wait > 0) { status.textContent = `You've just hung a letter. Please wait ${Math.ceil(wait / 1000)} seconds.`; return; }
  cStatus.textContent = "";
  confirmBox.showModal();
};
$("#c-cancel").onclick = () => confirmBox.close();
$("#c-ok").onclick = async e => {
  const b = e.target;
  b.disabled = true; b.textContent = "Hanging…"; cStatus.textContent = "";
  try {
    const data = await call({ action: "post", text: text.trim(), paper: PAPERS[paperI].id, font: FONTS[fontI].id, ink: INKS[inkI].id, spacing: gap, orientation: orient });
    if (!data.ok) throw new Error(data.error || "failed");
    store.set("lastPost", Date.now());
    freshId = data.id;
    confirmBox.close();
    status.textContent = "Your letter is on the wall.";
    await loadWall();
    $("#wall").scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    cStatus.textContent = (err && err.message && err.message !== "failed" && !/fetch|Unexpected|abort/i.test(err.message))
      ? err.message : "Couldn't hang it just now. Your letter is still on the page, so you can try again.";
  } finally { b.disabled = false; b.textContent = "Hang it up"; }
};

loadWall();
applyStyle();
