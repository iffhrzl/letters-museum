const $ = s => document.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const dialog = $("dialog");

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

/* ---------- Reading a letter ---------- */
let typing = null;
const stopTyping = () => { clearInterval(typing); typing = null; };

function openLetter(x) {
  stopTyping();
  $("#d-title").textContent = x.title;
  $("#d-meta").textContent = x.date || "";
  $("#d-sr").textContent = x.text;
  const img = $("#d-img"), out = $("#d-text");
  img.hidden = !x.image;
  if (x.image) { img.src = x.image; img.alt = x.title + ", a handwritten letter"; }
  out.textContent = "";
  out.hidden = !!x.image;
  dialog.showModal();
  if (x.image) return;
  if (reduced) { out.textContent = x.text; return; }
  let i = 0;
  typing = setInterval(() => {
    out.textContent = x.text.slice(0, ++i);
    if (i >= x.text.length) stopTyping();
  }, 28);
  out.onclick = () => { stopTyping(); out.textContent = x.text; };
}
dialog.addEventListener("close", stopTyping);
dialog.addEventListener("keydown", e => { if (e.key === "Escape") dialog.close(); });
dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

/* ---------- The galleries ---------- */
for (const room of window.ROOMS) {
  const link = el("a", "", room.short);
  link.href = "#" + room.id;
  $("body > nav").append(link);

  const section = el("section", "room screen");
  section.id = room.id;
  const heading = el("div", "heading");
  heading.append(el("p", "numeral", "Room " + room.numeral), el("h2", "", room.name), el("p", "note", room.note));

  const view = el("div", "view"), track = el("div", "track");
  const originals = room.exhibits.map(x => {
    const button = el("button", "exhibit");
    button.type = "button";
    const frame = el("span", "frame"), art = el("span", "art");
    if (x.image) { art.style.backgroundImage = `url("${x.image}")`; art.setAttribute("role", "img"); art.setAttribute("aria-label", x.title); }
    else {
      art.classList.add("letter-preview");
      art.append(el("span", "snip", x.text));
    }
    frame.append(art);
    const plaque = el("span", "plaque");
    plaque.append(el("strong", "", x.title), el("small", "", x.date || ""));
    button.append(frame, plaque);
    button.onclick = () => openLetter(x);
    track.append(button);
    return button;
  });
  view.append(track);
  section.append(heading, view, el("p", "hint", "Drag or swipe sideways · scroll down for more"));
  $("main").append(section);
  setUpRow(view, track, heading, originals, room);
}
const writeLink = el("a", "", "Write");
writeLink.href = "#write";
$("body > nav").append(writeLink);

// An endless sideways row: copies are added and the offset wraps around.
function setUpRow(view, track, heading, originals, room) {
  let offset = 0, loop = 0, startX = null, lastX = 0, dragged = false;

  const draw = () => {
    if (!loop) return;
    offset = ((offset % loop) + loop) % loop;
    track.style.transform = `translateX(${-offset}px)`;
    // The title sways with the row but never leaves the screen.
    const sway = Math.sin(offset / loop * 2 * Math.PI) * Math.min(80, innerWidth * 0.06);
    heading.style.transform = `translateX(${-sway}px)`;
  };
  const move = d => { offset += d; draw(); };

  const fill = () => {
    track.querySelectorAll(".copy").forEach(n => n.remove());
    loop = originals.reduce((w, n) => w + n.offsetWidth, 0);
    const copies = Math.ceil(view.clientWidth / loop) + 1;
    for (let c = 0; c < copies; c++) originals.forEach((node, i) => {
      const copy = node.cloneNode(true);
      copy.classList.add("copy");
      copy.tabIndex = -1;
      copy.setAttribute("aria-hidden", "true");
      copy.onclick = () => openLetter(room.exhibits[i]);
      track.append(copy);
    });
    draw();
  };

  view.addEventListener("pointerdown", e => { startX = lastX = e.clientX; dragged = false; });
  view.addEventListener("pointermove", e => {
    if (startX === null) return;
    if (!dragged && Math.abs(e.clientX - startX) > 6) { dragged = true; view.setPointerCapture(e.pointerId); }
    if (dragged) move(lastX - e.clientX);
    lastX = e.clientX;
  });
  const end = () => { startX = null; };
  view.addEventListener("pointerup", end);
  view.addEventListener("pointercancel", end);
  view.addEventListener("click", e => { if (dragged) { e.stopPropagation(); dragged = false; } }, true);

  view.parentElement.addEventListener("wheel", e => {
    const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
    if (Math.abs(dx) > Math.abs(e.shiftKey ? 0 : e.deltaY)) { e.preventDefault(); move(dx); }
  }, { passive: false });

  originals.forEach(node => node.addEventListener("focus", () => {
    if (!node.matches(":focus-visible")) return;
    offset = node.offsetLeft - (view.clientWidth - node.offsetWidth) / 2;
    draw();
  }));
  view.addEventListener("keydown", e => {
    if (e.key === "ArrowRight") { e.preventDefault(); move(160); }
    if (e.key === "ArrowLeft") { e.preventDefault(); move(-160); }
  });

  new ResizeObserver(fill).observe(view);
}

/* ---------- The Writing Room ---------- */
const COLS = 30, MAX = 700;
const paper = $(".paper"), sheet = $(".sheet"), status = $("#status");
let text = "", active = false, bellRung = false;
const keyEls = {};

