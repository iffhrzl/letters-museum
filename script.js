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
  { id: "typer", group: "English", name: "Typewriter", fam: "Typer", css: 'Typer, "Courier New", monospace', scale: 1 },
  { id: "syne", group: "English", name: "Syne Mono", fam: "Syne", css: 'Syne, "Courier New", monospace', scale: 1 },
  { id: "space", group: "English", name: "Space Mono", fam: "Space", css: 'Space, "Courier New", monospace', scale: 0.95 },
  { id: "hand", group: "English", name: "Handwriting", fam: "Hand", css: "Hand, cursive", scale: 1.5 },
  { id: "script", group: "English", name: "Calligraphy", fam: "Script", css: "Script, cursive", scale: 1.65 },
  { id: "sans", group: "English", name: "Clean sans", fam: "Sans", css: "Sans, system-ui, sans-serif", scale: 0.95 },
  { id: "pica", group: "English", name: "IM Fell Pica", fam: "Pica", css: 'Pica, Georgia, serif', scale: 1.1 },
  { id: "typerzh", group: "Mandarin 中文", name: "Typewriter 打字机 (English + 中文)", fam: 'Typer, "LXGW Marker Gothic"', css: 'Typer, "LXGW Marker Gothic", "Courier New", monospace', scale: 1 },
  { id: "marker", group: "Mandarin 中文", name: "Marker Gothic 马克哥特", fam: '"LXGW Marker Gothic"', css: '"LXGW Marker Gothic", sans-serif', scale: 1 },
  { id: "lubri", group: "Mandarin 中文", name: "Lubrifont 繁體", fam: '"WDXL Lubrifont TC"', css: '"WDXL Lubrifont TC", sans-serif', scale: 1.1 },
  { id: "mashan", group: "Mandarin 中文", name: "Ma Shan Zheng 马善政", fam: '"Ma Shan Zheng"', css: '"Ma Shan Zheng", cursive', scale: 1.15 },
  { id: "playpen", group: "Arabic العربية", name: "Playpen Sans Arabic", fam: '"Playpen Sans Arabic"', css: '"Playpen Sans Arabic", sans-serif', scale: 1 }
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
// No limit on length, apart from the 50,000 characters a single Google Sheets cell can hold.
const MAX = 49000;

