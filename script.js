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

for (const room of window.ROOMS) {
  const link = el("a", "", room.name);
  link.href = "#" + room.id;
  $("nav").append(link);

  const section = el("section", "room " + room.id);
  section.id = room.id;
  section.append(el("p", "numeral", "Room " + room.numeral), el("h2", "", room.name), el("p", "note", room.note));
  const wall = el("div", "wall");

  room.exhibits.forEach(x => {
    const n = ++seed;
    const button = el("button", "exhibit");
    button.type = "button";
    const frame = el("span", "frame"), art = el("span", "art");
    paint(art, x.photo, x.title, n);
    frame.append(art);
    const plaque = el("span", "plaque");
    plaque.append(el("strong", "", x.title), el("small", "", x.date));
    button.append(frame, plaque);
    button.onclick = () => {
      paint($("#d-art"), x.photo, x.title, n);
      $("#d-title").textContent = x.title;
      $("#d-meta").textContent = `${x.date} · ${x.medium}`;
      $("#d-story").textContent = x.story;
      dialog.showModal();
    };
    wall.append(button);
  });

  section.append(wall, el("div", "rope"));
  $("main").append(section);
}

dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

// Fade exhibits in as they scroll into view.
if ("IntersectionObserver" in window) {
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.remove("waiting"); seen.unobserve(e.target); }
  }), { threshold: 0.15 });
  document.querySelectorAll(".exhibit").forEach(n => { n.classList.add("waiting"); seen.observe(n); });
}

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
