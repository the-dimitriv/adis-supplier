
const STORE = {
  supplierName: "Your Name",
  phone: "+2519XXXXXXXX"
};

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

let products = [];
let categories = [];

const grid = document.getElementById("productGrid");
const filter = document.getElementById("categoryFilter");
const searchInput = document.getElementById("searchInput");
const productCount = document.getElementById("productCount");
const emptyState = document.getElementById("emptyState");

const detailScreen = document.getElementById("detailScreen");
const detailContent = document.getElementById("detailContent");
const backButton = document.getElementById("backButton");

function formatPrice(price) {
  return Number(price).toLocaleString("en-US") + " ETB";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

// Load products and categories directly from Supabase.
async function loadProducts() {
  grid.hidden = false;
  grid.innerHTML = "<p>Loading products...</p>";

  try {
    const [productsResult, categoriesResult] = await Promise.all([
      supabaseClient
        .from("products")
        .select("id, name, description, price, image_path, category_id")
        .eq("is_visible", true),

      supabaseClient
        .from("categories")
        .select("id, name")
        .order("name")
    ]);

    if (productsResult.error) throw productsResult.error;
    if (categoriesResult.error) throw categoriesResult.error;

    categories = categoriesResult.data || [];

    const categoryMap = new Map(
      categories.map(category => [
        String(category.id),
        category.name
      ])
    );

    products = (productsResult.data || []).map(product => ({
      id: product.id,
      name: product.name,
      description: product.description || "",
      price: product.price,
      image: product.image_path ||
        "https://placehold.co/600x600/e9eee5/315b43?text=Product",
      categoryId: product.category_id
        ? String(product.category_id)
        : "",
      category: categoryMap.get(String(product.category_id)) || "Other"
    }));

    loadCategories();
    renderProducts();

  } catch (error) {
    console.error("Product loading error:", error);

    grid.hidden = false;
    emptyState.hidden = true;

    grid.innerHTML = `
      <p style="color:red; padding:15px;">
        ERROR: ${escapeHTML(error.message)}
      </p>
    `;
  }
}

// Populate the filter using every category in the database.
function loadCategories() {
  const previousValue = filter.value || "all";

  filter.innerHTML = `
    <option value="all">All Materials</option>
    ${categories.map(category => `
      <option value="${escapeHTML(category.id)}">
        ${escapeHTML(category.name)}
      </option>
    `).join("")}
    <option value="other">Other</option>
  `;

  const optionExists = [...filter.options].some(
    option => option.value === previousValue
  );

  filter.value = optionExists ? previousValue : "all";
}

// Display products based on category and search.
function renderProducts() {
  const selectedCategory = filter.value;
  const searchTerm = searchInput.value.toLowerCase().trim();

  const filteredProducts = products.filter(product => {
    const matchesCategory =
      selectedCategory === "all" ||
      (selectedCategory === "other" && !product.categoryId) ||
      product.categoryId === selectedCategory;

    const matchesSearch =
      product.name.toLowerCase().includes(searchTerm) ||
      product.category.toLowerCase().includes(searchTerm) ||
      product.description.toLowerCase().includes(searchTerm);

    return matchesCategory && matchesSearch;
  });

  productCount.textContent =
    `${filteredProducts.length} products`;

  emptyState.hidden = filteredProducts.length !== 0;
  grid.hidden = filteredProducts.length === 0;

  grid.innerHTML = filteredProducts.map(product => `
    <article class="product-card">
      <div class="product-image-wrap">
        <img
          src="${escapeHTML(product.image)}"
          alt="${escapeHTML(product.name)}"
          loading="lazy"
        >
      </div>

      <div class="product-info">
        <span class="product-category">
          ${escapeHTML(product.category)}
        </span>

        <h3>${escapeHTML(product.name)}</h3>

        <p class="price">${formatPrice(product.price)}</p>

        <div class="product-action">
          <span>View details</span>
          <span>→</span>
        </div>
      </div>
    </article>
  `).join("");

  [...grid.querySelectorAll(".product-card")].forEach((card, index) => {
    card.addEventListener("click", () => {
      openProduct(filteredProducts[index].id);
    });
  });
}

// Open full-screen product details.
function openProduct(id) {
  const product = products.find(item => item.id === id);

  if (!product) return;

  detailContent.innerHTML = `
    <div class="detail-layout">

      <div>
        <img
          class="detail-image"
          src="${escapeHTML(product.image)}"
          alt="${escapeHTML(product.name)}"
        >
      </div>

      <div class="detail-info">

        <span class="eyebrow">
          ${escapeHTML(product.category)}
        </span>

        <h1>${escapeHTML(product.name)}</h1>

        <p class="detail-price">
          ${formatPrice(product.price)}
        </p>

        <p class="detail-description">
          ${escapeHTML(product.description)}
        </p>

        <hr class="detail-divider">

        <div class="contact-card">
          <h3>Interested in this product?</h3>
          <p>Contact our supplier directly for product information and availability.</p>

          <div class="contact-name">
            ${escapeHTML(STORE.supplierName)}
          </div>

          <span class="contact-number">
            ${escapeHTML(STORE.phone)}
          </span>

          <a
            class="contact-button"
            href="tel:${escapeHTML(STORE.phone.replace(/[^+\d]/g, ""))}"
          >
            Contact Supplier →
          </a>
        </div>

      </div>
    </div>
  `;

  detailScreen.hidden = false;
  document.body.style.overflow = "hidden";
  detailScreen.scrollTop = 0;
}

// Return to catalog.
function closeProduct() {
  detailScreen.hidden = true;
  document.body.style.overflow = "";
}

backButton.addEventListener("click", closeProduct);
filter.addEventListener("change", renderProducts);
searchInput.addEventListener("input", renderProducts);

document.getElementById("year").textContent =
  new Date().getFullYear();

// Initialize app.
loadProducts();
