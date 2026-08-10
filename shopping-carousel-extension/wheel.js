const wheelEl = document.getElementById("wheel");
const hubEl = document.getElementById("hub");
const emptyMsgEl = document.getElementById("emptyMsg");
const backBtn = document.getElementById("backBtn");
const canvas = document.getElementById("confettiCanvas");
const ctx = canvas.getContext("2d");

const modal = document.getElementById("resultModal");
const modalMsg = document.getElementById("modalMsg");
const modalImg = document.getElementById("modalImg");
const modalTitle = document.getElementById("modalTitle");
const modalPrice = document.getElementById("modalPrice");
const modalBrand = document.getElementById("modalBrand");
const modalLink = document.getElementById("modalLink");
const modalRemove = document.getElementById("modalRemove");
const modalClose = document.getElementById("modalClose");

const MESSAGES = [
  "The wheel has spoken ✨",
  "You deserve this one 💚",
  "Consider it a sign 🎯",
  "This one's calling your name 📣",
  "Treat yourself, you earned it 🌟",
  "Your wallet says... go for it 💸",
  "Destiny picked this for you 🔮",
];

let items = [];
let currentRotation = 0;
let spinning = false;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

async function loadItems() {
  const { wishlistItems = [] } = await chrome.storage.local.get(
    "wishlistItems"
  );
  items = wishlistItems;
}

function buildWheel() {
  wheelEl.innerHTML = "";
  const n = items.length;

  if (n === 0) {
    emptyMsgEl.classList.remove("hidden");
    hubEl.classList.add("disabled");
    wheelEl.style.background = "#F3F3F1";
    return;
  }
  emptyMsgEl.classList.add("hidden");
  hubEl.classList.remove("disabled");

  const anglePer = 360 / n;
  const colorsA = ["#E9F7F2", "#FFFFFF"];

  // Build conic-gradient background for alternating slice colors
  let gradientStops = [];
  for (let i = 0; i < n; i++) {
    const start = i * anglePer;
    const end = start + anglePer;
    const color = colorsA[i % 2];
    gradientStops.push(`${color} ${start}deg ${end}deg`);
  }
  wheelEl.style.background = `conic-gradient(from 0deg, ${gradientStops.join(",")})`;

  const radiusPercent = 37; // distance from center for thumbnails, in % of wheel size

  items.forEach((item, i) => {
    const midAngle = i * anglePer + anglePer / 2;
    const rad = (midAngle - 90) * (Math.PI / 180); // -90 so 0deg = top
    const x = 50 + radiusPercent * Math.cos(rad);
    const y = 50 + radiusPercent * Math.sin(rad);

    const el = document.createElement("div");
    el.className = "slice-item";
    el.style.left = `${x}%`;
    el.style.top = `${y}%`;
    el.title = item.title;

    const img = document.createElement("img");
    img.src = item.image || "";
    img.onerror = () => {
      img.style.display = "none";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
      el.style.fontSize = "10px";
      el.textContent = "🛍️";
    };
    el.appendChild(img);
    wheelEl.appendChild(el);
  });
}

function spin() {
  if (spinning || items.length === 0) return;
  spinning = true;
  hubEl.classList.add("disabled");

  const n = items.length;
  const anglePer = 360 / n;
  const idx = Math.floor(Math.random() * n);

  // angle of this slice's center, measured clockwise from top (0deg)
  const sliceCenterAngle = idx * anglePer + anglePer / 2;

  // small random jitter within slice so it doesn't always land dead-center
  const jitter = (Math.random() - 0.5) * anglePer * 0.6;

  // rotation needed so that sliceCenterAngle ends up at top (pointer)
  const targetOffset = (360 - sliceCenterAngle - jitter) % 360;

  const fullSpins = 6 + Math.floor(Math.random() * 3); // 6-8 spins
  const newRotation =
    currentRotation - (currentRotation % 360) + fullSpins * 360 + targetOffset;

  currentRotation = newRotation;

  wheelEl.style.transition =
    "transform 4.2s cubic-bezier(0.15, 0.85, 0.15, 1)";
  wheelEl.style.transform = `rotate(${currentRotation}deg)`;

  const onEnd = () => {
    wheelEl.removeEventListener("transitionend", onEnd);
    spinning = false;
    hubEl.classList.remove("disabled");
    showResult(items[idx]);
    launchConfetti();
  };
  wheelEl.addEventListener("transitionend", onEnd);
}

hubEl.addEventListener("click", spin);

// ---------- Result modal ----------
function showResult(item) {
  modalMsg.textContent = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
  modalImg.src = item.image || "";
  modalImg.onerror = () => (modalImg.style.visibility = "hidden");
  modalImg.style.visibility = "visible";
  modalTitle.textContent = item.title;
  modalPrice.textContent = item.price;
  modalBrand.textContent = item.brand;
  modalLink.href = item.link;
  modal.dataset.itemId = item.id;
  modal.classList.remove("hidden");
}

modalClose.addEventListener("click", () => {
  modal.classList.add("hidden");
});

modalRemove.addEventListener("click", async () => {
  const id = modal.dataset.itemId;
  items = items.filter((i) => i.id !== id);
  await chrome.storage.local.set({ wishlistItems: items });
  modal.classList.add("hidden");
  currentRotation = 0;
  wheelEl.style.transition = "none";
  wheelEl.style.transform = "rotate(0deg)";
  buildWheel();
});

backBtn.addEventListener("click", () => window.close());

// ---------- Confetti (vanilla canvas, no external deps) ----------
function launchConfetti() {
  const colors = ["#10A37F", "#F4B400", "#4A90D9", "#E85D75", "#7C5CE0"];
  const particles = [];
  const count = 160;

  for (let i = 0; i < count; i++) {
    particles.push({
      x: canvas.width / 2 + (Math.random() - 0.5) * 120,
      y: canvas.height * 0.32,
      vx: (Math.random() - 0.5) * 12,
      vy: Math.random() * -12 - 4,
      size: Math.random() * 7 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 12,
      gravity: 0.32 + Math.random() * 0.1,
      drag: 0.995,
      life: 0,
      maxLife: 130 + Math.random() * 40,
    });
  }

  function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;

    particles.forEach((p) => {
      if (p.life > p.maxLife) return;
      alive = true;
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotSpeed;
      p.life++;

      const fadeStart = p.maxLife * 0.75;
      const opacity =
        p.life > fadeStart
          ? Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart))
          : 1;

      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    });

    if (alive) {
      requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(frame);
}

// ---------- init ----------
(async function init() {
  await loadItems();
  buildWheel();
})();

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.wishlistItems && modal.classList.contains("hidden")) {
    loadItems().then(() => {
      currentRotation = 0;
      wheelEl.style.transition = "none";
      wheelEl.style.transform = "rotate(0deg)";
      buildWheel();
    });
  }
});