function wrap(t) {
  const lines = [];
  for (const para of t.split("\n")) {
    let line = "";
    for (let word of para.split(" ")) {
      while (word.length > COLS) { if (line) { lines.push(line); line = ""; } lines.push(word.slice(0, COLS)); word = word.slice(COLS); }
      if (!line) line = word;
      else if (line.length + 1 + word.length > COLS) { lines.push(line); line = word; }
      else line += " " + word;
    }
    lines.push(line);
  }
  return lines;
}

function render() {
  const lines = wrap(text);
  sheet.replaceChildren();
  if (!text) sheet.append(el("div", "ln ghost", "Start typing…"));
  lines.forEach((l, i) => {
    if (!text) return;
    const d = el("div", "ln", l);
    if (i === lines.length - 1) d.append(el("span", "caret"));
    sheet.append(d);
  });
  const vis = parseInt(getComputedStyle(paper).getPropertyValue("--lines")) || 8;
  sheet.style.setProperty("--off", Math.max(0, lines.length - vis));
  $("#begin").disabled = text.length > 0;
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
  const before = wrap(text);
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
  render();
  const after = wrap(text);
  if (after.length !== before.length) bellRung = false;
  if (k !== "Backspace" && !bellRung && after[after.length - 1].length >= COLS - 4) { bellRung = true; setTimeout(bell, 60); }
}

// On-screen keys, for phones and tablets.
const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm,."];
const deck = $(".deck");
const makeKey = (k, label, cls) => {
  const b = el("button", "key " + (cls || ""), label);
  b.type = "button"; b.tabIndex = -1;
  b.addEventListener("pointerdown", e => { e.preventDefault(); press(k, true); });
  keyEls[k] = b;
  return b;
};
rows.forEach(r => {
  const row = el("div", "krow");
  [...r].forEach(ch => row.append(makeKey(ch, ch.toUpperCase())));
  deck.append(row);
});
const last = el("div", "krow");
last.append(makeKey("Backspace", "⌫", "pill"), makeKey(" ", "space", "space"), makeKey("Enter", "return", "pill"));
deck.append(last);

new IntersectionObserver(([e]) => { active = e.isIntersecting; }, { threshold: 0.3 }).observe($("#write"));

document.addEventListener("keydown", e => {
  if (dialog.open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!(active || document.activeElement === paper)) return;
  // Leave the Writing Room's own buttons alone; drop focus from anything else (such as a letter just read).
  if (e.target.closest("#write button, #write a, input, textarea")) return;
  if (document.activeElement !== document.body && document.activeElement !== paper) document.activeElement.blur();
  if (e.key === "Backspace" || e.key === "Enter" || e.key.length === 1) {
    e.preventDefault();
    press(e.key, false);
  }
});

let beginIndex = 0;
$("#begin").onclick = () => {
  text = window.PROMPTS[beginIndex++ % window.PROMPTS.length];
  if (/\w$/.test(text)) text += " ";
  clack(true); render();
};

$("#sound").onclick = e => {
  soundOn = !soundOn;
  e.target.textContent = "Sound: " + (soundOn ? "on" : "off");
  e.target.setAttribute("aria-pressed", soundOn);
};

let sure = null;
$("#fresh").onclick = e => {
  if (text && !sure) {
    e.target.textContent = "Tap again to clear";
    sure = setTimeout(() => { sure = null; e.target.textContent = "New page"; }, 3000);
    return;
  }
  clearTimeout(sure); sure = null; e.target.textContent = "New page";
  text = ""; bellRung = false; status.textContent = ""; render();
};

// Tear off: draw the page onto a canvas and download it.
$("#tear").onclick = async () => {
  if (!text.trim()) { status.textContent = "Write a few words first."; return; }
  await Promise.all([document.fonts.load("34px Typer"), document.fonts.load("72px Script"), document.fonts.load("28px Garamond")]);
  const lines = wrap(text), LH = 52, W = 900, top = 300;
  const H = top + lines.length * LH + 300;
  const c = el("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#fffaf1"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#c9808a"; g.lineWidth = 3; g.strokeRect(36, 36, W - 72, H - 72);
  g.textAlign = "center"; g.fillStyle = "#8e3f4f";
  g.font = "26px Garamond"; g.fillText("THE MUSEUM OF", W / 2, 120);
  g.font = "84px Script"; g.fillText("Love Letters", W / 2, 215);
  g.textAlign = "left"; g.fillStyle = "#2d2a36"; g.font = "34px Typer";
  lines.forEach((l, i) => g.fillText(l, 90, top + i * LH));
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  g.font = "26px Garamond"; g.fillStyle = "#8e3f4f"; g.fillText("Written in the Writing Room · " + date, 90, H - 90);
  // A small stamp.
  g.save(); g.translate(W - 190, H - 200); g.rotate(-0.2);
  g.strokeStyle = "#9c4a58"; g.fillStyle = "#9c4a58"; g.lineWidth = 5;
  g.beginPath(); g.arc(0, 0, 72, 0, 7); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.stroke();
  g.textAlign = "center"; g.font = "20px Garamond";
  g.fillText("KEPT", 0, -14); g.fillText("WITH LOVE", 0, 12); g.fillText(String(new Date().getFullYear()), 0, 38);
  g.restore();
  const a = el("a");
  a.href = c.toDataURL("image/png");
  a.download = "love-letter.png";
  a.click();
  status.textContent = "Your letter has been torn off and saved.";
};

render();
