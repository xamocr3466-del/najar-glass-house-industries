// admin.js — Najar Glass House Industries (Muzzamil Maqbool's Admin Panel)

let supabaseClient = null;
const loginBox = document.getElementById("admin-login-box");
const dashboard = document.getElementById("admin-dashboard");
const errorBox = document.getElementById("admin-error");
const userEmailLabel = document.getElementById("admin-user-email");
const googleBtn = document.getElementById("google-login-btn");

let categoriesList = [];
let categoriesLookup = {};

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
    showError("Supabase library failed to load. Check your internet connection and refresh.");
    return false;
  }
  if (typeof SUPABASE_URL === "undefined" || typeof SUPABASE_ANON_KEY === "undefined") {
    showError("config.js is missing or not loaded properly.");
    return false;
  }
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return true;
}

// 1. Google Sign-In Trigger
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
          queryParams: {
            prompt: "select_account"
          }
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
        showError("No redirect URL returned from Supabase. Verify Google Provider is enabled in Supabase.");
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

// 3. Check Auth Session & Verify Allowed Google Accounts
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

  await loadAdminData();
}

// 4. Load Categories & Products
async function loadAdminData() {
  const [{ data: cats, error: catErr }, { data: prods, error: prodErr }] = await Promise.all([
    supabaseClient.from("categories").select("*").order("created_at", { ascending: true }),
    supabaseClient.from("products").select("*").order("created_at", { ascending: false })
  ]);

  if (catErr) {
    alert("Error loading categories: " + catErr.message);
    return;
  }
  if (prodErr) {
    alert("Error loading products: " + prodErr.message);
    return;
  }

  categoriesList = cats || [];
  categoriesLookup = {};
  categoriesList.forEach((c) => {
    categoriesLookup[c.id] = c.name;
  });

  renderAdminCategories();
  renderAdminProducts(prods || []);
}

function renderAdminCategories() {
  const pillContainer = document.getElementById("admin-categories-list");
  const selectEl = document.getElementById("prod-category-select");

  if (!categoriesList.length) {
    pillContainer.innerHTML = `<span style="color:var(--text-muted); font-size:0.85rem;">No categories created yet. Add one above.</span>`;
  } else {
    pillContainer.innerHTML = categoriesList
      .map(
        (c) => `
        <span class="admin-cat-pill">
          <span>${escapeHtml(c.name)}</span>
          <button type="button" class="del-btn" title="Delete Category" onclick="deleteCategory('${c.id}', '${escapeHtml(c.name)}')">&times;</button>
        </span>
      `
      )
      .join("");
  }

  selectEl.innerHTML = `<option value="">-- Choose a category --</option>` +
    categoriesList
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
      .join("");
}

// 5. Create Category
document.getElementById("category-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("cat-name-input");
  const name = input.value.trim();
  if (!name) return;

  const { error } = await supabaseClient.from("categories").insert([{ name }]);
  if (error) {
    alert("Could not add category: " + error.message);
    return;
  }

  input.value = "";
  await loadAdminData();
});

// 6. Delete Category
window.deleteCategory = async function (id, name) {
  const confirmed = confirm(`Delete category "${name}"? All products inside this category will also be removed.`);
  if (!confirmed) return;

  const { error } = await supabaseClient.from("categories").delete().eq("id", id);
  if (error) {
    alert("Could not delete category: " + error.message);
    return;
  }
  await loadAdminData();
};

// 7. Add Product (Only Category + 1 Image Required)
document.getElementById("product-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("add-prod-btn");
  const categoryId = document.getElementById("prod-category-select").value;
  const fileInput = document.getElementById("prod-image-input");
  const name = document.getElementById("prod-name-input").value.trim();
  const price = document.getElementById("prod-price-input").value.trim();
  const description = document.getElementById("prod-desc-input").value.trim();

  if (!categoryId) {
    alert("Please select a category.");
    return;
  }
  if (!fileInput.files || !fileInput.files[0]) {
    alert("Please select 1 product image.");
    return;
  }

  const file = fileInput.files[0];
  const ext = file.name.split(".").pop() || "jpg";
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;

  btn.disabled = true;
  btn.textContent = "Uploading...";

  try {
    const { error: uploadErr } = await supabaseClient.storage
      .from("product-images")
      .upload(fileName, file, { cacheControl: "3600", upsert: false });

    if (uploadErr) throw uploadErr;

    const { data: publicUrlData } = supabaseClient.storage
      .from("product-images")
      .getPublicUrl(fileName);

    const imageUrl = publicUrlData.publicUrl;

    const { error: insertErr } = await supabaseClient.from("products").insert([
      {
        category_id: categoryId,
        image_url: imageUrl,
        name: name || null,
        price: price || null,
        description: description || null
      }
    ]);

    if (insertErr) throw insertErr;

    document.getElementById("product-form").reset();
    await loadAdminData();
  } catch (err) {
    alert("Upload failed: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Upload Product";
  }
});

// 8. Render & Delete Products
function renderAdminProducts(products) {
  const container = document.getElementById("admin-products-list");
  if (!products.length) {
    container.innerHTML = `<p style="color:var(--text-muted); font-size:0.9rem;">No products uploaded yet.</p>`;
    return;
  }

  container.innerHTML = products
    .map((p) => {
      const catName = categoriesLookup[p.category_id] || "Uncategorized";
      const label = p.name ? escapeHtml(p.name) : `<span style="color:var(--text-muted);">(No name)</span>`;
      return `
        <div class="admin-prod-item">
          <img src="${p.image_url}" alt="Product" loading="lazy" />
          <div class="admin-prod-footer">
            <div style="overflow:hidden;">
              <div style="font-size:0.75rem; color:var(--accent-ice);">${escapeHtml(catName)}</div>
              <div style="font-size:0.88rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${label}</div>
            </div>
            <button type="button" class="del-btn" style="padding:0.35rem 0.6rem; border:1px solid rgba(239,68,68,0.35); border-radius:8px; font-size:0.78rem;" onclick="deleteProduct('${p.id}', '${p.image_url}')">Remove</button>
          </div>
        </div>
      `;
    })
    .join("");
}

window.deleteProduct = async function (id, imageUrl) {
  const confirmed = confirm("Remove this product from the store?");
  if (!confirmed) return;

  const { error } = await supabaseClient.from("products").delete().eq("id", id);
  if (error) {
    alert("Error deleting product: " + error.message);
    return;
  }

  try {
    const fileName = imageUrl.split("/product-images/")[1];
    if (fileName) {
      await supabaseClient.storage.from("product-images").remove([fileName]);
    }
  } catch (_) {}

  await loadAdminData();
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