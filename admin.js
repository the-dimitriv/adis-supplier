
// ==========================================
// ADIS SUPPLIER - ADMIN JAVASCRIPT
// ==========================================

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const IMAGE_BUCKET = "product-images";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

// STATE
let currentAdmin = null;
let categories = [];
let products = [];
let editingProductId = null;
let editingProductImageURL = null;
let isSavingProduct = false;
let isSavingSettings = false;

// ELEMENTS
const loginScreen = document.getElementById("loginScreen");
const loginForm = document.getElementById("loginForm");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const loginButton = document.getElementById("loginButton");
const loginError = document.getElementById("loginError");

const adminLayout = document.querySelector(".admin-layout");
const logoutButton = document.getElementById("logoutButton");
const adminEmail = document.getElementById("adminEmail");

const connectionStatus = document.getElementById("connectionStatus");
const pageTitle = document.getElementById("pageTitle");

const totalProducts = document.getElementById("totalProducts");
const totalCategories = document.getElementById("totalCategories");

const productFormPanel = document.getElementById("productFormPanel");
const productForm = document.getElementById("productForm");
const productFormTitle = document.getElementById("productFormTitle");
const productFormDescription = document.getElementById("productFormDescription");

const productName = document.getElementById("productName");
const productPrice = document.getElementById("productPrice");
const productCategory = document.getElementById("productCategory");
const productImage = document.getElementById("productImage");
const productDescription = document.getElementById("productDescription");
const productAvailable = document.getElementById("productAvailable");
const productVisible = document.getElementById("productVisible");

const productMessage = document.getElementById("productMessage");
const addProductButton = document.getElementById("addProductButton");
const cancelProductButton = document.getElementById("cancelProductButton");
const saveProductButton = document.getElementById("saveProductButton");

const productList = document.getElementById("productList");
const productListCount = document.getElementById("productListCount");

const addCategoryButton = document.getElementById("addCategoryButton");
const categoryContainer = document.querySelector("#categories .content-card");

const supplierNameInput = document.getElementById("supplierName");
const supplierPhoneInput = document.getElementById("supplierPhone");
const storeDescriptionInput = document.getElementById("storeDescription");
const saveSettingsButton = document.getElementById("saveSettingsButton");

// HELPERS

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function formatPrice(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function setConnectionStatus(message, connected = true) {
  if (!connectionStatus) return;

  connectionStatus.textContent = message;
  connectionStatus.classList.toggle("error", !connected);
}

function showLoginError(message) {
  if (!loginError) return;

  loginError.textContent = message;
  loginError.hidden = false;
}

function clearLoginError() {
  if (!loginError) return;

  loginError.textContent = "";
  loginError.hidden = true;
}

function showProductMessage(message, type = "error") {
  if (!productMessage) return;

  productMessage.textContent = message;
  productMessage.className = `product-message ${type}`;
  productMessage.hidden = false;
}

function clearProductMessage() {
  if (!productMessage) return;

  productMessage.textContent = "";
  productMessage.hidden = true;
}

// AUTHENTICATION

function showLoginScreen() {
  currentAdmin = null;

  document.body.classList.remove("authenticated");

  if (loginScreen) loginScreen.hidden = false;
  if (adminLayout) adminLayout.hidden = false;

  setConnectionStatus("Disconnected", false);
}

function showAdminDashboard(user) {
  document.body.classList.add("authenticated");

  if (loginScreen) loginScreen.hidden = true;
  if (adminLayout) adminLayout.hidden = false;

  if (adminEmail) {
    adminEmail.textContent = user.email || "Administrator";
  }

  setConnectionStatus("Connected");
}

async function verifyAdmin(user) {
  const { data, error } = await supabaseClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;

  return Boolean(data);
}

async function handleAuthenticatedUser(user) {
  if (!user) {
    showLoginScreen();
    return;
  }

  try {
    setConnectionStatus("Verifying administrator...");

    const isAdmin = await verifyAdmin(user);

    if (!isAdmin) {
      await supabaseClient.auth.signOut();
      showLoginError("This account is not authorized as an administrator.");
      showLoginScreen();
      return;
    }

    currentAdmin = user;
    showAdminDashboard(user);

    await refreshAdminData();

  } catch (error) {
    console.error("Authentication error:", error);
    setConnectionStatus("Connection error", false);
    showLoginError("Could not verify administrator access.");
  }
}

loginForm?.addEventListener("submit", async event => {
  event.preventDefault();
  clearLoginError();

  const email = loginEmail.value.trim();
  const password = loginPassword.value;

  if (!email || !password) {
    showLoginError("Enter your email and password.");
    return;
  }

  loginButton.disabled = true;
  loginButton.textContent = "Signing in...";

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  loginButton.disabled = false;
  loginButton.textContent = "Sign in";

  if (error) {
    console.error("Login error:", error);
    showLoginError("Login failed. Check your email and password.");
  }
});

logoutButton?.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    console.error(error);
    alert("Could not log out.");
  }
});

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
    if (session?.user) {
      void handleAuthenticatedUser(session.user);
    } else {
      showLoginScreen();
    }
  }

  if (event === "SIGNED_OUT") {
    showLoginScreen();
  }
});