/* ---------- Pages: a letter drawn on fixed-size sheets, flowing onto more sheets when it is long ---------- */
const lookup = (list, id) => list.find(x => x.id === id) || list[0];
const paperCss = p => p.edge ? `radial-gradient(ellipse at 50% 50%, ${p.base} 50%, ${p.edge} 100%)` : p.base;
const fmtDate = iso => {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

// Each page is scaled to the width it is shown at.
const fitPages = new ResizeObserver(es => es.forEach(e => {
  const t = e.target;
  t.style.setProperty("--s", (t.clientWidth / (t.classList.contains("landscape") ? 800 : 600)).toFixed(4));
}));

// One sheet of the letter. Every sheet holds the whole text, but only shows its own page of it.
function pageNode(l, k) {
  const p = lookup(PAPERS, l.paper), f = lookup(FONTS, l.font), ink = lookup(INKS, l.ink);
  const wrap = el("div", "pgwrap " + l.orientation);
  const pg = el("div", "sheetpage" + (p.rule ? " lined" : ""));
  pg.style.setProperty("--paper-bg", paperCss(p));
  pg.style.setProperty("--rule", p.rule || "transparent");
  pg.style.setProperty("--fs", f.scale);
  pg.style.setProperty("--gap", l.spacing);
  pg.style.setProperty("--k", k);
  pg.style.fontFamily = f.css;
  pg.style.color = ink.c;
  const flow = el("div", "flow"), cols = el("div", "cols");
  let off = 0;
  l.text.split("\n").forEach(t => {
    const d = el("div", "para" + (l.ghost ? " ghost" : ""));
    d.dir = "auto";
    d.dataset.len = t.length;
    const c = l.caret >= 0 ? l.caret - off : -1, sel = l.sel;
    const cuts = new Set([0, t.length]);
    [c, sel && sel[0] - off, sel && sel[1] - off].forEach(x => { if (x > 0 && x < t.length) cuts.add(x); });
    const pts = [...cuts].sort((a, b) => a - b);
    for (let j = 0; j < pts.length - 1; j++) {
      if (pts[j] === c) d.append(el("span", "caret"));
      const piece = t.slice(pts[j], pts[j + 1]);
      if (sel && off + pts[j] >= sel[0] && off + pts[j + 1] <= sel[1]) d.append(el("mark", "sel", piece));
      else d.append(document.createTextNode(piece));
    }
    if (c === t.length) d.append(el("span", "caret"));
    if (sel && !t.length && off > sel[0] && off < sel[1]) d.append(el("mark", "sel pad", "\u00a0"));
    cols.append(d);
    off += t.length + 1;
  });
  flow.append(cols); pg.append(flow); wrap.append(pg);
  fitPages.observe(wrap);
  return wrap;
}
// How many sheets the text needs (it has to be on screen to be measured).
const pageCount = node => {
  const f = node.querySelector(".flow");
  return f && f.clientWidth ? Math.max(1, Math.ceil(f.scrollWidth / f.clientWidth - 0.02)) : 1;
};
function fillPages(container, l, all) {
  const first = pageNode(l, 0);
  container.replaceChildren(first);
  const n = pageCount(first);
  if (all) for (let k = 1; k < n; k++) container.append(pageNode(l, k));
  return n;
}
const stamp = (node, date) => { if (node && date) node.querySelector(".sheetpage").append(el("span", "stamp", date)); };

/* ---------- The Writing Room ---------- */
const writer = $("#writer"), pagelist = $("#pagelist"), status = $("#status"), ta = $("#input");
ta.dir = "auto";
let text = "", lastPointer = 0, lastLine = 0;
let paperI = 0, fontI = 0, inkI = 0, gap = 0, orient = "portrait";

const head = () => ta.selectionDirection === "backward" ? ta.selectionStart : ta.selectionEnd;
const draft = () => ({ text: text || "Start typing…", ghost: !text, caret: text ? head() : -1, sel: text && ta.selectionStart !== ta.selectionEnd ? [ta.selectionStart, ta.selectionEnd] : null, paper: PAPERS[paperI].id, font: FONTS[fontI].id, ink: INKS[inkI].id, spacing: gap, orientation: orient });

// Where the cursor is, as a count of lines, so the bell can ring when a line wraps.
function caretLine() {
  const c = pagelist.querySelector(".caret");
  if (!c) return 0;
  const cols = c.closest(".cols"), cr = cols.getBoundingClientRect(), r = c.getBoundingClientRect();
  const sc = cr.width / (cols.offsetWidth || 1) || 1;   // the page is drawn scaled
  return Math.floor((r.left - cr.left) / sc / (cols.offsetWidth || 1) + 0.001) * 1000 + Math.round((r.top - cr.top) / sc / 34);
}

let shown = "";
function render(follow) {
  shown = `${text.length}:${ta.selectionStart}:${ta.selectionEnd}`;
  const n = fillPages(pagelist, draft(), true);
  $("#clear").hidden = $("#copy").hidden = !text.length;
  ensureGlyphs();
  if (follow && n > 1) {
    const carets = pagelist.querySelectorAll(".caret");
    const last = carets[Math.floor(caretLine() / 1000)];
    if (last) last.scrollIntoView({ block: "nearest" });
  }
  return caretLine();
}

// Mandarin and Arabic fonts come in small pieces, so the pieces for the letters typed so far are fetched first.
function ensureGlyphs() {
  const font = `20px ${FONTS[fontI].fam}`, t = text;
  if (!t || document.fonts.check(font, t)) return;
  document.fonts.load(font, t).then(() => { if (writer.open && text === t) lastLine = render(); });
}
function applyStyle() {
  document.fonts.load(`20px ${FONTS[fontI].fam}`, text || "A").then(() => { if (writer.open) lastLine = render(); });
  lastLine = render();
}

// The text lives in a hidden box, so phone keyboards, paste and physical keys all work.
// The pages draw the text and the typewriter sounds play as it changes.
function setText(v, at) {
  const old = text;
  if (v.length > MAX) { v = v.slice(0, MAX); at = Math.min(at ?? MAX, MAX); bell(); status.textContent = "The page is full. Download it to keep it."; }
  else status.textContent = "";
  const pos = at ?? v.length;
  const grew = v.length > old.length, enter = grew && v[pos - 1] === "\n";
  text = v; if (ta.value !== v) ta.value = v;
  ta.setSelectionRange(pos, pos);
  if (v === old) { render(); return; }
  if (!grew) clack(false); else if (enter) ratchet(); else clack(v[pos - 1] === " ");
  const line = render(true);
  // The bell rings when typing makes the line wrap, like reaching the margin.
  if (grew && !enter && line > lastLine) setTimeout(bell, 60);
  lastLine = line;
}
ta.addEventListener("input", e => {
  if (e.isComposing) { text = ta.value; lastLine = render(true); return; }
  setText(ta.value, ta.selectionStart);
});
ta.addEventListener("compositionend", () => setText(ta.value, ta.selectionStart));

/* Moving around the letter: click or tap a spot, drag to select, use the arrow keys, Home and End. */
function indexAt(x, y) {
  const pg = document.elementFromPoint(x, y)?.closest(".pgwrap");
  if (!pg || !text) return null;
  const fr = pg.querySelector(".flow").getBoundingClientRect();
  x = Math.min(Math.max(x, fr.left + 2), fr.right - 2); y = Math.min(Math.max(y, fr.top + 2), fr.bottom - 2);
  let n, o;
  if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (!p) return null; n = p.offsetNode; o = p.offset; }
  else { const r = document.caretRangeFromPoint(x, y); if (!r) return null; n = r.startContainer; o = r.startOffset; }
  const para = (n.nodeType === 3 ? n.parentNode : n).closest?.(".para");
  if (!para) return null;
  let k = 0;
  const walker = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
  if (n.nodeType === 3) {
    for (let t = walker.nextNode(); t && t !== n; t = walker.nextNode()) if (!t.parentNode.classList.contains("pad")) k += t.length;
    k += o;
  } else {
    const stop = n.childNodes[o];
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (stop && (stop === t || stop.contains(t) || (stop.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING))) break;
      if (!t.parentNode.classList.contains("pad")) k += t.length;
    }
  }
  k = Math.min(k, +para.dataset.len);
  let before = 0;
  for (const p of para.parentNode.children) { if (p === para) break; before += +p.dataset.len + 1; }
  return before + k;
}
const select = (anchor, h) => {
  ta.setSelectionRange(Math.min(anchor, h), Math.max(anchor, h), h < anchor ? "backward" : "forward");
  render(true);
};
const anchorOf = () => ta.selectionStart === ta.selectionEnd ? ta.selectionStart : (ta.selectionDirection === "backward" ? ta.selectionEnd : ta.selectionStart);
function caretBox() {
  const cs = pagelist.querySelectorAll(".caret"), c = cs[Math.floor(caretLine() / 1000)] || cs[0];
  if (!c) return null;
  const cols = c.closest(".cols"), cr = cols.getBoundingClientRect(), r = c.getBoundingClientRect();
  return { r, sc: cr.width / (cols.offsetWidth || 1) || 1, pg: c.closest(".pgwrap") };
}
function moveVertical(dir, extend) {
  const b = caretBox(); if (!b) return;
  const pages = [...pagelist.children], fr = b.pg.querySelector(".flow").getBoundingClientRect();
  const x = b.r.left + 1, y = b.r.top + b.r.height / 2 + dir * 34 * b.sc;
  let at;
  if (y > fr.top && y < fr.bottom) at = indexAt(x, y);
  else {
    const next = pages[pages.indexOf(b.pg) + dir];
    if (next) { const nr = next.querySelector(".flow").getBoundingClientRect(); at = indexAt(x, dir > 0 ? nr.top + 17 * b.sc : nr.bottom - 17 * b.sc); }
  }
  if (at == null) at = dir > 0 ? text.length : 0;
  const a = anchorOf();
  select(extend ? a : at, at);
}
function moveAlongLine(end, extend) {
  const b = caretBox(); if (!b) return;
  const fr = b.pg.querySelector(".flow").getBoundingClientRect();
  let at = indexAt(end ? fr.right : fr.left, b.r.top + b.r.height / 2);
  if (at == null) at = end ? text.length : 0;
  select(extend ? anchorOf() : at, at);
}
const resync = () => requestAnimationFrame(() => { if (shown !== `${text.length}:${ta.selectionStart}:${ta.selectionEnd}`) render(true); });
ta.addEventListener("keydown", e => {
  const k = e.key, sh = e.shiftKey;
  if (k === "ArrowUp" || k === "ArrowDown") { e.preventDefault(); moveVertical(k === "ArrowUp" ? -1 : 1, sh); }
  else if (k === "Home" || k === "End") {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) select(sh ? anchorOf() : (k === "Home" ? 0 : text.length), k === "Home" ? 0 : text.length);
    else moveAlongLine(k === "End", sh);
  }
  else if (k === "PageUp" || k === "PageDown") e.preventDefault();
  else resync();
});
ta.addEventListener("keyup", resync);

