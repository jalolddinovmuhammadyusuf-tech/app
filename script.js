/* ==========================================================================
   APPLE SAYTI — ASOSIY INTERAKTIV MANTIQ (script.js)
   Dark/Light Mode, UZ/RU/EN, Cart, Favorites, Filter, Telegram Bot API
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    THEME: "apple_sayti_theme",
    LANG: "apple_sayti_lang",
    CART: "apple_sayti_cart",
    FAVS: "apple_sayti_favs",
    PROMO: "apple_sayti_promo"
  };

  // Global holat (State)
  const state = {
    theme: localStorage.getItem(STORAGE_KEYS.THEME) || "dark",
    lang: localStorage.getItem(STORAGE_KEYS.LANG) || "uz",
    cart: JSON.parse(localStorage.getItem(STORAGE_KEYS.CART) || "[]"),
    favs: JSON.parse(localStorage.getItem(STORAGE_KEYS.FAVS) || "[]"),
    appliedPromo: localStorage.getItem(STORAGE_KEYS.PROMO) || null,
    homeFilter: "all",
    catalogFilter: {
      category: "all",
      search: "",
      maxPrice: 3500,
      onlyDiscount: false,
      sort: "featured"
    }
  };

  // Tarjima yordamchisi
  function t(key) {
    const dict = TRANSLATIONS[state.lang] || TRANSLATIONS.uz;
    return dict[key] || TRANSLATIONS.uz[key] || key;
  }

  function formatPrice(value) {
    return "$" + Number(value).toLocaleString("en-US");
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(state.cart));
    localStorage.setItem(STORAGE_KEYS.FAVS, JSON.stringify(state.favs));
    if (state.appliedPromo) {
      localStorage.setItem(STORAGE_KEYS.PROMO, state.appliedPromo);
    } else {
      localStorage.removeItem(STORAGE_KEYS.PROMO);
    }
    updateBadges();
  }

  // Toast bildirishnoma
  function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = "toast";
    const icon =
      type === "success"
        ? "fa-circle-check"
        : type === "error"
        ? "fa-circle-exclamation"
        : "fa-sparkles";

    toast.innerHTML = `<i class="fa-solid ${icon}" style="color: ${
      type === "error" ? "#fb7185" : type === "success" ? "#38bdf8" : "#f472b6"
    }"></i><span>${message}</span>`;

    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(-24px)";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => toast.remove(), 320);
    }, 2800);
  }

  // Mavzu (Dark / Light Mode)
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEYS.THEME, theme);

    const icon = document.getElementById("themeIcon");
    if (icon) {
      icon.className = theme === "dark" ? "fa-solid fa-moon" : "fa-solid fa-sun";
    }
  }

  function initTheme() {
    applyTheme(state.theme);
    const btn = document.getElementById("themeToggle");
    if (btn) {
      btn.addEventListener("click", () => {
        applyTheme(state.theme === "dark" ? "light" : "dark");
      });
    }
  }

  // Tilni almashtirish (UZ / RU / EN)
  function applyLanguage(lang) {
    state.lang = TRANSLATIONS[lang] ? lang : "uz";
    localStorage.setItem(STORAGE_KEYS.LANG, state.lang);
    document.documentElement.setAttribute("lang", state.lang);

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === state.lang);
    });

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.dataset.i18n;
      const val = t(key);
      if (val) el.textContent = val;
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.dataset.i18nPlaceholder;
      const val = t(key);
      if (val) el.setAttribute("placeholder", val);
    });

    // Dinamik qismlarni qayta chizish
    renderHomeProducts();
    renderCatalogProducts();
    renderFavoritesPage();
    renderCartPage();
  }

  function initLanguage() {
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => applyLanguage(btn.dataset.lang));
    });
    applyLanguage(state.lang);
  }

  // Header badge hisoblagichlari
  function updateBadges() {
    const cartCountEl = document.getElementById("cartCount");
    const favCountEl = document.getElementById("favCount");
    const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);

    if (cartCountEl) cartCountEl.textContent = String(totalQty);
    if (favCountEl) favCountEl.textContent = String(state.favs.length);
  }

  // Savatcha va Sevimlilar funksiyalari
  function addToCart(productId, qty = 1) {
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) return;

    const existing = state.cart.find((item) => item.id === productId);
    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({ id: productId, qty });
    }
    saveState();
    showToast(`${product.name[state.lang]} — ${t("added_to_cart")}`, "success");
    renderCartPage();
  }

  function toggleFavorite(productId) {
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) return;

    const idx = state.favs.indexOf(productId);
    if (idx === -1) {
      state.favs.push(productId);
      showToast(`${product.name[state.lang]} — ${t("added_to_fav")}`, "info");
    } else {
      state.favs.splice(idx, 1);
      showToast(`${product.name[state.lang]} — ${t("removed_from_fav")}`, "info");
    }
    saveState();
    renderHomeProducts();
    renderCatalogProducts();
    renderFavoritesPage();
  }

  // Mahsulot kartochkasi HTML generatori
  function createProductCardHTML(product) {
    const isFav = state.favs.includes(product.id);
    const discountPct =
      product.oldPrice && product.oldPrice > product.price
        ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
        : 0;

    return `
      <article class="product-card glass-card" data-id="${product.id}">
        <div class="product-badges">
          ${
            product.badge === "new"
              ? `<span class="badge-tag badge-new">NEW</span>`
              : ""
          }
          ${
            discountPct > 0
              ? `<span class="badge-tag badge-discount">-${discountPct}%</span>`
              : ""
          }
        </div>

        <div class="product-top-actions">
          <button
            type="button"
            class="card-action-btn ${isFav ? "active" : ""}"
            data-action="fav"
            data-id="${product.id}"
            aria-label="Sevimlilar"
          >
            <i class="${isFav ? "fa-solid" : "fa-regular"} fa-heart"></i>
          </button>
          <button
            type="button"
            class="card-action-btn"
            data-action="quickview"
            data-id="${product.id}"
            aria-label="Tezkor ko'rish"
          >
            <i class="fa-regular fa-eye"></i>
          </button>
        </div>

        <div class="product-img-wrap">
          <img src="${product.image}" alt="${product.name[state.lang]}" loading="lazy" />
        </div>

        <span class="product-category">${product.category}</span>
        <h3 class="product-title">${product.name[state.lang]}</h3>
        <p class="product-spec">${product.spec[state.lang]}</p>

        <div class="product-footer">
          <div class="price-wrap">
            <span class="price-current gradient-text">${formatPrice(product.price)}</span>
            ${
              product.oldPrice
                ? `<span class="price-old">${formatPrice(product.oldPrice)}</span>`
                : ""
            }
          </div>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            data-action="add-cart"
            data-id="${product.id}"
          >
            <i class="fa-solid fa-cart-plus"></i>
            <span>${t("add_to_cart")}</span>
          </button>
        </div>
      </article>
    `;
  }

  // Kartochka tugmalari delegatsiyasi
  function bindProductGridEvents(container) {
    if (!container) return;
    container.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === "add-cart") addToCart(id, 1);
      if (action === "fav") toggleFavorite(id);
      if (action === "quickview") openQuickView(id);
    });
  }

  // 1. BOSH SAHIFA: Ommabop mahsulotlar
  function renderHomeProducts() {
    const grid = document.getElementById("featuredProductsGrid");
    if (!grid) return;

    const list =
      state.homeFilter === "all"
        ? PRODUCTS.slice(0, 8)
        : PRODUCTS.filter((p) => p.category === state.homeFilter).slice(0, 8);

    grid.innerHTML = list.map(createProductCardHTML).join("");
  }

  function initHomePage() {
    const pills = document.getElementById("homeFilterPills");
    if (pills) {
      pills.addEventListener("click", (e) => {
        const btn = e.target.closest(".pill-btn");
        if (!btn) return;
        pills.querySelectorAll(".pill-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.homeFilter = btn.dataset.homeFilter;
        renderHomeProducts();
      });
    }
    bindProductGridEvents(document.getElementById("featuredProductsGrid"));
  }

  // 2. KATALOG SAHIFASI
  function updateCategoryCounts() {
    const map = {
      countAll: PRODUCTS.length,
      countIphone: PRODUCTS.filter((p) => p.category === "iphone").length,
      countMacbook: PRODUCTS.filter((p) => p.category === "macbook").length,
      countIpad: PRODUCTS.filter((p) => p.category === "ipad").length,
      countWatch: PRODUCTS.filter((p) => p.category === "watch").length,
      countAirpods: PRODUCTS.filter((p) => p.category === "airpods").length
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    });
  }

  function renderCatalogProducts() {
    const grid = document.getElementById("catalogProductsGrid");
    const empty = document.getElementById("catalogEmptyState");
    const countEl = document.getElementById("resultsCount");
    if (!grid) return;

    const f = state.catalogFilter;
    let filtered = PRODUCTS.filter((p) => {
      const matchCat = f.category === "all" || p.category === f.category;
      const q = f.search.trim().toLowerCase();
      const matchSearch =
        !q ||
        p.name[state.lang].toLowerCase().includes(q) ||
        p.spec[state.lang].toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchPrice = p.price <= f.maxPrice;
      const matchDiscount = !f.onlyDiscount || (p.oldPrice && p.oldPrice > p.price);
      return matchCat && matchSearch && matchPrice && matchDiscount;
    });

    if (f.sort === "price-asc") filtered.sort((a, b) => a.price - b.price);
    if (f.sort === "price-desc") filtered.sort((a, b) => b.price - a.price);
    if (f.sort === "name-asc")
      filtered.sort((a, b) => a.name[state.lang].localeCompare(b.name[state.lang]));

    if (countEl) countEl.textContent = String(filtered.length);

    if (filtered.length === 0) {
      grid.innerHTML = "";
      if (empty) empty.classList.remove("hidden");
    } else {
      if (empty) empty.classList.add("hidden");
      grid.innerHTML = filtered.map(createProductCardHTML).join("");
    }
  }

  function initCatalogPage() {
    const grid = document.getElementById("catalogProductsGrid");
    if (!grid) return;

    updateCategoryCounts();
    bindProductGridEvents(grid);

    // URL dan kategoriya o'qish (?category=iphone)
    const params = new URLSearchParams(window.location.search);
    const urlCat = params.get("category");
    if (urlCat) {
      state.catalogFilter.category = urlCat;
      document.querySelectorAll(".cat-filter-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.category === urlCat);
      });
    }

    const searchInput = document.getElementById("catalogSearch");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.catalogFilter.search = e.target.value;
        renderCatalogProducts();
      });
    }

    document.querySelectorAll(".cat-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".cat-filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.catalogFilter.category = btn.dataset.category;
        renderCatalogProducts();
      });
    });

    const priceRange = document.getElementById("priceRange");
    const priceVal = document.getElementById("priceRangeValue");
    if (priceRange) {
      priceRange.addEventListener("input", (e) => {
        const v = Number(e.target.value);
        state.catalogFilter.maxPrice = v;
        if (priceVal) priceVal.textContent = formatPrice(v);
        renderCatalogProducts();
      });
    }

    const discCheck = document.getElementById("onlyDiscountCheck");
    if (discCheck) {
      discCheck.addEventListener("change", (e) => {
        state.catalogFilter.onlyDiscount = e.target.checked;
        renderCatalogProducts();
      });
    }

    const sortSelect = document.getElementById("sortSelect");
    if (sortSelect) {
      sortSelect.addEventListener("change", (e) => {
        state.catalogFilter.sort = e.target.value;
        renderCatalogProducts();
      });
    }

    function resetFilters() {
      state.catalogFilter = {
        category: "all",
        search: "",
        maxPrice: 3500,
        onlyDiscount: false,
        sort: "featured"
      };
      if (searchInput) searchInput.value = "";
      if (priceRange) priceRange.value = "3500";
      if (priceVal) priceVal.textContent = "$3,500";
      if (discCheck) discCheck.checked = false;
      if (sortSelect) sortSelect.value = "featured";
      document.querySelectorAll(".cat-filter-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.category === "all");
      });
      renderCatalogProducts();
    }

    document.getElementById("resetFiltersBtn")?.addEventListener("click", resetFilters);
    document.getElementById("emptyResetBtn")?.addEventListener("click", resetFilters);

    renderCatalogProducts();
  }

  // 3. SEVIMLILAR SAHIFASI
  function renderFavoritesPage() {
    const grid = document.getElementById("favoritesProductsGrid");
    const empty = document.getElementById("favoritesEmptyState");
    const actionsBar = document.getElementById("favActionsBar");
    if (!grid) return;

    const favProducts = PRODUCTS.filter((p) => state.favs.includes(p.id));
    if (favProducts.length === 0) {
      grid.innerHTML = "";
      empty?.classList.remove("hidden");
      actionsBar?.classList.add("hidden");
    } else {
      empty?.classList.add("hidden");
      actionsBar?.classList.remove("hidden");
      grid.innerHTML = favProducts.map(createProductCardHTML).join("");
    }
  }

  function initFavoritesPage() {
    const grid = document.getElementById("favoritesProductsGrid");
    if (!grid) return;

    bindProductGridEvents(grid);

    document.getElementById("moveAllFavToCart")?.addEventListener("click", () => {
      state.favs.forEach((id) => {
        const existing = state.cart.find((c) => c.id === id);
        if (existing) existing.qty += 1;
        else state.cart.push({ id, qty: 1 });
      });
      saveState();
      showToast(t("added_to_cart"), "success");
    });

    document.getElementById("clearAllFavs")?.addEventListener("click", () => {
      state.favs = [];
      saveState();
      renderFavoritesPage();
    });

    renderFavoritesPage();
  }

  // 4. SAVATCHA VA TELEGRAM CHECKOUT SAHIFASI
  function calculateCartTotals() {
    const subtotal = state.cart.reduce((sum, item) => {
      const p = PRODUCTS.find((pr) => pr.id === item.id);
      return sum + (p ? p.price * item.qty : 0);
    }, 0);

    const promoRate =
      state.appliedPromo && TELEGRAM_CONFIG.PROMO_CODES[state.appliedPromo]
        ? TELEGRAM_CONFIG.PROMO_CODES[state.appliedPromo]
        : 0;

    const discount = Math.round(subtotal * promoRate);
    const total = Math.max(0, subtotal - discount);
    return { subtotal, discount, total, promoRate };
  }

  function renderCartPage() {
    const listEl = document.getElementById("cartItemsList");
    const layoutEl = document.getElementById("cartContentLayout");
    const emptyEl = document.getElementById("cartEmptyState");
    if (!listEl) return;

    if (state.cart.length === 0) {
      layoutEl?.classList.add("hidden");
      emptyEl?.classList.remove("hidden");
      return;
    }

    layoutEl?.classList.remove("hidden");
    emptyEl?.classList.add("hidden");

    listEl.innerHTML = state.cart
      .map((item) => {
        const p = PRODUCTS.find((pr) => pr.id === item.id);
        if (!p) return "";
        return `
          <div class="cart-item glass-card" data-id="${p.id}">
            <img src="${p.image}" alt="${p.name[state.lang]}" />
            <div class="cart-item-info">
              <h4>${p.name[state.lang]}</h4>
              <span>${formatPrice(p.price)}</span>
            </div>
            <div class="qty-control">
              <button type="button" class="qty-btn" data-cart-action="dec" data-id="${p.id}">-</button>
              <strong>${item.qty}</strong>
              <button type="button" class="qty-btn" data-cart-action="inc" data-id="${p.id}">+</button>
            </div>
            <div class="cart-item-total">
              <strong>${formatPrice(p.price * item.qty)}</strong>
              <button type="button" class="text-btn danger" data-cart-action="remove" data-id="${p.id}">
                <i class="fa-regular fa-trash-can"></i>
              </button>
            </div>
          </div>
        `;
      })
      .join("");

    const { subtotal, discount, total } = calculateCartTotals();
    const subEl = document.getElementById("summarySubtotal");
    const discEl = document.getElementById("summaryDiscount");
    const totEl = document.getElementById("summaryTotal");

    if (subEl) subEl.textContent = formatPrice(subtotal);
    if (discEl) discEl.textContent = "-" + formatPrice(discount);
    if (totEl) totEl.textContent = formatPrice(total);
  }

  async function sendToTelegram(text) {
    const token = TELEGRAM_CONFIG.BOT_TOKEN;
    const chatId = TELEGRAM_CONFIG.CHAT_ID;

    if (!token || token.includes("YOUR_TELEGRAM") || !chatId || chatId.includes("YOUR_TELEGRAM")) {
      console.warn("Telegram BOT_TOKEN yoki CHAT_ID sozlanmagan. Demo rejimda yuborildi:\n", text);
      return { ok: true, demo: true };
    }

    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML"
      })
    });
    return response.json();
  }

  function initCartPage() {
    const listEl = document.getElementById("cartItemsList");
    if (!listEl) return;

    listEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cart-action]");
      if (!btn) return;
      const action = btn.dataset.cartAction;
      const id = btn.dataset.id;
      const item = state.cart.find((c) => c.id === id);
      if (!item) return;

      if (action === "inc") item.qty += 1;
      if (action === "dec") {
        item.qty -= 1;
        if (item.qty <= 0) state.cart = state.cart.filter((c) => c.id !== id);
      }
      if (action === "remove") {
        state.cart = state.cart.filter((c) => c.id !== id);
      }
      saveState();
      renderCartPage();
    });

    document.getElementById("clearCartBtn")?.addEventListener("click", () => {
      state.cart = [];
      state.appliedPromo = null;
      saveState();
      renderCartPage();
    });

    // Promokod
    document.getElementById("applyPromoBtn")?.addEventListener("click", () => {
      const input = document.getElementById("promoCodeInput");
      const feedback = document.getElementById("promoFeedback");
      const code = (input?.value || "").trim().toUpperCase();

      if (TELEGRAM_CONFIG.PROMO_CODES[code]) {
        state.appliedPromo = code;
        saveState();
        renderCartPage();
        if (feedback) {
          feedback.textContent = `✅ ${code} (-${TELEGRAM_CONFIG.PROMO_CODES[code] * 100}%)`;
          feedback.style.color = "#38bdf8";
        }
        showToast(`Promokod qo'llandi: ${code}`, "success");
      } else {
        state.appliedPromo = null;
        saveState();
        renderCartPage();
        if (feedback) {
          feedback.textContent = "❌ Noto'g'ri promokod (masalan: APPLE10)";
          feedback.style.color = "#fb7185";
        }
      }
    });

    // Checkout form -> Telegram Bot
    const form = document.getElementById("checkoutForm");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (state.cart.length === 0) return;

        const name = document.getElementById("customerName").value.trim();
        const phone = document.getElementById("customerPhone").value.trim();
        const tg = document.getElementById("customerTelegram").value.trim() || "Ko'rsatilmagan";
        const address = document.getElementById("customerAddress").value.trim();
        const payment = document.getElementById("paymentMethod").value;

        const { subtotal, discount, total } = calculateCartTotals();

        const itemsLines = state.cart
          .map((item, idx) => {
            const p = PRODUCTS.find((pr) => pr.id === item.id);
            return p
              ? `${idx + 1}. <b>${p.name.uz}</b> × ${item.qty} = ${formatPrice(p.price * item.qty)}`
              : "";
          })
          .join("\n");

        const message = [
          `🍏 <b>YANGI BUYURTMA — apple sayti</b>`,
          `━━━━━━━━━━━━━━━━━━`,
          `👤 <b>Mijoz:</b> ${name}`,
          `📞 <b>Telefon:</b> ${phone}`,
          `💬 <b>Telegram:</b> ${tg}`,
          `📍 <b>Manzil:</b> ${address}`,
          `💳 <b>To'lov turi:</b> ${payment}`,
          `━━━━━━━━━━━━━━━━━━`,
          `🛍 <b>Mahsulotlar:</b>`,
          itemsLines,
          `━━━━━━━━━━━━━━━━━━`,
          `💵 <b>Summa:</b> ${formatPrice(subtotal)}`,
          `🎁 <b>Chegirma:</b> -${formatPrice(discount)}`,
          `💰 <b>Jami to'lov:</b> <b>${formatPrice(total)}</b>`
        ].join("\n");

        const btn = document.getElementById("submitOrderBtn");
        if (btn) btn.disabled = true;

        try {
          await sendToTelegram(message);
          state.cart = [];
          state.appliedPromo = null;
          saveState();
          renderCartPage();
          form.reset();
          document.getElementById("orderSuccessModal")?.classList.add("open");
          showToast(t("order_ok_title"), "success");
        } catch (err) {
          console.error(err);
          showToast("Telegramga yuborishda xatolik yuz berdi.", "error");
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    }

    renderCartPage();
  }

  // Quick View Modal
  function openQuickView(productId) {
    const p = PRODUCTS.find((item) => item.id === productId);
    const modal = document.getElementById("quickViewModal");
    const content = document.getElementById("quickViewContent");
    if (!p || !modal || !content) return;

    content.innerHTML = `
      <img src="${p.image}" alt="${p.name[state.lang]}" class="qv-img" />
      <div>
        <span class="product-category">${p.category}</span>
        <h2 id="qvTitle" style="margin: 6px 0 10px;">${p.name[state.lang]}</h2>
        <p style="color: var(--text-muted); margin-bottom: 18px;">${p.spec[state.lang]}</p>
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:22px;">
          <strong class="gradient-text" style="font-size:1.7rem;">${formatPrice(p.price)}</strong>
          ${
            p.oldPrice
              ? `<span class="price-old" style="font-size:1rem;">${formatPrice(p.oldPrice)}</span>`
              : ""
          }
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="qvAddCartBtn">
            <i class="fa-solid fa-cart-plus"></i> ${t("add_to_cart")}
          </button>
          <a href="cart.html" class="btn btn-glass">${t("nav_cart")}</a>
        </div>
      </div>
    `;

    modal.classList.add("open");
    document.getElementById("qvAddCartBtn")?.addEventListener("click", () => {
      addToCart(p.id, 1);
      modal.classList.remove("open");
    });
  }

  function initModals() {
    const qvModal = document.getElementById("quickViewModal");
    document.getElementById("closeQuickView")?.addEventListener("click", () => {
      qvModal?.classList.remove("open");
    });
    qvModal?.addEventListener("click", (e) => {
      if (e.target === qvModal) qvModal.classList.remove("open");
    });

    const successModal = document.getElementById("orderSuccessModal");
    successModal?.addEventListener("click", (e) => {
      if (e.target === successModal) successModal.classList.remove("open");
    });
  }

  // Promo Countdown Taymer
  function initCountdown() {
    const dEl = document.getElementById("cdDays");
    if (!dEl) return;

    const target = Date.now() + 2 * 24 * 60 * 60 * 1000 + 14 * 60 * 60 * 1000;
    function tick() {
      const diff = Math.max(0, target - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      document.getElementById("cdDays").textContent = String(days).padStart(2, "0");
      document.getElementById("cdHours").textContent = String(hours).padStart(2, "0");
      document.getElementById("cdMinutes").textContent = String(mins).padStart(2, "0");
      document.getElementById("cdSeconds").textContent = String(secs).padStart(2, "0");
    }
    tick();
    setInterval(tick, 1000);
  }

  // FAQ akkordeon & Aloqa formasi (about.html)
  function initAboutPage() {
    document.querySelectorAll(".faq-question").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = btn.closest(".faq-item");
        item?.classList.toggle("open");
      });
    });

    const contactForm = document.getElementById("contactForm");
    if (contactForm) {
      contactForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = document.getElementById("contactName").value.trim();
        const phone = document.getElementById("contactPhone").value.trim();
        const msg = document.getElementById("contactMessage").value.trim();

        await sendToTelegram(
          `📩 <b>YANGI XABAR — apple sayti</b>\n👤 ${name}\n📞 ${phone}\n💬 ${msg}`
        );
        contactForm.reset();
        showToast("Xabaringiz yuborildi!", "success");
      });
    }
  }

  // Umumiy UI funksiyalar
  function initCommonUI() {
    // Preloader
    const preloader = document.getElementById("preloader");
    if (preloader) {
      setTimeout(() => preloader.classList.add("hide"), 350);
    }

    // Yilni yangilash
    const yearEl = document.getElementById("currentYear");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    // Mobil menyu
    const mobileBtn = document.getElementById("mobileMenuBtn");
    const mainNav = document.getElementById("mainNav");
    mobileBtn?.addEventListener("click", () => {
      mainNav?.classList.toggle("open");
    });

    // Scroll effektlari
    const header = document.getElementById("siteHeader");
    const scrollBtn = document.getElementById("scrollTopBtn");
    window.addEventListener("scroll", () => {
      const y = window.scrollY;
      header?.classList.toggle("scrolled", y > 20);
      scrollBtn?.classList.toggle("show", y > 320);
    });
    scrollBtn?.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Newsletter form
    document.getElementById("newsletterForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      e.target.reset();
      showToast("Obuna bo'lganingiz uchun rahmat!", "success");
    });
  }

  // Ishga tushirish
  document.addEventListener("DOMContentLoaded", () => {
    initCommonUI();
    initTheme();
    initLanguage();
    updateBadges();
    initModals();
    initCountdown();
    initHomePage();
    initCatalogPage();
    initFavoritesPage();
    initCartPage();
    initAboutPage();
  });
})();