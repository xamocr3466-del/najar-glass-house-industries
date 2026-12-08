// app.js — Najar Glass House Industries (Customer Showcase)

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 1. Populate Store Links & Details from config.js
function initStoreLinks() {
  const defaultWaMsg = encodeURIComponent(
    `Assalamu Alaikum ${STORE_CONFIG.ownerName}, I visited the ${STORE_CONFIG.storeName} website and would like to enquire about glass/mirror products.`
  );
  const baseWaUrl = `https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${defaultWaMsg}`;

  const navWa = document.getElementById("nav-wa-link");
  const heroWa = document.getElementById("hero-wa-link");
  const navInsta = document.getElementById("nav-insta-link");
  const footerInsta = document.getElementById("footer-insta-link");
  const footerPhone = document.getElementById("footer-phone-link");
  const yearEl = document.getElementById("year");

  if (navWa) navWa.href = baseWaUrl;
  if (heroWa) heroWa.href = baseWaUrl;
  if (navInsta) navInsta.href = STORE_CONFIG.instagramUrl;
  if (footerInsta) footerInsta.href = STORE_CONFIG.instagramUrl;
  if (footerPhone) {
    footerPhone.href = `tel:+${STORE_CONFIG.whatsappNumber}`;
    footerPhone.textContent = STORE_CONFIG.displayPhone;
  }
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

// 2. 000 -> 100 Preloader + Smooth Scroll (Lenis)
function initPreloaderAndScroll() {
  const countEl = document.getElementById("preloader-count");
  const barEl = document.getElementById("preloader-bar");
  const preloaderEl = document.getElementById("preloader");

  const lenis = new Lenis({
    duration: 1.15,
    smoothWheel: true
  });

  function raf(time) {
    lenis.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);

  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  const counter = { val: 0 };
  gsap.to(counter, {
    val: 100,
    duration: 1.7,
    ease: "power2.inOut",
    onUpdate: () => {
      const v = Math.round(counter.val);
      if (countEl) countEl.textContent = String(v).padStart(3, "0");
      if (barEl) barEl.style.width = `${v}%`;
    },
    onComplete: () => {
      gsap.to(preloaderEl, {
        yPercent: -100,
        duration: 0.85,
        ease: "power3.inOut",
        onComplete: () => {
          if (preloaderEl) preloaderEl.style.display = "none";
        }
      });
    }
  });
}

// 3. Hero Interactive 3D Floating Glass & Mirror Panes (Responsive Desktop + Mobile/Tablet)
function initHero3D() {
  const canvas = document.getElementById("hero-canvas");
  if (!canvas || !window.THREE) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 8.5);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Lighting for crisp architectural glass specular highlights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
  scene.add(ambientLight);

  const iceLight = new THREE.PointLight(0x7dd3fc, 2.4, 25);
  iceLight.position.set(4, 3, 5);
  scene.add(iceLight);

  const warmRimLight = new THREE.PointLight(0xf59e0b, 1.3, 25);
  warmRimLight.position.set(-4, -3, 4);
  scene.add(warmRimLight);

  const group = new THREE.Group();
  scene.add(group);

  // Main Tinted Architectural Glass Sheet
  const mainGeo = new THREE.BoxGeometry(2.7, 3.7, 0.08);
  const mainMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.15,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05
  });
  const mainPane = new THREE.Mesh(mainGeo, mainMat);

  // Metallic Bevel Edge Wireframe
  const edgeGeo = new THREE.EdgesGeometry(mainGeo);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 });
  mainPane.add(new THREE.LineSegments(edgeGeo, edgeMat));
  group.add(mainPane);

  // Secondary Reflective Mirror Slab Behind
  const mirrorGeo = new THREE.BoxGeometry(2.2, 3.1, 0.06);
  const mirrorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.88
  });
  const mirrorPane = new THREE.Mesh(mirrorGeo, mirrorMat);
  mirrorPane.position.set(0.65, -0.35, -0.75);
  mirrorPane.rotation.y = -0.25;
  group.add(mirrorPane);

  // Cobalt Blue Accent Glass Strip
  const blueGeo = new THREE.BoxGeometry(1.4, 2.4, 0.07);
  const blueMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    transparent: true,
    opacity: 0.52,
    roughness: 0.1,
    metalness: 0.2
  });
  const bluePane = new THREE.Mesh(blueGeo, blueMat);
  bluePane.position.set(-0.75, 0.45, 0.55);
  bluePane.rotation.y = 0.2;
  group.add(bluePane);

  let baseY = 0;
  function updateHero3DLayout() {
    if (window.innerWidth > 900) {
      group.position.set(2.1, 0, 0);
      group.scale.set(1, 1, 1);
      baseY = 0;
    } else {
      group.position.set(0, -1.6, -1.6);
      group.scale.set(0.68, 0.68, 0.68);
      baseY = -1.6;
    }
  }
  updateHero3DLayout();

  let mouseX = 0;
  let mouseY = 0;
  window.addEventListener("mousemove", (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 0.7;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 0.5;
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    updateHero3DLayout();
  });

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    group.rotation.y += (mouseX + Math.sin(t * 0.6) * 0.18 - group.rotation.y) * 0.05;
    group.rotation.x += (-mouseY + Math.cos(t * 0.5) * 0.1 - group.rotation.x) * 0.05;
    group.position.y = baseY + Math.sin(t * 1.1) * 0.14;
    renderer.render(scene, camera);
  }
  animate();
}