// Press on a spot to put the cursor there; drag (with a mouse) to select.
let dragFrom = null;
pagelist.addEventListener("pointerdown", e => {
  if (e.button > 0 || !text) return;
  const at = indexAt(e.clientX, e.clientY) ?? text.length;
  dragFrom = e.pointerType === "mouse" ? at : null;
  select(e.shiftKey ? anchorOf() : at, at);
  if (dragFrom != null) pagelist.setPointerCapture(e.pointerId);
});
pagelist.addEventListener("pointermove", e => {
  if (dragFrom == null) return;
  const at = indexAt(e.clientX, e.clientY);
  if (at != null) select(dragFrom, at);
});
pagelist.addEventListener("pointerup", e => {
  dragFrom = null;
  const a = ta.selectionStart, z = ta.selectionEnd, d = ta.selectionDirection;
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(a, z, d);
});
$("#pages").addEventListener("click", () => ta.focus({ preventScroll: true }));
document.addEventListener("pointerdown", () => { lastPointer = performance.now(); }, true);

// Typing anywhere in the Writing Room starts the letter, without clicking the page first.
document.addEventListener("keydown", e => {
  const open = document.querySelector("dialog[open]");
  if (e.metaKey || e.ctrlKey || e.altKey || !writer.open || (open && open !== writer)) return;
  if (e.target === ta || e.target.closest("#writer button, #writer a, #writer select, input, textarea")) return;
  if (e.key !== "Backspace" && e.key !== "Enter" && e.key.length !== 1) return;
  e.preventDefault();
  if (document.activeElement !== document.body) document.activeElement.blur();
  ta.focus({ preventScroll: true });
  let a = ta.selectionStart, z = ta.selectionEnd;
  if (e.key === "Backspace") { if (a === z) a = Math.max(0, a - 1); ta.setRangeText("", a, z, "end"); }
  else ta.setRangeText(e.key === "Enter" ? "\n" : e.key, a, z, "end");
  setText(ta.value, ta.selectionStart);
});

