// app.js — Najar Glass House Industries (Editorial Storefront + Our Work Lightbox)

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 1. Populate Slide-Out Drawer Links & Store Details
function initDrawerAndLinks() {
  const defaultWaMsg = encodeURIComponent(
    `Assalamu Alaikum ${STORE_CONFIG.ownerName}, I visited the${STORE_CONFIG.storeName} website and would like to enquire about your glass and mirror products.`
  );
  const baseWaUrl = `https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${defaultWaMsg}`;  const storeIg = document.getElementById("drawer-store-ig"); const storeIgText = document.getElementById("drawer-store-ig-text"); const ownerIg = document.getElementById("drawer-owner-ig"); const ownerIgText = document.getElementById("drawer-owner-ig-text"); const phoneLink = document.getElementById("drawer-phone-link"); const phoneText = document.getElementById("drawer-phone-text"); const waLink = document.getElementById("drawer-wa-link"); const waText = document.getElementById("drawer-wa-text");  if (storeIg) storeIg.href = STORE_CONFIG.storeInstagramUrl; if (storeIgText) storeIgText.textContent = STORE_CONFIG.storeInstagramHandle; if (ownerIg) ownerIg.href = STORE_CONFIG.ownerInstagramUrl; if (ownerIgText) ownerIgText.textContent = STORE_CONFIG.ownerInstagramHandle; if (phoneLink) phoneLink.href = `tel:+${STORE_CONFIG.whatsappNumber}`;
  if (phoneText) phoneText.textContent = STORE_CONFIG.displayPhone;
  if (waLink) waLink.href = baseWaUrl;
  if (waText) waText.textContent = `Chat on WhatsApp (${STORE_CONFIG.displayPhone})`;

  const openBtn = document.getElementById("menu-open-btn");
  const closeBtn = document.getElementById("menu-close-btn");
  const drawer = document.getElementById("slide-drawer");
  const backdrop = document.getElementById("drawer-backdrop");

  function openDrawer() {
    drawer.classList.add("open");
    backdrop.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
  }

  function closeDrawer() {
    drawer.classList.remove("open");
    backdrop.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
  }

  if (openBtn) openBtn.addEventListener("click", openDrawer);
  if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
  if (backdrop) backdrop.addEventListener("click", closeDrawer);

  document.querySelectorAll(".accordion-trigger").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const item = trigger.parentElement;
      const wasActive = item.classList.contains("active");
      document.querySelectorAll(".accordion-item").forEach((el) => el.classList.remove("active"));
      if (!wasActive) {
        item.classList.add("active");
      }
    });
  });
}

// Helper: Make the first line (Product Name) bold
function formatProductDescription(rawDesc) {
  const text = String(rawDesc || "").trim();
  if (!text) return "";
  const lines = text.split(/\r?\n/);
  const firstLine = escapeHtml(lines[0].trim());
  const restLines = lines.slice(1).join("\n").trim();

  if (!restLines) {
    return `<strong class="product-title-line">${firstLine}</strong>`;
  }
  return `<strong class="product-title-line">${firstLine}</strong>\n${escapeHtml(restLines)}`;
}

// 2. Load Continuous Product Feed from Supabase
let allProducts = [];