// 4. Scroll-Driven 3D Window Frame + Glass + Glazing Beads Assembly
function initWindowAssembly3D() {
  const canvas = document.getElementById("window-canvas");
  if (!canvas || !window.THREE) return;

  const box = canvas.parentElement;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, box.clientWidth / box.clientHeight, 0.1, 100);
  camera.position.set(0, 0.3, 6.8);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(box.clientWidth, box.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const dirLight = new THREE.DirectionalLight(0x7dd3fc, 1.8);
  dirLight.position.set(3, 5, 5);
  scene.add(dirLight);

  const assembly = new THREE.Group();
  assembly.rotation.set(0.18, -0.38, 0);
  scene.add(assembly);

  // Outer Window Frame (4 bars)
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 0.35), frameMat);
  topBar.position.y = 1.65;
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 0.35), frameMat);
  botBar.position.y = -1.65;
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.52, 0.35), frameMat);
  leftBar.position.x = -1.49;
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.52, 0.35), frameMat);
  rightBar.position.x = 1.49;
  assembly.add(topBar, botBar, leftBar, rightBar);

  // Glass Pane (slides into frame on scroll)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.42,
    roughness: 0.06,
    metalness: 0.1
  });
  const glassPane = new THREE.Mesh(new THREE.BoxGeometry(2.74, 3.06, 0.06), glassMat);
  glassPane.position.z = 1.8;
  assembly.add(glassPane);

  // 4 Glazing Beads (snap onto edges on scroll)
  const beadMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.5 });
  const beadTop = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.1, 0.12), beadMat);
  beadTop.position.set(0, 2.3, 2.4);
  const beadBot = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.1, 0.12), beadMat);
  beadBot.position.set(0, -2.3, 2.4);
  const beadLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.06, 0.12), beadMat);
  beadLeft.position.set(-2.2, 0, 2.4);
  const beadRight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.06, 0.12), beadMat);
  beadRight.position.set(2.2, 0, 2.4);
  assembly.add(beadTop, beadBot, beadLeft, beadRight);

  // GSAP ScrollTrigger timeline
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: ".assembly-section",
      start: "top 75%",
      end: "bottom 55%",
      scrub: 1
    }
  });

  tl.to(glassPane.position, { z: 0, duration: 1 }, 0)
    .to(beadTop.position, { y: 1.48, z: 0.11, duration: 1 }, 0.35)
    .to(beadBot.position, { y: -1.48, z: 0.11, duration: 1 }, 0.35)
    .to(beadLeft.position, { x: -1.32, z: 0.11, duration: 1 }, 0.35)
    .to(beadRight.position, { x: 1.32, z: 0.11, duration: 1 }, 0.35)
    .to(assembly.rotation, { y: 0.25, duration: 1.35 }, 0);

  window.addEventListener("resize", () => {
    if (!box.clientWidth || !box.clientHeight) return;
    camera.aspect = box.clientWidth / box.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(box.clientWidth, box.clientHeight);
  });

  function renderLoop() {
    requestAnimationFrame(renderLoop);
    renderer.render(scene, camera);
  }
  renderLoop();
}

// 5. Load Categories & Products from Supabase (All + Shopkeeper-Created Categories Only)
let allProducts = [];
let categoriesMap = {};
let activeCategoryId = "all";

