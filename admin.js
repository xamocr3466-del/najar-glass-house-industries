// admin.js — Najar Glass House Industries (1–5 Images + Description Only)

let supabaseClient = null;
const loginBox = document.getElementById("admin-login-box");
const dashboard = document.getElementById("admin-dashboard");
const errorBox = document.getElementById("admin-error");
const userEmailLabel = document.getElementById("admin-user-email");
const googleBtn = document.getElementById("google-login-btn");

function showError(msg) {
  if (!errorBox) return;
  errorBox.textContent = msg;
  errorBox.style.display = "block";
}

function clearError() {
  if (!errorBox) return;
  errorBox.textContent = "";
  errorBox.style.display = "none";
}

function initSupabase() {
  if (!window.supabase) {
    showError("Supabase SDK failed to load. Check your internet connection and refresh.");
    return false;
  }
  if (typeof SUPABASE_URL === "undefined" || typeof SUPABASE_ANON_KEY === "undefined") {
    showError("config.js is missing or not loaded properly.");
    return false;
  }
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return true;
}

// 1. Google Sign-In
if (googleBtn) {
  googleBtn.addEventListener("click", async () => {
    clearError();
    if (!supabaseClient && !initSupabase()) return;

    const btnText = googleBtn.querySelector("span");
    const originalText = btnText ? btnText.textContent : "";
    googleBtn.disabled = true;
    if (btnText) btnText.textContent = "Connecting to Google...";

    try {
      const redirectUrl = window.location.origin + window.location.pathname;
      const { data, error } = await supabaseClient.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUrl,
          queryParams: { prompt: "select_account" }
        }
      });

      if (error) {
        showError("Sign-in error: " + error.message);
        googleBtn.disabled = false;
        if (btnText) btnText.textContent = originalText;
        return;
      }

      if (data && data.url) {
        window.location.assign(data.url);
      } else {
        showError("Google OAuth redirect failed. Verify Google Provider is enabled in Supabase.");
        googleBtn.disabled = false;
        if (btnText) btnText.textContent = originalText;
      }
    } catch (err) {
      showError("Unexpected error: " + (err.message || err));
      googleBtn.disabled = false;
      if (btnText) btnText.textContent = originalText;
    }
  });
}

// 2. Sign Out
const logoutBtn = document.getElementById("logout-btn");
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    if (supabaseClient) await supabaseClient.auth.signOut();
    window.location.reload();
  });
}

// 3. Check Auth Session & Verify Muzzamil's Google Account
async function checkAdminAccess() {
  if (!supabaseClient && !initSupabase()) return;

  const { data: { session }, error } = await supabaseClient.auth.getSession();
  if (error) {
    showError("Session error: " + error.message);
    return;
  }

  if (!session || !session.user) {
    loginBox.style.display = "block";
    dashboard.style.display = "none";
    return;
  }

  const email = (session.user.email || "").toLowerCase();
  const isAuthorized = STORE_CONFIG.allowedAdmins
    .map((e) => e.toLowerCase())
    .includes(email);

  if (!isAuthorized) {
    await supabaseClient.auth.signOut();
    loginBox.style.display = "block";
    dashboard.style.display = "none";
    showError(`Access denied for ${email}. Please sign in with MUZZAMIL MAQBOOL's authorized Google Account.`);
    return;
  }

  clearError();
  loginBox.style.display = "none";
  dashboard.style.display = "flex";
  userEmailLabel.textContent = `Signed in as ${email}`;

  await loadAdminProducts();
}

// 4. Image File Count Hint (1 to 5 Max)
const imagesInput = document.getElementById("prod-images-input");
const countHint = document.getElementById("image-count-hint");
if (imagesInput) {
  imagesInput.addEventListener("change", () => {
    const count = imagesInput.files ? imagesInput.files.length : 0;
    if (count > 5) {
      countHint.style.color = "#dc2626";
      countHint.textContent = `You selected ${count} photos. Maximum allowed is 5 photos.`;
    } else if (count >= 1) {
      countHint.style.color = "#0d3b43";
      countHint.textContent = `${count} photo${count > 1 ? "s" : ""} selected (ready to upload).`;
    } else {
      countHint.style.color = "#4b6368";
      countHint.textContent = "You can select up to 5 photos for this product.";
    }
  });
}

// 5. Upload Product (1 to 5 Images + Description Only)
document.getElementById("product-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("add-prod-btn");
  const files = imagesInput.files;
  const description = document.getElementById("prod-desc-input").value.trim();

  if (!files || files.length < 1) {
    alert("Please select at least 1 product photo.");
    return;
  }
  if (files.length > 5) {
    alert("You can upload a maximum of 5 photos per product.");
    return;
  }
  if (!description) {
    alert("Please enter the product description.");
    return;
  }

  btn.disabled = true;
  btn.textContent = `Uploading ${files.length} photo${files.length > 1 ? "s" : ""}...`;

  try {
    const uploadedUrls = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const ext = file.name.split(".").pop() || "jpg";
      const fileName = `${Date.now()}-${i}-${Math.random().toString(36).substring(2, 7)}.${ext}`;

      const { error: uploadErr } = await supabaseClient.storage
        .from("product-images")
        .upload(fileName, file, { cacheControl: "3600", upsert: false });

      if (uploadErr) throw uploadErr;

      const { data: publicUrlData } = supabaseClient.storage
        .from("product-images")
        .getPublicUrl(fileName);

      uploadedUrls.push(publicUrlData.publicUrl);
    }

    const { error: insertErr } = await supabaseClient.from("products").insert([
      {
        images: uploadedUrls,
        description: description
      }
    ]);

    if (insertErr) throw insertErr;

    document.getElementById("product-form").reset();
    countHint.textContent = "You can select up to 5 photos for this product.";
    await loadAdminProducts();
  } catch (err) {
    alert("Upload failed: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Publish Product to Store";
  }
});

// 6. Render & Delete Published Products
async function loadAdminProducts() {
  const container = document.getElementById("admin-products-list");
  const totalCount = document.getElementById("prod-total-count");

  const { data: products, error } = await supabaseClient
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    alert("Error loading products: " + error.message);
    return;
  }

  const list = products || [];
  if (totalCount) totalCount.textContent = list.length;

  if (!list.length) {
    container.innerHTML = `<p style="color: var(--ink-muted); font-size: 0.9rem;">No products published yet.</p>`;
    return;
  }

  container.innerHTML = list
    .map((p) => {
      const imgs = Array.isArray(p.images) ? p.images : [];
      const cover = imgs[0] || "";
      return `
        <div class="admin-prod-item">
          <img src="${cover}" alt="Product" loading="lazy" />
          <div class="admin-prod-footer">
            <div style="font-size: 0.75rem; font-weight: 700; color: var(--teal-mid);">${imgs.length} Photo${imgs.length > 1 ? "s" : ""}</div>
            <p class="admin-prod-desc">${escapeHtml(p.description)}</p>
            <button type="button" class="btn-outline-danger" style="width: 100%; padding: 0.4rem;" onclick="deleteProduct('${p.id}')">Remove Product</button>
          </div>
        </div>
      `;
    })
    .join("");
}

window.deleteProduct = async function (id) {
  const confirmed = confirm("Remove this product from the store?");
  if (!confirmed) return;

  const { error } = await supabaseClient.from("products").delete().eq("id", id);
  if (error) {
    alert("Error deleting product: " + error.message);
    return;
  }
  await loadAdminProducts();
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", () => {
  if (initSupabase()) {
    supabaseClient.auth.onAuthStateChange((_event, _session) => {
      checkAdminAccess();
    });
    checkAdminAccess();
  }
});