async function loadProductsFeed() {
  const feedContainer = document.getElementById("products-feed");

  try {
    const { data, error } = await supabaseClient
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    allProducts = data || [];

    if (!allProducts.length) {
      feedContainer.innerHTML = `<div class="feed-loading">New glass and mirror designs are being added soon. Tap the top-right menu to contact us on WhatsApp!</div>`;
      return;
    }

    feedContainer.innerHTML = allProducts
      .map((prod, idx) => {
        const imgs = Array.isArray(prod.images) && prod.images.length ? prod.images : [];
        const coverImg = imgs[0] || "";
        const countBadge =
          imgs.length > 1
            ? `<span class="photo-count-badge">${imgs.length} Photos • Tap to View</span>`
            : `<span class="photo-count-badge">Tap to View &amp; Enquire</span>`;

        return `
          <article class="feed-card">
            <button type="button" class="feed-img-btn" onclick="openProductModal(${idx})">
              <img src="${coverImg}" alt="Najar Glass House Product" loading="lazy" />
              ${countBadge}
            </button>
            <div class="feed-card-body">
              <p class="feed-desc">${formatProductDescription(prod.description)}</p>
              <button type="button" class="feed-open-btn" onclick="openProductModal(${idx})">
                View Product &amp; Enquire on WhatsApp
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  } catch (err) {
    console.error("Feed load error:", err);
    feedContainer.innerHTML = `<div class="feed-loading">Unable to load products right now. Please refresh the page or reach us via the top menu.</div>`;
  }
}

// 3. Product Detail Popup Modal (1–5 Photos + Description + Direct WhatsApp Link)
window.openProductModal = function (index) {
  const prod = allProducts[index];
  if (!prod) return;

  const modal = document.getElementById("product-modal");
  const mainImg = document.getElementById("modal-main-img");
  const thumbsWrap = document.getElementById("modal-thumbs");
  const descEl = document.getElementById("modal-description");
  const waBtn = document.getElementById("modal-wa-btn");

  const imgs = Array.isArray(prod.images) && prod.images.length ? prod.images : [];
  mainImg.src = imgs[0] || "";
  descEl.innerHTML = formatProductDescription(prod.description);

  if (imgs.length > 1) {
    thumbsWrap.innerHTML = imgs
      .map(
        (url, i) => `
        <button type="button" class="modal-thumb-btn ${i === 0 ? "active" : ""}" onclick="selectModalPhoto('${url}', this)">
          <img src="${url}" alt="Photo ${i + 1}" />
        </button>
      `
      )
      .join("");
  } else {
    thumbsWrap.innerHTML = "";
  }

  const firstLineTitle = (prod.description || "").split(/\r?\n/)[0].trim();
  const waText = encodeURIComponent(
    `Assalamu Alaikum ${STORE_CONFIG.ownerName}, I saw "${firstLineTitle}" on ${STORE_CONFIG.storeName}.\nPhoto:${imgs[0] || ""}\nPlease share price and availability.`
  );
  waBtn.href = `https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${waText}`;

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
};

window.selectModalPhoto = function (url, btnEl) {
  document.getElementById("modal-main-img").src = url;
  document.querySelectorAll(".modal-thumb-btn").forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
};

function closeProductModal() {
  const modal = document.getElementById("product-modal");
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

// 4. Load "Our Work" Installation Gallery + Lightbox with Left/Right Slider
let workPhotos = [];
let currentWorkIndex = 0;

async function loadOurWorkGallery() {
  const grid = document.getElementById("work-gallery-grid");
  if (!grid) return;

  try {
    const { data, error } = await supabaseClient
      .from("our_work")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    workPhotos = data || [];

    if (!workPhotos.length) {
      grid.innerHTML = `<div class="work-loading">Installation photos coming soon. Visit us at Madwan Prang, Sonawari, Kashmir!</div>`;
      return;
    }

    grid.innerHTML = workPhotos
      .map(
        (item, idx) => `
        <button type="button" class="work-photo-card" onclick="openWorkLightbox(${idx})">
          <img src="${item.image_url}" alt="Najar Glass House Window Work ${idx + 1}" loading="lazy" />
        </button>
      `
      )
      .join("");
  } catch (err) {
    console.error("Our work load error:", err);
    grid.innerHTML = `<div class="work-loading">Unable to load work photos right now.</div>`;
  }
}

window.openWorkLightbox = function (index) {
  if (!workPhotos.length) return;
  currentWorkIndex = index;
  updateWorkLightboxView();

  const lb = document.getElementById("work-lightbox");
  lb.classList.add("open");
  lb.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
};

function updateWorkLightboxView() {
  const imgEl = document.getElementById("work-lb-img");
  const counterEl = document.getElementById("work-lb-counter");
  const prevBtn = document.getElementById("work-lb-prev");
  const nextBtn = document.getElementById("work-lb-next");

  const currentItem = workPhotos[currentWorkIndex];
  if (!currentItem) return;

  imgEl.src = currentItem.image_url;
  counterEl.textContent = `${currentWorkIndex + 1} /${workPhotos.length}`;

  const showArrows = workPhotos.length > 1;
  prevBtn.style.display = showArrows ? "grid" : "none";
  nextBtn.style.display = showArrows ? "grid" : "none";
}

function showPrevWorkPhoto() {
  if (!workPhotos.length) return;
  currentWorkIndex = (currentWorkIndex - 1 + workPhotos.length) % workPhotos.length;
  updateWorkLightboxView();
}

function showNextWorkPhoto() {
  if (!workPhotos.length) return;
  currentWorkIndex = (currentWorkIndex + 1) % workPhotos.length;
  updateWorkLightboxView();
}

function closeWorkLightbox() {
  const lb = document.getElementById("work-lightbox");
  lb.classList.remove("open");
  lb.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", () => {
  initDrawerAndLinks();
  loadProductsFeed();
  loadOurWorkGallery();

  const modalClose = document.getElementById("modal-close-btn");
  const modalBackdrop = document.getElementById("modal-backdrop");
  if (modalClose) modalClose.addEventListener("click", closeProductModal);
  if (modalBackdrop) modalBackdrop.addEventListener("click", closeProductModal);

  // Lightbox controls (click, keyboard arrows, and mobile touch swipe)
  const lbClose = document.getElementById("work-lb-close");
  const lbBackdrop = document.getElementById("work-lb-backdrop");
  const lbPrev = document.getElementById("work-lb-prev");
  const lbNext = document.getElementById("work-lb-next");
  const lbStage = document.querySelector(".work-lb-stage");

  if (lbClose) lbClose.addEventListener("click", closeWorkLightbox);
  if (lbBackdrop) lbBackdrop.addEventListener("click", closeWorkLightbox);
  if (lbPrev) lbPrev.addEventListener("click", showPrevWorkPhoto);
  if (lbNext) lbNext.addEventListener("click", showNextWorkPhoto);

  document.addEventListener("keydown", (e) => {
    const lb = document.getElementById("work-lightbox");
    if (!lb || !lb.classList.contains("open")) return;
    if (e.key === "ArrowLeft") showPrevWorkPhoto();
    if (e.key === "ArrowRight") showNextWorkPhoto();
    if (e.key === "Escape") closeWorkLightbox();
  });

  if (lbStage) {
    let touchStartX = 0;
    lbStage.addEventListener("touchstart", (e) => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });
    lbStage.addEventListener("touchend", (e) => {
      const diff = e.changedTouches[0].screenX - touchStartX;
      if (Math.abs(diff) > 45) {
        if (diff > 0) showPrevWorkPhoto();
        else showNextWorkPhoto();
      }
    }, { passive: true });
  }
});