function openWriter() {
  writer.showModal();
  writer.scrollTop = 0; $("#pages").scrollTop = 0;
  lastLine = render();
  if (matchMedia("(hover: hover)").matches) ta.focus({ preventScroll: true });
}
$("#open-writer").onclick = openWriter;
$("#w-close").onclick = () => writer.close();

/* ---------- Controls ---------- */
// After picking with a mouse or finger, give the keyboard back to the typewriter.
const releaseFocus = el => { if (performance.now() - lastPointer < 1500) el.blur(); };

const fontSel = $("#font-type");
const groups = {};
FONTS.forEach((f, i) => {
  if (!groups[f.group]) { groups[f.group] = document.createElement("optgroup"); groups[f.group].label = f.group; fontSel.append(groups[f.group]); }
  groups[f.group].append(new Option(f.name, i));
});
fontSel.onchange = () => { fontI = +fontSel.value; applyStyle(); releaseFocus(fontSel); };

function pick(group, i) {
  [...group.children].forEach((b, j) => b.setAttribute("aria-pressed", i === j));
}
PAPERS.forEach((p, i) => {
  const b = el("button", "swatch paper");
  b.type = "button"; b.setAttribute("aria-label", p.name + " paper"); b.title = p.name;
  b.style.background = p.rule ? `repeating-linear-gradient(to bottom, transparent 0 6px, ${p.rule} 6px 7px), ${p.base}` : paperCss(p);
  b.onclick = () => { paperI = i; pick($("#papers"), i); applyStyle(); releaseFocus(b); };
  $("#papers").append(b);
});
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
pick($("#papers"), 0); pick($("#inks"), 0); pick($("#spaces"), 0); pick($("#orient"), 0);