async function loadCatalog() {
  const tabsContainer = document.getElementById("category-tabs");
  const gridContainer = document.getElementById("products-grid");

  try {
    const [{ data: categories, error: catErr }, { data: products, error: prodErr }] = await Promise.all([
      supabaseClient.from("categories").select("*").order("created_at", { ascending: true }),
      supabaseClient.from("products").select("*").order("created_at", { ascending: false })
    ]);

    if (catErr) throw catErr;
    if (prodErr) throw prodErr;

    categoriesMap = {};
    (categories || []).forEach((c) => {
      categoriesMap[c.id] = c.name;
    });

    // Render permanent "All" tab + dynamic shopkeeper categories
    tabsContainer.innerHTML = `<button class="cat-tab active" data-category="all">All</button>`;
    (categories || []).forEach((cat) => {
      const btn = document.createElement("button");
      btn.className = "cat-tab";
      btn.dataset.category = cat.id;
      btn.textContent = cat.name;
      tabsContainer.appendChild(btn);
    });

    tabsContainer.querySelectorAll(".cat-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        tabsContainer.querySelectorAll(".cat-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeCategoryId = btn.dataset.category;
        renderProducts();
      });
    });

    allProducts = products || [];
    renderProducts();
  } catch (err) {
    console.error("Catalog load error:", err);
    gridContainer.innerHTML = `<div class="empty-state">Unable to load products right now. Please refresh or contact us on WhatsApp.</div>`;
  }
}

function renderProducts() {
  const gridContainer = document.getElementById("products-grid");
  const filtered =
    activeCategoryId === "all"
      ? allProducts
      : allProducts.filter((p) => p.category_id === activeCategoryId);

  if (!filtered.length) {
    gridContainer.innerHTML = `<div class="empty-state">No products added in this category yet.</div>`;
    return;
  }

  gridContainer.innerHTML = filtered
    .map((prod) => {
      const catName = categoriesMap[prod.category_id] || "Glass & Essentials";
      const hasName = prod.name && prod.name.trim().length > 0;
      const hasPrice = prod.price && prod.price.trim().length > 0;
      const hasDesc = prod.description && prod.description.trim().length > 0;

      const itemLabel = hasName ? prod.name.trim() : `${catName} item`;
      const waText = encodeURIComponent(
        `Assalamu Alaikum ${STORE_CONFIG.ownerName}, I saw this product on ${STORE_CONFIG.storeName} (${itemLabel} — Category: ${catName}) and want to know more details.`
      );
      const waLink = `https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${waText}`;

      const metaHtml =
        hasName || hasPrice || hasDesc
          ? `<div class="product-meta">
              ${
                hasName || hasPrice
                  ? `<div class="product-title-row">
                      ${hasName ? `<h3 class="product-name">${escapeHtml(prod.name)}</h3>` : `<span></span>`}
                      ${hasPrice ? `<span class="product-price">${escapeHtml(prod.price)}</span>` : ""}
                    </div>`
                  : ""
              }
              ${hasDesc ? `<p class="product-desc">${escapeHtml(prod.description)}</p>` : ""}
            </div>`
          : "";

      return `
        <article class="product-card">
          <div class="product-img-wrap">
            <span class="product-cat-pill">${escapeHtml(catName)}</span>
            <img src="${prod.image_url}" alt="${escapeHtml(itemLabel)}" loading="lazy" />
          </div>
          <div class="product-body">
            ${metaHtml}
            <a href="${waLink}" target="_blank" rel="noopener" class="wa-enquire-btn">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.52 3.48A11.86 11.86 0 0 0 12.07 0C5.49 0 .16 5.33.16 11.9c0 2.1.55 4.15 1.59 5.96L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.58 0 11.91-5.33 11.91-11.91 0-3.18-1.24-6.17-3.46-8.41zM12.07 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.76.98 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.89 7c0 5.46-4.44 9.89-9.88 9.89zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z"/>
              </svg>
              <span>Enquire on WhatsApp</span>
            </a>
          </div>
        </article>
      `;
    })
    .join("");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", () => {
  gsap.registerPlugin(ScrollTrigger);
  initStoreLinks();
  initPreloaderAndScroll();
  initHero3D();
  initWindowAssembly3D();
  loadCatalog();
});