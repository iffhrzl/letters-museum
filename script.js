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
  { id: "cprime", name: "Classic typewriter", fam: "Cprime", css: 'Cprime, "Courier New", monospace', scale: 1.03 },
  { id: "hand", name: "Handwriting", fam: "Hand", css: "Hand, cursive", scale: 1.5 },
  { id: "script", name: "Calligraphy", fam: "Script", css: "Script, cursive", scale: 1.65 },
  { id: "sans", name: "Clean sans", fam: "Sans", css: "Sans, system-ui, sans-serif", scale: 0.95 }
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
const paper = $(".paper"), wrap = $(".paper-wrap"), sheet = $(".sheet"), status = $("#status");
let text = "", active = false, lastHeight = 0, lastPointer = 0;
let paperI = 0, fontI = 0, inkI = 0, gap = 0;
const keyEls = {};
const lineHeight = () => parseFloat(getComputedStyle(paper).getPropertyValue("--lh")) || 30;
const visibleLines = () => parseInt(getComputedStyle(paper).getPropertyValue("--lines")) || 8;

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

function flash(k) {
  const b = keyEls[k.length === 1 ? k.toLowerCase() : k];
  if (!b) return;
  b.classList.add("down");
  setTimeout(() => b.classList.remove("down"), 110);
}

function press(k, fromScreen) {
  status.textContent = "";
  flash(k);
  if (k === "Backspace") {
    if (!text) return;
    text = text.slice(0, -1); clack(false);
  } else {
    if (text.length >= MAX) { bell(); status.textContent = "The page is full. Tear it off to keep it."; return; }
    if (k === "Enter") { text += "\n"; ratchet(); }
    else {
      let c = k;
      if (fromScreen && /[a-z]/.test(c) && (!text || /[.!?\n]\s*$/.test(text))) c = c.toUpperCase();
      text += c; clack(k === " ");
    }
  }
  const h = render();
  // The bell rings when typing makes the line wrap, like reaching the margin.
  if (k !== "Backspace" && k !== "Enter" && h > lastHeight) setTimeout(bell, 60);
  lastHeight = h;
}

// On-screen keys, for phones and tablets.
const deck = $(".deck");
const makeKey = (k, label, cls) => {
  const b = el("button", "key " + (cls || ""), label);
  b.type = "button"; b.tabIndex = -1;
  b.addEventListener("pointerdown", e => { e.preventDefault(); press(k, true); });
  keyEls[k] = b;
  return b;
};
["qwertyuiop", "asdfghjkl", "zxcvbnm,."].forEach(r => {
  const row = el("div", "krow");
  [...r].forEach(ch => row.append(makeKey(ch, ch.toUpperCase())));
  deck.append(row);
});
const bottom = el("div", "krow");
bottom.append(makeKey("Backspace", "⌫", "pill"), makeKey(" ", "space", "space"), makeKey("Enter", "return", "pill"));
deck.append(bottom);

new IntersectionObserver(([e]) => { active = e.isIntersecting; }, { threshold: 0.3 }).observe($("#write"));
document.addEventListener("pointerdown", () => { lastPointer = performance.now(); }, true);

document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!(active || document.activeElement === paper)) return;
  // Leave the page's own controls alone; drop focus from anything else.
  if (e.target.closest("#write button, #write a, #write select, input, textarea")) return;
  if (document.activeElement !== document.body && document.activeElement !== paper) document.activeElement.blur();
  if (e.key === "Backspace" || e.key === "Enter" || e.key.length === 1) {
    e.preventDefault();
    press(e.key, false);
  }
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
pick($("#inks"), 0); pick($("#spaces"), 0);

let beginIndex = 0;
$("#begin").onclick = e => {
  text = PROMPTS[beginIndex++ % PROMPTS.length];
  if (/\w$/.test(text)) text += " ";
  clack(true); lastHeight = render(); releaseFocus(e.target);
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
  text = ""; status.textContent = ""; lastHeight = render(); releaseFocus(e.target);
};

/* ---------- Tear off: draw the page onto a canvas and download it ---------- */
$("#tear").onclick = async e => {
  releaseFocus(e.target);
  if (!text.trim()) { status.textContent = "Write a few words first."; return; }
  const P = PAPERS[paperI], F = FONTS[fontI], K = INKS[inkI];
  const W = 900, M = 90, textW = W - 2 * M;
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

  const top = 310, H = Math.round(top + lines.length * LH + 300);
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

applyStyle();