$("#sound").onclick = e => {
  soundOn = !soundOn;
  e.currentTarget.querySelector("span").textContent = "Sound: " + (soundOn ? "on" : "off");
  e.currentTarget.setAttribute("aria-pressed", soundOn);
  releaseFocus(e.currentTarget);
};

/* ---------- Copy and paste ---------- */
// Pasting works with the keyboard anywhere in the Writing Room, and with a Paste button for phones, where the hidden typing box can't show a paste menu.
function insertText(str) {
  str = String(str || "").replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ");
  if (!str) return;
  const a = ta.selectionStart, z = ta.selectionEnd;
  ta.setRangeText(str, a, z, "end");
  setText(ta.value, ta.selectionStart);
}
document.addEventListener("paste", e => {
  const open = document.querySelector("dialog[open]");
  if (!writer.open || (open && open !== writer) || e.target === ta || e.target.closest("input, textarea, select")) return;
  const t = e.clipboardData?.getData("text/plain");
  if (!t) return;
  e.preventDefault(); ta.focus({ preventScroll: true }); insertText(t);
});
const pasteBox = $("#pastebox");
$("#paste").onclick = async e => {
  releaseFocus(e.target);
  try {
    if (!navigator.clipboard?.readText) throw 0;
    const t = await navigator.clipboard.readText();
    if (!t) { status.textContent = "Nothing to paste yet. Copy some words first."; return; }
    insertText(t); status.textContent = "";
  } catch (err) {
    // The browser won't hand over the clipboard, so offer a plain box the phone can paste into.
    $("#p-input").value = ""; pasteBox.showModal(); $("#p-input").focus();
  }
};
$("#p-cancel").onclick = () => pasteBox.close();
$("#p-ok").onclick = () => { const t = $("#p-input").value; pasteBox.close(); if (t) { ta.focus({ preventScroll: true }); insertText(t); } };
$("#copy").onclick = async e => {
  releaseFocus(e.target);
  const a = ta.selectionStart, z = ta.selectionEnd, part = a !== z ? text.slice(a, z) : text;
  let ok = false;
  try { await navigator.clipboard.writeText(part); ok = true; } catch (err) {
    const t = el("textarea"); t.value = part; t.style.cssText = "position:fixed;opacity:0;left:0;top:0"; writer.append(t);
    t.select(); try { ok = document.execCommand("copy"); } catch (e2) {} t.remove();
  }
  status.textContent = ok ? (a !== z ? "Copied the selected words." : "Copied your letter.") : "Couldn't copy just now.";
};

$("#clear").onclick = e => { setText(""); releaseFocus(e.target); };

