// ---------- Injected page-scraping function ----------
// NOTE: this function is serialized and run inside the target page,
// so it cannot reference anything outside its own body.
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

// ---------- Context menus ----------
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "add-page",
    title: "Add this page to Money Wheel",
    contexts: ["page", "selection", "link"],
  });
  chrome.contextMenus.create({
    id: "add-image",
    title: "Add this image to Money Wheel",
    contexts: ["image"],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || !tab.id) return;
  const overrideImage = info.menuItemId === "add-image" ? info.srcUrl : null;

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: scrapeProductInfo,
      args: [overrideImage || null],
    });
    const item = results && results[0] && results[0].result;
    if (!item) return;
    await saveItem(item);
    chrome.action.setBadgeBackgroundColor({ color: "#10A37F" });
    chrome.action.setBadgeText({ text: "✓", tabId: tab.id });
    setTimeout(() => {
      chrome.action.setBadgeText({ text: "", tabId: tab.id });
    }, 1500);
  } catch (e) {
    console.error("Money Wheel scrape failed:", e);
  }
});

async function saveItem(item) {
  const { wishlistItems = [] } = await chrome.storage.local.get(
    "wishlistItems"
  );
  wishlistItems.push({
    ...item,
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    dateAdded: Date.now(),
  });
  await chrome.storage.local.set({ wishlistItems });
}
