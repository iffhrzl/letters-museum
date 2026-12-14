const $ = s => document.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

// Painted landscape shown until a real photo is added.
function paint(box, photo, title, seed) {
  box.style.backgroundImage = "";
  box.style.setProperty("--sun", 20 + (seed * 37) % 60 + "%");
  box.style.setProperty("--hue", (seed * 23) % 40 - 20 + "deg");
  box.classList.toggle("placeholder", !photo);
  if (photo) box.style.backgroundImage = `url("${photo}")`;
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", photo ? title : title + " (placeholder painting)");
}

const dialog = $("dialog");
let seed = 0;

const rows = [];

function open(x, n) {
  paint($("#d-art"), x.photo, x.title, n);
  $("#d-title").textContent = x.title;
  $("#d-meta").textContent = `${x.date} · ${x.medium}`;
  $("#d-story").textContent = x.story;
  dialog.showModal();
}

for (const room of window.ROOMS) {
  const link = el("a", "", room.name);
  link.href = "#" + room.id;
  $("body > nav").append(link);

  const section = el("section", "room screen");
  section.id = room.id;
  const heading = el("div", "heading");
  heading.append(el("p", "numeral", "Room " + room.numeral), el("h2", "", room.name), el("p", "note", room.note));

  const view = el("div", "view"), track = el("div", "track");
  const originals = room.exhibits.map(x => {
    const n = ++seed;
    const button = el("button", "exhibit");
    button.type = "button";
    const frame = el("span", "frame"), art = el("span", "art");
    paint(art, x.photo, x.title, n);
    frame.append(art);
    const plaque = el("span", "plaque");
    plaque.append(el("strong", "", x.title), el("small", "", x.date));
    button.append(frame, plaque);
    button.onclick = () => open(x, n);
    track.append(button);
    return button;
  });
  view.append(track);
  section.append(heading, view, el("p", "hint", "Drag or swipe sideways · scroll down for more"));
  $("main").append(section);
  rows.push(setUpRow(view, track, heading, originals, room, seed - room.exhibits.length));
}

// An endless sideways row: copies of the frames are added, and the offset wraps around.
function setUpRow(view, track, heading, originals, room, firstSeed) {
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
      copy.onclick = () => open(room.exhibits[i], firstSeed + i + 1);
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
  // A drag should not open a story.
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
  return { view };
}

dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

// Gift shop: draw a ticket stub and download it.
$("#save").onclick = async () => {
  await Promise.all([document.fonts.load("96px Script"), document.fonts.load("36px Garamond")]);
  const c = el("canvas");
  c.width = 1200; c.height = 600;
  const g = c.getContext("2d");
  g.fillStyle = "#f1e6cc"; g.fillRect(0, 0, 1200, 600);
  g.strokeStyle = "#8a6a2f"; g.lineWidth = 6; g.strokeRect(30, 30, 1140, 540);
  g.lineWidth = 2; g.strokeRect(46, 46, 1108, 508);
  g.fillStyle = "#3b1712"; g.textAlign = "center";
  g.font = "36px Garamond"; g.fillText("ADMIT ONE", 600, 130);
  g.font = "96px Script"; g.fillText("The Museum of My Year", 600, 270, 1040);
  g.font = "44px Garamond";
  g.fillText($("#visitor").value.trim() || "An honoured guest", 600, 390, 1040);
  g.font = "30px Garamond"; g.fillText("Iffah Rezali · 2026", 600, 490);
  const a = el("a");
  a.href = c.toDataURL("image/png");
  a.download = "museum-stub.png";
  a.click();
  $("#status").textContent = "Your stub has been downloaded.";
};