/* ---------- Download: draw the page onto a canvas and save it as an image ---------- */
$("#tear").onclick = async e => {
  releaseFocus(e.target);
  if (!text.trim()) { status.textContent = "Write a few words first."; return; }
  const P = PAPERS[paperI], F = FONTS[fontI], K = INKS[inkI];
  // Drawn exactly like a sheet on the page: 600x800 (or 800x600), 56px margins, 34px lines, scaled up 1.5 times.
  const land = orient === "landscape";
  const SW = land ? 800 : 600, SH = land ? 600 : 800, k = 1.5;
  const W = SW * k, H = SH * k, PAD = 56 * k, LH = 34 * k, textW = (SW - 112) * k, perPage = land ? 14 : 20;
  const fontPx = 22 * F.scale * k, stampPx = 15 * F.scale * k;
  const date = fmtDate(new Date().toISOString());
  await document.fonts.load(`${fontPx}px ${F.fam}`, text + date + "0123456789");

  // Break the text into lines that fit, adding the chosen space between paragraphs.
  const m = el("canvas").getContext("2d");
  m.font = `${fontPx}px ${F.css}`;
  const lines = [];
  text.split("\n").forEach((para, pi, all) => {
    let line = "";
    for (let word of para.split(" ")) {
      while (m.measureText(word).width > textW && word.length > 1) {
        let n = word.length;
        while (n > 1 && m.measureText(word.slice(0, n)).width > textW) n--;
        if (line) { lines.push(line); line = ""; }
        lines.push(word.slice(0, n)); word = word.slice(n);
      }
      const test = line ? line + " " + word : word;
      if (line && m.measureText(test).width > textW) { lines.push(line); line = word; } else line = test;
    }
    lines.push(line);
    if (pi < all.length - 1) for (let i = 0; i < gap; i++) lines.push("");
  });
  const pages = Math.max(1, Math.ceil(lines.length / perPage)), GAP = 36;

  const c = el("canvas"); c.width = W; c.height = H * pages + GAP * (pages - 1);
  const g = c.getContext("2d");
  let tex = null;
  try { tex = new Image(); tex.src = "paper.svg"; await tex.decode(); } catch (err) { tex = null; }
  const rtl = /[\u0590-\u08FF\uFB1D-\uFEFC]/;
  const lineBox = px => { g.font = `${px}px ${F.css}`; const t = g.measureText("Hg"); return [t.fontBoundingBoxAscent, t.fontBoundingBoxDescent]; };
  const [asc, desc] = lineBox(fontPx), [sAsc, sDesc] = lineBox(stampPx);
  g.textBaseline = "alphabetic";

  for (let p = 0; p < pages; p++) {
    const oy = p * (H + GAP);
    g.save(); g.beginPath(); g.rect(0, oy, W, H); g.clip();
    // paper
    if (P.edge) {
      g.save(); g.translate(W / 2, oy + H / 2); g.scale(W / 2 * Math.SQRT2, H / 2 * Math.SQRT2);
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0.5, P.base); grad.addColorStop(1, P.edge);
      g.fillStyle = grad; g.fillRect(-2, -2, 4, 4); g.restore();
    } else { g.fillStyle = P.base; g.fillRect(0, oy, W, H); }
    if (P.rule) {
      g.fillStyle = P.rule;
      for (let i = -3; i * 34 < SH; i++) g.fillRect(0, oy + (56 + 34 * i + 33) * k, W, k);
    }
    if (tex) {
      g.save(); g.globalCompositeOperation = "multiply"; g.translate(0, oy); g.scale(k, k);
      g.fillStyle = g.createPattern(tex, "repeat"); g.fillRect(0, 0, SW, SH); g.restore();
    }
    // text
    g.fillStyle = K.c; g.font = `${fontPx}px ${F.css}`;
    const off = (LH - (asc + desc)) / 2 + asc;
    lines.slice(p * perPage, (p + 1) * perPage).forEach((l, j) => {
      const y = oy + PAD + j * LH + off;
      if (rtl.test(l)) { g.direction = "rtl"; g.textAlign = "right"; g.fillText(l, W - PAD, y); g.direction = "ltr"; g.textAlign = "left"; }
      else g.fillText(l, PAD, y);
    });
    // the date, bottom right of the last sheet
    if (p === pages - 1) {
      g.save(); g.globalAlpha = 0.9; g.font = `${stampPx}px ${F.css}`; g.textAlign = "right";
      const bottom = oy + H - (land ? 32 : 28) * k;
      g.fillText(date, W - PAD, bottom - stampPx + (stampPx - (sAsc + sDesc)) / 2 + sAsc);
      g.restore();
    }
    g.restore();
  }
  const a = el("a");
  a.href = c.toDataURL("image/png");
  a.download = "love-letter.png";
  a.click();
  status.textContent = "Your letter has been downloaded.";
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
function message(text, label, fn) {
  const box = el("div", "msg");
  box.append(el("p", "", text));
  if (label) { const b = el("button", "btn main", label); b.type = "button"; b.onclick = fn; box.append(b); }
  stage.replaceChildren(box);
}

// A little clothesline of blank sheets that fade in one by one while the wall loads.
function loadingWall() {
  const box = el("div", "msg loading");
  box.setAttribute("role", "status");
  const line = el("div", "line");
  line.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 5; i++) {
    const s = el("span", "sheet");
    s.style.setProperty("--i", i);
    s.style.setProperty("--r", [-4, 3, -2, 4, -3][i] + "deg");
    line.append(s);
  }
  box.append(line, el("p", "", "Hanging the letters…"));
  stage.replaceChildren(box);
}

