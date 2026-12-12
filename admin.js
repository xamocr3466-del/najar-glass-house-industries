// admin.js — Najar Glass House Industries (Products + Unlimited "Our Work" Photos)

let supabaseClient = null;
const loginBox = document.getElementById("admin-login-box");
const dashboard = document.getElementById("admin-dashboard");
const errorBox = document.getElementById("admin-error");
const userEmailLabel = document.getElementById("admin-user-email");
const googleBtn = document.getElementById("google-login-btn");

let publishedProducts = [];
let editingProductId = null;
let editingExistingUrls = [];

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

  await Promise.all([loadAdminProducts(), loadAdminWorkPhotos()]);
}

// Helper: Upload array of File objects to Supabase Storage
async function uploadFilesToStorage(fileList, folderPrefix = "") {
  const uploadedUrls = [];
  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    const ext = file.name.split(".").pop() || "jpg";
    const fileName = `${folderPrefix}${Date.now()}-${i}-${Math.random().toString(36).substring(2, 7)}.${ext}`;

    const { error: uploadErr } = await supabaseClient.storage
      .from("product-images")
      .upload(fileName, file, { cacheControl: "3600", upsert: false });

    if (uploadErr) throw uploadErr;

    const { data: publicUrlData } = supabaseClient.storage
      .from("product-images")
      .getPublicUrl(fileName);

    uploadedUrls.push(publicUrlData.publicUrl);
  }
  return uploadedUrls;
}

// 4. Product File Count Hint (1 to 5 Max)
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

// 5. Upload New Product (1 to 5 Images + Description Only)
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
    const uploadedUrls = await uploadFilesToStorage(files);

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