// NAVIGATION

const pageNames = {
  overview: "Overview",
  products: "Products",
  categories: "Categories",
  settings: "Settings"
};

function navigateToPage(page) {
  if (!pageNames[page]) return;

  document.querySelectorAll(".page").forEach(section => {
    section.classList.toggle("active", section.id === page);
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  if (pageTitle) {
    pageTitle.textContent = pageNames[page];
  }

  if (page === "products") {
    void loadProducts();
  }

  if (page === "categories") {
    void loadCategories();
  }

  if (page === "settings") {
    void loadStoreSettings();
  }
}

document.querySelectorAll(".nav-item[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    navigateToPage(button.dataset.page);
  });
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    navigateToPage(button.dataset.go);
  });
});

// DASHBOARD

async function loadDashboard() {
  const [productResult, categoryResult] = await Promise.all([
    supabaseClient.from("products").select("id", {
      count: "exact",
      head: true
    }),

    supabaseClient.from("categories").select("id", {
      count: "exact",
      head: true
    })
  ]);

  if (productResult.error) throw productResult.error;
  if (categoryResult.error) throw categoryResult.error;

  if (totalProducts) {
    totalProducts.textContent = productResult.count ?? 0;
  }

  if (totalCategories) {
    totalCategories.textContent = categoryResult.count ?? 0;
  }
}

// CATEGORIES

async function loadCategories() {
  const { data, error } = await supabaseClient
    .from("categories")
    .select("id, name")
    .order("name");

  if (error) throw error;

  categories = data || [];

  if (productCategory) {
    const previousValue = String(productCategory.value || "");

    productCategory.innerHTML =
      '<option value="">No category</option>' +
      categories.map(category => `
        <option value="${escapeHTML(category.id)}">
          ${escapeHTML(category.name)}
        </option>
      `).join("");

    if (categories.some(
      category => String(category.id) === previousValue
    )) {
      productCategory.value = previousValue;
    }
  }

  renderCategoryList();
}