async function loadWall() {
  loadingWall();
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
  if (!letters.length) return message("The wall is waiting for its first letter.", "Write one", openWriter);
  const scatter = el("div", "scatter");
  letters.forEach(l => {
    const b = el("div", "exhibit " + l.orientation + (l.id === freshId ? " fresh" : ""));
    b.setAttribute("role", "button"); b.tabIndex = 0;
    const when = fmtDate(l.created);
    b.setAttribute("aria-label", "Read a letter" + (when ? " from " + when : ""));
    // Each letter is tilted and nudged a little, the same way every time, so the wall looks hand-hung, but always inside its own cell so letters never overlap.
    b.style.setProperty("--r", ((rand(l.id, 1) - 0.5) * 7).toFixed(1) + "deg");
    b.style.setProperty("--dx", ((rand(l.id, 2) - 0.5) * 10).toFixed(0) + "px");
    b.style.setProperty("--dy", (rand(l.id, 3) * 14).toFixed(0) + "px");
    b.style.setProperty("--stack", paperCss(lookup(PAPERS, l.paper)));
    b._letter = l;
    b.onclick = () => openReader(l);
    b.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openReader(l); } };
    scatter.append(b);
  });
  stage.replaceChildren(scatter);
  // Each letter shows its first page. Pages are measured once they are on screen: a longer letter gets more pages stacked behind it.
  scatter.querySelectorAll(".exhibit").forEach(b => { fillPages(b, b._letter, false); stamp(b.firstElementChild, fmtDate(b._letter.created)); });
  const restack = () => scatter.querySelectorAll(".exhibit").forEach(b => {
    const n = pageCount(b);
    b.classList.toggle("stack2", n === 2); b.classList.toggle("stack3", n >= 3);
  });
  restack();
  const need = {};
  letters.forEach(l => { const f = lookup(FONTS, l.font).fam; need[f] = (need[f] || "") + l.text; });
  Promise.all(Object.entries(need).map(([f, t]) => document.fonts.load(`20px ${f}`, t))).then(restack);
}
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rand = (id, n) => (hash(id + ":" + n) % 1000) / 1000;

/* ---------- Reading and reporting a letter ---------- */
const reader = $("#reader"), reportBtn = $("#r-report");
let reading = null, sureReport = null;
function openReader(l) {
  reading = l;
  $("#r-status").textContent = "";
  clearTimeout(sureReport); sureReport = null;
  reportBtn.textContent = "Report this letter"; reportBtn.disabled = false;
  reader.showModal();
  reader.scrollTop = 0;
  // Like a document viewer: every page of the letter, one after another.
  const box = $("#r-pages");
  fillPages(box, l, true);
  stamp(box.lastElementChild, fmtDate(l.created));
}
// Click anywhere to go back (the report link is the only thing that stays put).
reader.addEventListener("click", e => { if (!e.target.closest("#r-report")) reader.close(); });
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
  if (wait > 0) { status.textContent = `You've just published a letter. Please wait ${Math.ceil(wait / 1000)} seconds.`; return; }
  cStatus.textContent = "";
  confirmBox.showModal();
};
$("#c-cancel").onclick = () => confirmBox.close();
$("#c-ok").onclick = async e => {
  const b = e.target;
  b.disabled = true; b.textContent = "Publishing…"; cStatus.textContent = "";
  try {
    const data = await call({ action: "post", text: text.trim(), paper: PAPERS[paperI].id, font: FONTS[fontI].id, ink: INKS[inkI].id, spacing: gap, orientation: orient });
    if (!data.ok) throw new Error(data.error || "failed");
    store.set("lastPost", Date.now());
    freshId = data.id;
    confirmBox.close();
    writer.close();
    await loadWall();
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast("Your letter is on the wall.");
  } catch (err) {
    cStatus.textContent = (err && err.message && err.message !== "failed" && !/fetch|Unexpected|abort/i.test(err.message))
      ? err.message : "Couldn't publish it just now. Your letter is still on the page, so you can try again.";
  } finally { b.disabled = false; b.textContent = "Publish"; }
};

loadWall();
applyStyle();