// 6. Render Published Products with Edit + Remove Buttons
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

  publishedProducts = products || [];
  if (totalCount) totalCount.textContent = publishedProducts.length;

  if (!publishedProducts.length) {
    container.innerHTML = `<p style="color: var(--ink-muted); font-size: 0.9rem;">No products published yet.</p>`;
    return;
  }

  container.innerHTML = publishedProducts
    .map((p, idx) => {
      const imgs = Array.isArray(p.images) ? p.images : [];
      const cover = imgs[0] || "";
      return `
        <div class="admin-prod-item">
          <img src="${cover}" alt="Product" loading="lazy" />
          <div class="admin-prod-footer">
            <div style="font-size: 0.75rem; font-weight: 700; color: var(--teal-mid);">${imgs.length} Photo${imgs.length > 1 ? "s" : ""}</div>
            <p class="admin-prod-desc">${escapeHtml(p.description)}</p>
            <div class="admin-card-actions">
              <button type="button" class="btn-outline-teal" style="flex: 1; padding: 0.42rem; text-align: center; cursor: pointer;" onclick="openEditModal(${idx})">Edit</button>
              <button type="button" class="btn-outline-danger" style="flex: 1; padding: 0.42rem;" onclick="deleteProduct('${p.id}')">Remove</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

// 7. Edit Product Modal Logic
const editModal = document.getElementById("edit-product-modal");
const editExistingContainer = document.getElementById("edit-existing-images");
const editNewInput = document.getElementById("edit-new-images-input");
const editHint = document.getElementById("edit-image-count-hint");
const editDescInput = document.getElementById("edit-desc-input");

function updateEditPhotoHint() {
  const newCount = editNewInput.files ? editNewInput.files.length : 0;
  const total = editingExistingUrls.length + newCount;
  if (total > 5) {
    editHint.style.color = "#dc2626";
    editHint.textContent = `Total photos would be ${total}. Maximum allowed is 5 photos.`;
  } else if (total < 1) {
    editHint.style.color = "#dc2626";
    editHint.textContent = "At least 1 photo is required.";
  } else {
    editHint.style.color = "#0d3b43";
    editHint.textContent = `Total photos after saving: ${total} of 5.`;
  }
}

function renderEditExistingImages() {
  if (!editingExistingUrls.length) {
    editExistingContainer.innerHTML = `<span style="font-size: 0.82rem; color: var(--ink-muted);">All previous photos removed — select at least 1 new photo below.</span>`;
    updateEditPhotoHint();
    return;
  }

  editExistingContainer.innerHTML = editingExistingUrls
    .map(
      (url, i) => `
      <div class="edit-thumb-card">
        <img src="${url}" alt="Photo ${i + 1}" />
        <button type="button" class="edit-thumb-remove" title="Remove this photo" onclick="removeExistingEditPhoto(${i})">&times;</button>
      </div>
    `
    )
    .join("");

  updateEditPhotoHint();
}

window.openEditModal = function (index) {
  const prod = publishedProducts[index];
  if (!prod) return;

  editingProductId = prod.id;
  editingExistingUrls = Array.isArray(prod.images) ? [...prod.images] : [];
  editNewInput.value = "";
  editDescInput.value = prod.description || "";

  renderEditExistingImages();
  editModal.classList.add("open");
  editModal.setAttribute("aria-hidden", "false");
};

window.removeExistingEditPhoto = function (imgIndex) {
  editingExistingUrls.splice(imgIndex, 1);
  renderEditExistingImages();
};

function closeEditModal() {
  editModal.classList.remove("open");
  editModal.setAttribute("aria-hidden", "true");
  editingProductId = null;
  editingExistingUrls = [];
}

if (editNewInput) {
  editNewInput.addEventListener("change", updateEditPhotoHint);
}

document.getElementById("edit-modal-close").addEventListener("click", closeEditModal);
document.getElementById("edit-modal-backdrop").addEventListener("click", closeEditModal);
document.getElementById("cancel-edit-btn").addEventListener("click", closeEditModal);

document.getElementById("edit-product-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!editingProductId) return;

  const newFiles = editNewInput.files;
  const newCount = newFiles ? newFiles.length : 0;
  const totalPhotos = editingExistingUrls.length + newCount;
  const updatedDesc = editDescInput.value.trim();

  if (totalPhotos < 1) {
    alert("A product must have at least 1 photo.");
    return;
  }
  if (totalPhotos > 5) {
    alert("You can have a maximum of 5 photos per product.");
    return;
  }
  if (!updatedDesc) {
    alert("Product description cannot be empty.");
    return;
  }

  const saveBtn = document.getElementById("save-edit-btn");
  saveBtn.disabled = true;
  saveBtn.textContent = newCount > 0 ? "Uploading & Saving..." : "Saving Changes...";

  try {
    let newlyUploadedUrls = [];
    if (newCount > 0) {
      newlyUploadedUrls = await uploadFilesToStorage(newFiles);
    }

    const finalImages = [...editingExistingUrls, ...newlyUploadedUrls];

    const { error: updateErr } = await supabaseClient
      .from("products")
      .update({
        images: finalImages,
        description: updatedDesc
      })
      .eq("id", editingProductId);

    if (updateErr) throw updateErr;

    closeEditModal();
    await loadAdminProducts();
  } catch (err) {
    alert("Could not save changes: " + err.message);
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "Save Changes";
  }
});

// 8. Delete Product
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

// 9. Unlimited "Our Work" Photo Upload & Management
const workInput = document.getElementById("work-images-input");
const workHint = document.getElementById("work-count-hint");

if (workInput) {
  workInput.addEventListener("change", () => {
    const count = workInput.files ? workInput.files.length : 0;
    if (count > 0) {
      workHint.style.color = "#0d3b43";
      workHint.textContent = `${count} work photo${count > 1 ? "s" : ""} selected (ready to upload).`;
    } else {
      workHint.style.color = "#4b6368";
      workHint.textContent = "Upload photos of glass installed in customers' windows and homes. No limit on photo count.";
    }
  });
}

document.getElementById("work-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("add-work-btn");
  const files = workInput.files;

  if (!files || files.length < 1) {
    alert("Please select at least 1 work photo to upload.");
    return;
  }

  btn.disabled = true;
  btn.textContent = `Uploading ${files.length} work photo${files.length > 1 ? "s" : ""}...`;

  try {
    const uploadedUrls = await uploadFilesToStorage(files, "work-");
    const rows = uploadedUrls.map((url) => ({ image_url: url }));

    const { error: insertErr } = await supabaseClient.from("our_work").insert(rows);
    if (insertErr) throw insertErr;

    document.getElementById("work-form").reset();
    workHint.textContent = "Upload photos of glass installed in customers' windows and homes. No limit on photo count.";
    await loadAdminWorkPhotos();
  } catch (err) {
    alert("Work upload failed: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Upload Work Photos";
  }
});

async function loadAdminWorkPhotos() {
  const container = document.getElementById("admin-work-list");
  const totalCount = document.getElementById("work-total-count");
  if (!container) return;

  const { data, error } = await supabaseClient
    .from("our_work")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    container.innerHTML = `<p style="color: #dc2626; font-size: 0.85rem;">Error loading work photos: ${error.message}</p>`;
    return;
  }

  const list = data || [];
  if (totalCount) totalCount.textContent = list.length;

  if (!list.length) {
    container.innerHTML = `<p style="color: var(--ink-muted); font-size: 0.9rem;">No work photos uploaded yet.</p>`;
    return;
  }

  container.innerHTML = list
    .map(
      (item) => `
      <div class="admin-work-item">
        <img src="${item.image_url}" alt="Work photo" loading="lazy" />
        <button type="button" class="btn-outline-danger" style="width: 100%; padding: 0.35rem; font-size: 0.78rem;" onclick="deleteWorkPhoto('${item.id}')">Remove</button>
      </div>
    `
    )
    .join("");
}

window.deleteWorkPhoto = async function (id) {
  const confirmed = confirm("Remove this photo from Our Work?");
  if (!confirmed) return;

  const { error } = await supabaseClient.from("our_work").delete().eq("id", id);
  if (error) {
    alert("Could not remove work photo: " + error.message);
    return;
  }
  await loadAdminWorkPhotos();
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