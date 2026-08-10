const itemListEl = document.getElementById("itemList");
const emptyStateEl = document.getElementById("emptyState");
const itemCountEl = document.getElementById("itemCount");
const addBtn = document.getElementById("addBtn");
const spinBtn = document.getElementById("spinBtn");
const toastEl = document.getElementById("toast");

function scrapeProductInfo(overrideImage) {
  function getMeta(selectors) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const content = el.getAttribute("content") || el.src;
        if (content) return content.trim();
      }
    }
    return null;
  }
  const title =
    getMeta(['meta[property="og:title"]', 'meta[name="twitter:title"]']) ||
    document.title ||
    "Untitled item";
  let image =
    overrideImage ||
    getMeta(['meta[property="og:image"]', 'meta[name="twitter:image"]']);
  if (!image) {
    let best = null;
    let bestArea = 0;
    document.querySelectorAll("img").forEach((img) => {
      const area =
        (img.naturalWidth || img.width || 0) *
        (img.naturalHeight || img.height || 0);
      if (area > bestArea && img.src) {
        bestArea = area;
        best = img.src;
      }
    });
    image = best || "";
  }
  let price = getMeta([
    'meta[itemprop="price"]',
    'meta[property="product:price:amount"]',
    'meta[property="og:price:amount"]',
  ]);
  if (price) {
    if (!/[$£€]/.test(price)) price = "$" + price;
  } else {
    const bodyText = document.body ? document.body.innerText : "";
    const match = bodyText.match(/[$£€]\s?\d{1,3}(?:[,.]\d{3})*(?:\.\d{2})?/);
    price = match ? match[0].trim() : "N/A";
  }
  const brand =
    getMeta(['meta[property="og:site_name"]']) ||
    location.hostname.replace("www.", "").split(".")[0];
  return {
    title: title.slice(0, 120),
    image,
    price,
    brand,
    link: location.href,
  };
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  setTimeout(() => toastEl.classList.add("hidden"), 1800);
}

async function getItems() {
  const { wishlistItems = [] } = await chrome.storage.local.get(
    "wishlistItems"
  );
  return wishlistItems;
}

async function setItems(items) {
  await chrome.storage.local.set({ wishlistItems: items });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

async function render() {
  const items = await getItems();
  itemCountEl.textContent = `${items.length} item${items.length === 1 ? "" : "s"}`;
  spinBtn.disabled = items.length === 0;

  if (items.length === 0) {
    itemListEl.innerHTML = "";
    emptyStateEl.classList.remove("hidden");
    return;
  }
  emptyStateEl.classList.add("hidden");

  itemListEl.innerHTML = items
    .slice()
    .reverse()
    .map(
      (item) => `
      <li class="item-card" data-id="${item.id}">
        <img class="item-thumb" src="${item.image || ""}" onerror="this.style.visibility='hidden'" />
        <div class="item-meta">
          <div class="item-title">${escapeHtml(item.title)}</div>
          <div class="item-sub">
            <span class="item-price">${escapeHtml(item.price)}</span>
            <span>${escapeHtml(item.brand)}</span>
          </div>
        </div>
        <button class="remove-btn" data-id="${item.id}" title="Remove">×</button>
      </li>`
    )
    .join("");
}

itemListEl.addEventListener("click", async (e) => {
  const btn = e.target.closest(".remove-btn");
  if (!btn) return;
  const id = btn.dataset.id;
  const items = await getItems();
  await setItems(items.filter((i) => i.id !== id));
  render();
});

addBtn.addEventListener("click", async () => {
  addBtn.disabled = true;
  addBtn.textContent = "Adding…";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id || !/^https?:/.test(tab.url || "")) {
      showToast("Can't add this page");
      return;
    }
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: scrapeProductInfo,
      args: [null],
    });
    const item = results && results[0] && results[0].result;
    if (!item) {
      showToast("Couldn't read this page");
      return;
    }
    const items = await getItems();
    items.push({
      ...item,
      id: Date.now().toString(36) + Math.random().toString(36).slice(2),
      dateAdded: Date.now(),
    });
    await setItems(items);
    showToast("Added to wishlist ✓");
    render();
  } catch (err) {
    console.error(err);
    showToast("Couldn't add this page");
  } finally {
    addBtn.disabled = false;
    addBtn.textContent = "+ Add This Page";
  }
});

spinBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("wheel.html") });
});

render();