function renderCategoryList() {
  if (!categoryContainer) return;

  if (!categories.length) {
    categoryContainer.innerHTML = `
      <div class="empty-placeholder">
        <div class="placeholder-icon">▤</div>
        <h3>No categories yet</h3>
        <p>Click Add category to create your first category.</p>
      </div>
    `;
    return;
  }

  categoryContainer.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:0;">
      ${categories.map(category => `
        <div style="
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:12px;
          padding:16px 4px;
          border-bottom:1px solid #e8e9e4;
        ">
          <strong>${escapeHTML(category.name)}</strong>

          <div style="display:flex;gap:8px;flex-shrink:0;">
            <button
              type="button"
              class="edit-product-button"
              data-edit-category="${escapeHTML(category.id)}">
              Rename
            </button>

            <button
              type="button"
              class="delete-product-button"
              data-delete-category="${escapeHTML(category.id)}">
              Delete
            </button>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

// CREATE CATEGORY

async function createCategory() {
  const value = prompt("Enter the new category name:");

  if (value === null) return;

  const name = value.trim();

  if (!name) {
    alert("Category name cannot be empty.");
    return;
  }

  if (categories.some(
    category => category.name.toLowerCase() === name.toLowerCase()
  )) {
    alert("This category already exists.");
    return;
  }

  try {
    const { error } = await supabaseClient
      .from("categories")
      .insert([{ name }]);

    if (error) throw error;

    await refreshAdminData();
    alert("Category created successfully.");

  } catch (error) {
    console.error("Create category error:", error);
    alert(error.message || "Could not create category.");
  }
}

// RENAME CATEGORY

async function renameCategory(categoryId) {
  const category = categories.find(
    item => String(item.id) === String(categoryId)
  );

  if (!category) return;

  const value = prompt("Enter the new category name:", category.name);

  if (value === null) return;

  const name = value.trim();

  if (!name) {
    alert("Category name cannot be empty.");
    return;
  }

  if (categories.some(
    item =>
      String(item.id) !== String(categoryId) &&
      item.name.toLowerCase() === name.toLowerCase()
  )) {
    alert("This category already exists.");
    return;
  }

  try {
    const { error } = await supabaseClient
      .from("categories")
      .update({ name })
      .eq("id", categoryId);

    if (error) throw error;

    await refreshAdminData();
    alert("Category renamed successfully.");

  } catch (error) {
    console.error("Rename category error:", error);
    alert(error.message || "Could not rename category.");
  }
}

// DELETE CATEGORY

async function deleteCategory(categoryId) {
  const category = categories.find(
    item => String(item.id) === String(categoryId)
  );

  if (!category) return;

  try {
    const { count, error: countError } = await supabaseClient
      .from("products")
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("category_id", categoryId);

    if (countError) throw countError;

    if (count > 0) {
      alert(
        `Cannot delete "${category.name}". ${count} product(s) still use this category. Reassign those products first.`
      );
      return;
    }

    if (!confirm(`Delete the category "${category.name}"?`)) return;

    const { error } = await supabaseClient
      .from("categories")
      .delete()
      .eq("id", categoryId);

    if (error) throw error;

    await refreshAdminData();
    alert("Category deleted successfully.");

  } catch (error) {
    console.error("Delete category error:", error);
    alert(error.message || "Could not delete category.");
  }
}

// CATEGORY BUTTON EVENTS

addCategoryButton?.addEventListener("click", createCategory);

categoryContainer?.addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit-category]");
  const deleteButton = event.target.closest("[data-delete-category]");

  if (editButton) {
    void renameCategory(editButton.dataset.editCategory);
  }

  if (deleteButton) {
    void deleteCategory(deleteButton.dataset.deleteCategory);
  }
});

// PRODUCTS

async function loadProducts() {
  if (!productList) return;

  productList.innerHTML = "<p>Loading products...</p>";

  const { data, error } = await supabaseClient
    .from("products")
    .select(`
      id,
      name,
      description,
      price,
      category_id,
      image_path,
      is_available,
      is_visible,
      sort_order,
      created_at
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Product loading error:", error);
    productList.innerHTML = "<p>Could not load products.</p>";
    setConnectionStatus("Product loading failed", false);
    return;
  }

  products = data || [];
  renderProducts();
}

function renderProducts() {
  if (!productList) return;

  if (productListCount) {
    productListCount.textContent = products.length;
  }

  if (!products.length) {
    productList.innerHTML = "<p>No products have been added yet.</p>";
    return;
  }

  productList.innerHTML = products.map(product => {
    const category = categories.find(
      item => String(item.id) === String(product.category_id)
    );

    const imageHTML = product.image_path
      ? `<div class="product-item-image">
           <img src="${escapeHTML(product.image_path)}"
                alt="${escapeHTML(product.name)}"
                loading="lazy">
         </div>`
      : `<div class="product-image-placeholder">No image</div>`;

    return `
      <article class="product-item">
        ${imageHTML}

        <div class="product-item-details">
          <h3>${escapeHTML(product.name)}</h3>

          <div class="product-item-meta">
            <span>ETB ${formatPrice(product.price)}</span>
            <span>${escapeHTML(category?.name || "Uncategorized")}</span>
          </div>

          <div class="product-item-status">
            <span>${product.is_available ? "Available" : "Unavailable"}</span>
            <span>${product.is_visible ? "Visible in store" : "Hidden from store"}</span>
          </div>

          <div class="product-item-actions">
            <button
              type="button"
              class="edit-product-button"
              data-edit-product="${escapeHTML(product.id)}">
              Edit
            </button>

            <button
              type="button"
              class="delete-product-button"
              data-delete-product="${escapeHTML(product.id)}">
              Delete
            </button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

// STORE SETTINGS

async function loadStoreSettings() {
  if (!supplierNameInput || !supplierPhoneInput || !storeDescriptionInput) {
    return;
  }

  const { data, error } = await supabaseClient
    .from("store_settings")
    .select("supplier_name, supplier_phone, store_description")
    .eq("id", true)
    .maybeSingle();

  if (error) {
    console.error("Store settings loading error:", error);
    setConnectionStatus("Could not load store settings", false);
    return;
  }

  if (!data) {
    console.error("No store settings row found.");
    setConnectionStatus("Store settings row not found", false);
    return;
  }

  supplierNameInput.value = data.supplier_name || "Adis Supplier";
  supplierPhoneInput.value = data.supplier_phone || "";
  storeDescriptionInput.value = data.store_description || "";
}

saveSettingsButton?.addEventListener("click", async () => {
  if (isSavingSettings) return;

  const storeName = supplierNameInput?.value.trim() || "";
  const phone = supplierPhoneInput?.value.trim() || "";
  const description = storeDescriptionInput?.value.trim() || "";

  if (!storeName) {
    alert("Please enter a store name.");
    supplierNameInput?.focus();
    return;
  }

  isSavingSettings = true;
  saveSettingsButton.disabled = true;
  saveSettingsButton.textContent = "Saving...";

  try {
    const { data, error } = await supabaseClient
      .from("store_settings")
      .update({
        supplier_name: storeName,
        supplier_phone: phone,
        store_description: description,
        updated_at: new Date().toISOString()
      })
      .eq("id", true)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error(
        "No settings row was updated. Check your Supabase permissions."
      );
    }

    alert("Store settings saved successfully.");

  } catch (error) {
    console.error("Store settings save error:", error);
    alert(error.message || "Could not save store settings.");

  } finally {
    isSavingSettings = false;
    saveSettingsButton.disabled = false;
    saveSettingsButton.textContent = "Save settings";
  }
});

// REFRESH

async function refreshAdminData() {
  try {
    setConnectionStatus("Refreshing...");

    await Promise.all([
      loadDashboard(),
      loadCategories(),
      loadStoreSettings()
    ]);

    await loadProducts();

    setConnectionStatus("Connected");

  } catch (error) {
    console.error("Refresh error:", error);
    setConnectionStatus("Could not refresh data", false);
  }
}

// PRODUCT FORM

function setProductFormMode(mode) {
  const editing = mode === "edit";

  if (productFormTitle) {
    productFormTitle.textContent = editing
      ? "Edit product"
      : "Add a new product";
  }

  if (productFormDescription) {
    productFormDescription.textContent = editing
      ? "Update this product's information."
      : "Enter the product information below.";
  }

  if (saveProductButton) {
    saveProductButton.textContent = editing
      ? "Update product"
      : "Save product";
  }
}

function resetProductForm() {
  productForm?.reset();

  editingProductId = null;
  editingProductImageURL = null;

  clearProductMessage();
  setProductFormMode("add");

  if (productFormPanel) {
    productFormPanel.hidden = true;
  }
}

function openAddProductForm() {
  resetProductForm();

  if (productFormPanel) {
    productFormPanel.hidden = false;
  }
}

addProductButton?.addEventListener("click", openAddProductForm);
cancelProductButton?.addEventListener("click", resetProductForm);

// IMAGE STORAGE

async function uploadProductImage(file) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Image must be smaller than 5 MB.");
  }

  const extension = file.name.split(".").pop().toLowerCase();
  const randomPart = Math.random().toString(36).slice(2, 10);

  const filePath =
    `${currentAdmin.id}/${Date.now()}-${randomPart}.${extension}`;

  const { error } = await supabaseClient.storage
    .from(IMAGE_BUCKET)
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (error) throw error;

  const { data } = supabaseClient.storage
    .from(IMAGE_BUCKET)
    .getPublicUrl(filePath);

  return {
    path: filePath,
    publicUrl: data.publicUrl
  };
}

function getProductImagePath(imageURL) {
  if (!imageURL || !currentAdmin) return null;

  try {
    const image = new URL(imageURL);
    const project = new URL(SUPABASE_URL);

    if (image.origin !== project.origin) return null;

    const prefix =
      `/storage/v1/object/public/${IMAGE_BUCKET}/`;

    if (!image.pathname.startsWith(prefix)) return null;

    const filePath = decodeURIComponent(
      image.pathname.slice(prefix.length)
    );

    if (!filePath.startsWith(`${currentAdmin.id}/`)) {
      return null;
    }

    return filePath;

  } catch {
    return null;
  }
}

async function removeProductImage(imageURL) {
  const filePath = getProductImagePath(imageURL);

  if (!filePath) return false;

  const { error } = await supabaseClient.storage
    .from(IMAGE_BUCKET)
    .remove([filePath]);

  if (error) {
    console.error("Image removal error:", error);
    return false;
  }

  return true;
}

// ADD / UPDATE PRODUCT

productForm?.addEventListener("submit", async event => {
  event.preventDefault();

  if (isSavingProduct) return;

  clearProductMessage();

  const name = productName.value.trim();
  const price = Number(productPrice.value);
  const description = productDescription.value.trim();
  const categoryId = productCategory.value || null;
  const imageFile = productImage.files[0];

  if (!name) {
    showProductMessage("Enter a product name.");
    return;
  }

  if (!Number.isFinite(price) || price < 0) {
    showProductMessage("Enter a valid price.");
    return;
  }

  if (!description) {
    showProductMessage("Enter a product description.");
    return;
  }

  isSavingProduct = true;
  saveProductButton.disabled = true;
  saveProductButton.textContent = editingProductId
    ? "Updating..."
    : "Saving...";

  let uploadedImage = null;

  const wasEditing = Boolean(editingProductId);
  const productIdToUpdate = editingProductId;
  const oldImageURL = editingProductImageURL;

  try {
    let imageURL = oldImageURL;

    if (imageFile) {
      uploadedImage = await uploadProductImage(imageFile);
      imageURL = uploadedImage.publicUrl;
    }

    const productData = {
      name,
      price,
      description,
      category_id: categoryId,
      image_path: imageURL,
      is_available: productAvailable.checked,
      is_visible: productVisible.checked,
      updated_at: new Date().toISOString()
    };

    let result;

    if (wasEditing) {
      result = await supabaseClient
        .from("products")
        .update(productData)
        .eq("id", productIdToUpdate)
        .select("id")
        .single();

    } else {
      result = await supabaseClient
        .from("products")
        .insert([{
          ...productData,
          sort_order: 0
        }])
        .select("id")
        .single();
    }

    if (result.error) throw result.error;
    if (!result.data) throw new Error("Product was not saved.");

    if (wasEditing && uploadedImage && oldImageURL) {
      await removeProductImage(oldImageURL);
    }

    resetProductForm();

    await refreshAdminData();

    alert(
      wasEditing
        ? "Product updated successfully."
        : "Product added successfully."
    );

  } catch (error) {
    console.error("Product save error:", error);

    if (uploadedImage) {
      await supabaseClient.storage
        .from(IMAGE_BUCKET)
        .remove([uploadedImage.path]);
    }

    showProductMessage(
      error.message || "Could not save product."
    );

  } finally {
    isSavingProduct = false;
    saveProductButton.disabled = false;
    saveProductButton.textContent = editingProductId
      ? "Update product"
      : "Save product";
  }
});

// EDIT PRODUCT

async function editProduct(productId) {
  const { data: product, error } = await supabaseClient
    .from("products")
    .select("*")
    .eq("id", productId)
    .single();

  if (error || !product) {
    console.error(error);
    alert("Could not load product.");
    return;
  }

  editingProductId = product.id;
  editingProductImageURL = product.image_path || null;

  productName.value = product.name || "";
  productPrice.value = product.price ?? "";
  productDescription.value = product.description || "";
  productCategory.value = product.category_id
    ? String(product.category_id)
    : "";

  productAvailable.checked = product.is_available ?? true;
  productVisible.checked = product.is_visible ?? true;

  clearProductMessage();
  setProductFormMode("edit");

  productFormPanel.hidden = false;

  productFormPanel.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// DELETE PRODUCT

async function deleteProduct(productId, button) {
  const product = products.find(
    item => String(item.id) === String(productId)
  );

  if (!product) {
    alert("Product not found.");
    return;
  }

  if (!confirm(`Delete "${product.name}"? This cannot be undone.`)) {
    return;
  }

  button.disabled = true;
  button.textContent = "Deleting...";

  try {
    const { data, error } = await supabaseClient
      .from("products")
      .delete()
      .eq("id", productId)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Product was not deleted.");

    if (product.image_path) {
      await removeProductImage(product.image_path);
    }

    if (String(editingProductId) === String(productId)) {
      resetProductForm();
    }

    await refreshAdminData();

    alert("Product deleted successfully.");

  } catch (error) {
    console.error("Delete error:", error);
    alert(error.message || "Could not delete product.");

    button.disabled = false;
    button.textContent = "Delete";
  }
}

// PRODUCT BUTTON EVENTS

productList?.addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit-product]");
  const deleteButton = event.target.closest("[data-delete-product]");

  if (editButton) {
    void editProduct(editButton.dataset.editProduct);
  }

  if (deleteButton) {
    void deleteProduct(
      deleteButton.dataset.deleteProduct,
      deleteButton
    );
  }
});
