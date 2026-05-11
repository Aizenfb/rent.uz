/* ============================================================
   RENT UZ — JAVASCRIPT
   ============================================================ */

// ============================================
// СОСТОЯНИЕ
// ============================================
let currentLang = localStorage.getItem('rentuz_lang') || 'ru';
let allItems = [];
let allUsers = [];
let allReviews = [];
let currentUser = null;
let currentCategory = 'all';
let selectedRating = 5;
let currentBookingItem = null;
let favorites = JSON.parse(localStorage.getItem('rentuz_favorites') || '[]');

// ============================================
// I18N — переключение языков
// ============================================
function t(key) {
  return TRANSLATIONS[currentLang]?.[key] || TRANSLATIONS['ru'][key] || key;
}

function setLang(lang) {
  if (!TRANSLATIONS[lang]) return;
  currentLang = lang;
  localStorage.setItem('rentuz_lang', lang);
  applyTranslations();
  // Перерисуем динамические части
  renderFeatured();
  renderCatalog();
  renderReviews();
  if (!document.getElementById('page-profile').classList.contains('hidden')) renderProfile();
  if (!document.getElementById('page-item').classList.contains('hidden') && currentBookingItem) {
    openItem(currentBookingItem);
  }
  // Обновим флаг
  const flags = { ru: '🇷🇺', uz: '🇺🇿', en: '🇬🇧' };
  const codes = { ru: 'RU', uz: 'UZ', en: 'EN' };
  document.getElementById('currentLangFlag').textContent = flags[lang];
  document.getElementById('currentLangCode').textContent = codes[lang];
  // Обновим html lang
  document.documentElement.lang = lang;
  // Закроем меню
  document.getElementById('langMenu').classList.add('hidden');
  // Конвертируем эмодзи в SVG
  window.applyTwemoji?.();
}

function applyTranslations() {
  // Текстовые элементы
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const translation = t(key);
    if (translation) el.textContent = translation;
  });
  // Плейсхолдеры
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    const translation = t(key);
    if (translation) el.placeholder = translation;
  });
  // Применяем Twemoji ко всем обновлённым текстам
  window.applyTwemoji?.();
}

function toggleLangMenu() {
  document.getElementById('langMenu').classList.toggle('hidden');
}

// Закрыть меню при клике вне
document.addEventListener('click', (e) => {
  if (!e.target.closest('.lang-switcher')) {
    document.getElementById('langMenu')?.classList.add('hidden');
  }
  if (!e.target.closest('#profileMenu')) {
    document.getElementById('profileDropdown')?.classList.add('hidden');
  }
});

// ============================================
// НАВИГАЦИЯ ПО СТРАНИЦАМ
// ============================================
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  const page = document.getElementById('page-' + name);
  if (page) {
    page.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (name === 'catalog') renderCatalog();
    if (name === 'profile') {
      if (!currentUser) {
        showPage('login');
        showToast(t('add.needLogin'), '⚠️');
        return;
      }
      renderProfile();
    }
    if (name === 'add') {
      if (!currentUser) {
        showPage('login');
        showToast(t('add.needLogin'), '⚠️');
        return;
      }
    }
  }

  // Закроем мобильное меню
  document.getElementById('mobileMenu')?.classList.add('hidden');
  // Закроем профиль dropdown
  document.getElementById('profileDropdown')?.classList.add('hidden');
}

function toggleMobileMenu() {
  document.getElementById('mobileMenu').classList.toggle('hidden');
}

function toggleProfileMenu() {
  document.getElementById('profileDropdown').classList.toggle('hidden');
}

// ============================================
// ХРАНИЛИЩЕ
// ============================================
function loadItems() {
  const userItems = JSON.parse(localStorage.getItem('rentuz_items') || '[]');
  allItems = [...SEED_ITEMS, ...userItems];
}

function saveUserItems() {
  const userItems = allItems.filter(item => item.userAdded);
  localStorage.setItem('rentuz_items', JSON.stringify(userItems));
}

function loadUsers() {
  allUsers = JSON.parse(localStorage.getItem('rentuz_users') || '[]');
}

function saveUsers() {
  localStorage.setItem('rentuz_users', JSON.stringify(allUsers));
}

function loadReviews() {
  const userReviews = JSON.parse(localStorage.getItem('rentuz_reviews') || '[]');
  allReviews = [...userReviews, ...SEED_REVIEWS];
}

function saveUserReviews() {
  const userReviews = allReviews.filter(r => r.userAdded);
  localStorage.setItem('rentuz_reviews', JSON.stringify(userReviews));
}

function loadCurrentUser() {
  const data = localStorage.getItem('rentuz_currentUser');
  currentUser = data ? JSON.parse(data) : null;
  updateAuthUI();
}

function updateAuthUI() {
  const authButtons = document.getElementById('authButtons');
  const profileMenu = document.getElementById('profileMenu');
  const mobileAuth = document.getElementById('mobileAuth');

  if (currentUser) {
    authButtons.classList.add('hidden');
    profileMenu.classList.remove('hidden');
    profileMenu.classList.add('flex');

    document.getElementById('profileAvatar').textContent = currentUser.name[0].toUpperCase();
    document.getElementById('profileName').textContent = currentUser.name;

    if (mobileAuth) {
      mobileAuth.innerHTML = `
        <a href="#" onclick="showPage('profile'); toggleMobileMenu(); return false;" class="block py-3 px-4 bg-sand rounded-2xl font-semibold text-center">${t('nav.profile')}</a>
        <a href="#" onclick="logout(); toggleMobileMenu(); return false;" class="block py-3 px-4 text-clay font-semibold text-center">${t('nav.logout')}</a>
      `;
    }
  } else {
    authButtons.classList.remove('hidden');
    authButtons.classList.add('md:flex');
    profileMenu.classList.add('hidden');
    profileMenu.classList.remove('flex');
  }
}

// ============================================
// ХЕЛПЕРЫ
// ============================================
function formatPrice(n) {
  return new Intl.NumberFormat('ru-RU').format(n);
}

function escapeHtml(s) {
  const div = document.createElement('div');
  div.textContent = String(s);
  return div.innerHTML;
}

function getMultilingual(field, lang) {
  if (typeof field === 'string') return field;
  if (typeof field === 'object' && field !== null) {
    return field[lang] || field['ru'] || field['en'] || Object.values(field)[0];
  }
  return '';
}

// ============================================
// КАРТОЧКА ТОВАРА
// ============================================
function createItemCard(item) {
  const title = escapeHtml(getMultilingual(item.title, currentLang));
  const location = escapeHtml(getMultilingual(item.location, currentLang));
  const catKey = `cat.${item.category}`;
  const catLabel = t(catKey);
  const isFav = favorites.includes(item.id);

  return `
    <div class="item-card" onclick="openItem(${item.id})">
      <div class="item-card-image">
        <img src="${item.image}" alt="${title}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&h=400&fit=crop'" />
        <span class="item-card-badge">${catLabel}</span>
        <button class="item-fav ${isFav ? 'active' : ''}" onclick="event.stopPropagation(); toggleFavorite(${item.id}, this)" aria-label="favorite">
          ${isFav ? '❤️' : '🤍'}
        </button>
      </div>
      <div class="item-card-body">
        <h3 class="item-card-title">${title}</h3>
        <div class="item-card-meta">
          <span>📍 ${location}</span>
          <span>•</span>
          <span class="text-mustard font-semibold">★ ${item.rating}</span>
          <span class="text-ink/40">(${item.reviews})</span>
        </div>
        <div class="item-card-footer">
          <div>
            <span class="item-card-price">${formatPrice(item.price)}</span>
            <span class="item-card-price-unit"> ${t('card.perDay')}</span>
          </div>
          <button class="item-card-btn">${t('card.details')} →</button>
        </div>
      </div>
    </div>
  `;
}

// ============================================
// ИЗБРАННОЕ
// ============================================
function toggleFavorite(itemId, btnEl) {
  const idx = favorites.indexOf(itemId);
  if (idx === -1) {
    favorites.push(itemId);
    if (btnEl) {
      btnEl.classList.add('active');
      btnEl.textContent = '❤️';
    }
  } else {
    favorites.splice(idx, 1);
    if (btnEl) {
      btnEl.classList.remove('active');
      btnEl.textContent = '🤍';
    }
  }
  localStorage.setItem('rentuz_favorites', JSON.stringify(favorites));
}

// ============================================
// SKELETON LOADING
// ============================================
function createSkeletonCard() {
  return `
    <div class="skeleton-card">
      <div class="skeleton-image"></div>
      <div class="item-card-body">
        <div class="skeleton-line"></div>
        <div class="skeleton-line short"></div>
        <div class="skeleton-line tiny"></div>
      </div>
    </div>
  `;
}

function showSkeletons(gridId, count = 4) {
  const grid = document.getElementById(gridId);
  if (!grid) return;
  grid.innerHTML = Array(count).fill(0).map(() => createSkeletonCard()).join('');
}

// ============================================
// HOME — featured
// ============================================
function renderFeatured() {
  const grid = document.getElementById('featuredItems');
  if (!grid) return;
  // Skeleton fade-in
  showSkeletons('featuredItems', 4);
  setTimeout(() => {
    const featured = [...allItems].sort((a, b) => b.rating - a.rating).slice(0, 4);
    grid.innerHTML = featured.map(createItemCard).join('');
    window.applyTwemoji?.();
  }, 350);
}

// ============================================
// КАТАЛОГ
// ============================================
function renderCatalog() {
  const grid = document.getElementById('catalogGrid');
  const empty = document.getElementById('emptyCatalog');
  const count = document.getElementById('catalogCount');
  if (!grid) return;

  let filtered = [...allItems];

  // Фильтр по категории
  if (currentCategory !== 'all') {
    filtered = filtered.filter(item => item.category === currentCategory);
  }

  // Поиск
  const search = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';
  if (search) {
    filtered = filtered.filter(item => {
      const title = getMultilingual(item.title, currentLang).toLowerCase();
      const desc = getMultilingual(item.description, currentLang).toLowerCase();
      const loc = getMultilingual(item.location, currentLang).toLowerCase();
      return title.includes(search) || desc.includes(search) || loc.includes(search);
    });
  }

  // Сортировка
  const sort = document.getElementById('sortSelect')?.value || 'new';
  if (sort === 'priceUp') filtered.sort((a, b) => a.price - b.price);
  if (sort === 'priceDown') filtered.sort((a, b) => b.price - a.price);
  if (sort === 'rating') filtered.sort((a, b) => b.rating - a.rating);
  if (sort === 'new') filtered.sort((a, b) => b.id - a.id);

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty?.classList.remove('hidden');
    count.textContent = '';
  } else {
    empty?.classList.add('hidden');
    grid.innerHTML = filtered.map(createItemCard).join('');
    count.textContent = `${t('catalog.found')}: ${filtered.length} ${t('cat.items')}`;
    window.applyTwemoji?.();
  }
}

function filterCategory(cat) {
  currentCategory = cat;
  showPage('catalog');
  // Активная кнопка
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.cat === cat);
  });
  setTimeout(renderCatalog, 50);
}

// ============================================
// ДЕТАЛИ ТОВАРА
// ============================================
function openItem(id) {
  const item = allItems.find(i => i.id === id);
  if (!item) return;

  currentBookingItem = id;

  const container = document.getElementById('itemDetails');
  const title = escapeHtml(getMultilingual(item.title, currentLang));
  const description = escapeHtml(getMultilingual(item.description, currentLang));
  const location = escapeHtml(getMultilingual(item.location, currentLang));
  const owner = escapeHtml(item.owner || '');
  const catLabel = t(`cat.${item.category}`);
  const images = item.images || [item.image];

  const today = new Date().toISOString().split('T')[0];

  container.innerHTML = `
    <div class="grid lg:grid-cols-2 gap-10">
      <!-- Галерея -->
      <div>
        <div class="item-detail-image mb-4" id="mainItemImage">
          <img src="${images[0]}" alt="${title}" />
        </div>
        ${images.length > 1 ? `
          <div class="grid grid-cols-3 gap-3">
            ${images.map((img, idx) => `
              <div class="thumb ${idx === 0 ? 'active' : ''}" onclick="changeMainImage('${img}', this)">
                <img src="${img}" alt="" />
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <!-- Информация -->
      <div>
        <span class="inline-block px-3 py-1 bg-clay/10 text-clay rounded-full text-xs font-bold uppercase tracking-wider mb-4">${catLabel}</span>
        <h1 class="font-display text-4xl md:text-5xl font-bold leading-tight mb-3">${title}</h1>

        <div class="flex items-center gap-4 mb-6 text-sm">
          <span class="text-ink/60">📍 ${location}</span>
          <span class="text-mustard font-bold">★ ${item.rating}</span>
          <span class="text-ink/50">${item.reviews} ${t('card.reviews')}</span>
        </div>

        <div class="bg-sand rounded-2xl p-6 mb-6">
          <div class="flex items-baseline gap-2 mb-2">
            <span class="font-display text-5xl font-bold">${formatPrice(item.price)}</span>
            <span class="text-ink/60 font-semibold">${t('card.perDay')}</span>
          </div>
          <p class="text-sm text-ink/60">${t('item.deposit')}: ${formatPrice(item.price * 3)} ${t('item.depositReturn')}</p>
        </div>

        <h3 class="font-display text-xl font-bold mb-2">${t('item.description')}</h3>
        <p class="text-ink/70 leading-relaxed mb-6">${description}</p>

        <!-- Арендодатель -->
        <div class="flex items-center gap-4 p-4 bg-cream rounded-2xl border border-ink/10 mb-6">
          <div class="w-12 h-12 rounded-full bg-forest text-cream flex items-center justify-center font-display font-bold text-xl">${owner[0] || '?'}</div>
          <div>
            <div class="text-xs uppercase tracking-wider text-ink/50 font-bold">${t('item.owner')}</div>
            <div class="font-display font-bold">${owner}</div>
          </div>
          <span class="ml-auto text-xs bg-forest/10 text-forest px-3 py-1 rounded-full font-bold">✓ ${t('item.verified')}</span>
        </div>

        <!-- Даты -->
        <div class="grid grid-cols-2 gap-3 mb-6">
          <div>
            <label class="form-label">${t('item.dateStart')}</label>
            <input type="date" id="dateStart" min="${today}" value="${today}" class="form-input" />
          </div>
          <div>
            <label class="form-label">${t('item.dateEnd')}</label>
            <input type="date" id="dateEnd" min="${today}" class="form-input" />
          </div>
        </div>

        <!-- CTA -->
        <button onclick="openBookingModal(${item.id})" class="btn-primary w-full justify-center text-lg py-5 mb-4">${t('item.rent')}</button>

        <!-- Гарантии -->
        <div class="grid grid-cols-2 gap-3 text-xs text-ink/60">
          <div class="flex items-center gap-2">🛡️ ${t('item.safe')}</div>
          <div class="flex items-center gap-2">↩️ ${t('item.return')}</div>
        </div>
      </div>
    </div>
  `;

  // Установим dateEnd = +1 день
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  document.getElementById('dateEnd').value = tomorrow.toISOString().split('T')[0];

  // Похожие товары (та же категория, исключая текущий)
  const related = allItems
    .filter(i => i.category === item.category && i.id !== item.id)
    .slice(0, 4);

  if (related.length > 0) {
    const relatedHTML = `
      <div class="related-items-section">
        <h2 class="font-display text-3xl md:text-4xl font-bold mb-8">${t('related.title')}</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          ${related.map(createItemCard).join('')}
        </div>
      </div>
    `;
    container.insertAdjacentHTML('beforeend', relatedHTML);
  }

  showPage('item');
  window.applyTwemoji?.();
}

function changeMainImage(src, thumbEl) {
  const main = document.querySelector('#mainItemImage img');
  if (main) main.src = src;
  document.querySelectorAll('.thumb').forEach(t => t.classList.remove('active'));
  thumbEl?.classList.add('active');
}

// ============================================
// БРОНИРОВАНИЕ
// ============================================
function openBookingModal(itemId) {
  const item = allItems.find(i => i.id === itemId);
  if (!item) return;

  if (!currentUser) {
    showToast(t('add.needLogin'), '⚠️');
    showPage('login');
    return;
  }

  const start = document.getElementById('dateStart')?.value;
  const end = document.getElementById('dateEnd')?.value;

  let days = 1;
  if (start && end) {
    const d1 = new Date(start);
    const d2 = new Date(end);
    days = Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
  }

  const rentTotal = item.price * days;
  const deposit = item.price * 3;
  const total = rentTotal + deposit;

  const title = escapeHtml(getMultilingual(item.title, currentLang));

  document.getElementById('bookingContent').innerHTML = `
    <div class="text-center mb-6">
      <div class="text-5xl mb-3">🎉</div>
      <h2 class="font-display text-3xl font-bold mb-1">${t('book.title')}</h2>
      <p class="text-ink/60 text-sm">${t('book.subtitle')}</p>
    </div>

    <div class="bg-sand rounded-2xl p-5 mb-5">
      <p class="font-display text-xl font-bold mb-1">${title}</p>
      <p class="text-sm text-ink/60">📅 ${start} → ${end} (${days} ${t('book.days')})</p>
    </div>

    <div class="space-y-3 mb-6">
      <div class="flex justify-between text-sm">
        <span>${formatPrice(item.price)} × ${days} ${t('book.days')}</span>
        <span class="font-semibold">${formatPrice(rentTotal)}</span>
      </div>
      <div class="flex justify-between text-sm">
        <span>${t('book.depositReturn')}</span>
        <span class="font-semibold">${formatPrice(deposit)}</span>
      </div>
      <div class="border-t border-ink/10 pt-3 flex justify-between items-baseline">
        <span class="font-display font-bold text-lg">${t('book.total')}</span>
        <span class="font-display text-3xl font-bold text-clay">${formatPrice(total)}</span>
      </div>
    </div>

    <button onclick="confirmBooking()" class="btn-primary w-full justify-center mb-2">${t('book.confirm')}</button>
    <button onclick="closeModal('bookingModal')" class="w-full py-3 text-sm font-semibold text-ink/60 hover:text-clay">${t('book.cancel')}</button>
  `;

  document.getElementById('bookingModal').classList.remove('hidden');
}

function confirmBooking() {
  closeModal('bookingModal');
  showToast(t('book.success'), '✓');
}

function closeModal(id) {
  document.getElementById(id)?.classList.add('hidden');
}

// ============================================
// ДОБАВЛЕНИЕ ТОВАРА
// ============================================
let uploadedImageBase64 = null;

function setupAddForm() {
  const fileInput = document.getElementById('itemImageFile');
  const dropZone = document.getElementById('dropZone');

  if (!fileInput) return;

  // Файл выбран
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleImageFile(file);
  });

  // Drag & drop
  ['dragenter', 'dragover'].forEach(evt => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach(evt => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.remove('dragover');
    });
  });
  dropZone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) handleImageFile(file);
  });

  // Submit формы
  document.getElementById('addItemForm').addEventListener('submit', (e) => {
    e.preventDefault();
    handleAddItem();
  });
}

function handleImageFile(file) {
  if (file.size > 5 * 1024 * 1024) {
    showToast('Файл больше 5 МБ', '⚠️');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    uploadedImageBase64 = e.target.result;
    document.getElementById('previewImg').src = uploadedImageBase64;
    document.getElementById('dropZoneEmpty').classList.add('hidden');
    document.getElementById('dropZonePreview').classList.remove('hidden');
    // Очистим URL поле
    document.getElementById('itemImageUrl').value = '';
  };
  reader.readAsDataURL(file);
}

function clearImage() {
  uploadedImageBase64 = null;
  document.getElementById('itemImageFile').value = '';
  document.getElementById('dropZoneEmpty').classList.remove('hidden');
  document.getElementById('dropZonePreview').classList.add('hidden');
}

function handleAddItem() {
  if (!currentUser) {
    showToast(t('add.needLogin'), '⚠️');
    showPage('login');
    return;
  }

  const title = document.getElementById('itemTitle').value.trim();
  const category = document.getElementById('itemCategory').value;
  const description = document.getElementById('itemDescription').value.trim();
  const price = parseInt(document.getElementById('itemPrice').value);
  const location = document.getElementById('itemLocation').value.trim();
  const urlImage = document.getElementById('itemImageUrl').value.trim();

  // Картинка: загруженная > URL > заглушка
  let image = uploadedImageBase64 || urlImage;
  if (!image) {
    // Заглушка по категории
    const fallbacks = {
      electronics: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=900&h=700&fit=crop',
      tools: 'https://images.unsplash.com/photo-1530124566582-a618bc2615dc?w=900&h=700&fit=crop',
      sport: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=900&h=700&fit=crop',
      clothes: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=900&h=700&fit=crop',
      transport: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?w=900&h=700&fit=crop',
      events: 'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?w=900&h=700&fit=crop',
      other: 'https://images.unsplash.com/photo-1519642918688-7e43b19245d8?w=900&h=700&fit=crop',
    };
    image = fallbacks[category] || fallbacks.other;
  }

  const newItem = {
    id: Date.now(),
    category,
    price,
    image,
    images: [image],
    location: { ru: location, uz: location, en: location },
    title: { ru: title, uz: title, en: title },
    description: { ru: description, uz: description, en: description },
    owner: currentUser.name,
    ownerEmail: currentUser.email,
    rating: 5.0,
    reviews: 0,
    userAdded: true,
  };

  allItems.unshift(newItem);
  saveUserItems();
  showToast(t('add.success'), '✓');

  // Сброс формы
  document.getElementById('addItemForm').reset();
  clearImage();

  // Перейти к товару
  setTimeout(() => openItem(newItem.id), 600);
}

// ============================================
// АВТОРИЗАЦИЯ
// ============================================
function setupAuthForms() {
  document.getElementById('loginForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const password = document.getElementById('loginPassword').value;

    const user = allUsers.find(u => u.email.toLowerCase() === email && u.password === password);
    if (!user) {
      showToast(t('auth.invalidCreds'), '⚠️');
      return;
    }

    currentUser = user;
    localStorage.setItem('rentuz_currentUser', JSON.stringify(user));
    updateAuthUI();
    showToast(t('auth.loginSuccess'), '👋');

    e.target.reset();
    setTimeout(() => showPage('home'), 800);
  });

  document.getElementById('registerForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const phone = document.getElementById('regPhone').value.trim();
    const password = document.getElementById('regPassword').value;

    if (allUsers.find(u => u.email.toLowerCase() === email)) {
      showToast(t('auth.emailExists'), '⚠️');
      return;
    }

    const user = { name, email, phone, password, joinedAt: new Date().toISOString() };
    allUsers.push(user);
    saveUsers();

    currentUser = user;
    localStorage.setItem('rentuz_currentUser', JSON.stringify(user));
    updateAuthUI();
    showToast(t('auth.regSuccess'), '🎉');

    e.target.reset();
    setTimeout(() => showPage('home'), 800);
  });
}

function logout() {
  currentUser = null;
  localStorage.removeItem('rentuz_currentUser');
  updateAuthUI();
  showToast(t('auth.logoutSuccess'), '👋');
  showPage('home');
}

// ============================================
// ПРОФИЛЬ
// ============================================
function renderProfile() {
  if (!currentUser) {
    showPage('login');
    return;
  }

  document.getElementById('profileBigName').textContent = currentUser.name;
  document.getElementById('profileBigEmail').textContent = currentUser.email;
  document.getElementById('profileBigAvatar').textContent = currentUser.name[0].toUpperCase();

  const myItems = allItems.filter(i => i.ownerEmail === currentUser.email);
  const grid = document.getElementById('profileItemsGrid');
  const empty = document.getElementById('profileEmpty');

  if (myItems.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
  } else {
    empty.classList.add('hidden');
    grid.innerHTML = myItems.map(item => {
      const title = escapeHtml(getMultilingual(item.title, currentLang));
      return `
        <div class="bg-sand rounded-2xl overflow-hidden border border-ink/5">
          <div class="aspect-video relative">
            <img src="${item.image}" alt="${title}" class="w-full h-full object-cover" />
          </div>
          <div class="p-4">
            <h4 class="font-display font-bold text-lg mb-1 line-clamp-2">${title}</h4>
            <p class="text-sm text-ink/60 mb-3">${formatPrice(item.price)} ${t('card.perDay')}</p>
            <div class="flex gap-2">
              <button onclick="openItem(${item.id})" class="flex-1 px-3 py-2 bg-ink text-cream rounded-full text-xs font-bold">${t('card.details')}</button>
              <button onclick="deleteMyItem(${item.id})" class="px-3 py-2 bg-clay/10 text-clay rounded-full text-xs font-bold">${t('profile.delete')}</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }
}

function deleteMyItem(id) {
  if (!confirm(t('profile.deleteConfirm'))) return;
  allItems = allItems.filter(i => i.id !== id);
  saveUserItems();
  showToast(t('profile.deleted'), '🗑️');
  renderProfile();
}

// ============================================
// ОТЗЫВЫ
// ============================================
function renderReviews() {
  const grid = document.getElementById('reviewsGrid');
  if (!grid) return;

  if (allReviews.length === 0) {
    grid.innerHTML = `<p class="col-span-full text-center text-ink/60 py-12">${t('rev.empty')}</p>`;
    return;
  }

  grid.innerHTML = allReviews.slice(0, 6).map(review => {
    const text = escapeHtml(getMultilingual(review.text, currentLang));
    const name = escapeHtml(review.name);
    const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);

    return `
      <div class="review-card">
        <div class="review-stars mb-3">${stars}</div>
        <p class="text-ink/80 leading-relaxed mb-5 relative z-10">"${text}"</p>
        <div class="flex items-center gap-3 pt-4 border-t border-ink/5">
          ${review.avatar
            ? `<img src="${review.avatar}" alt="" class="w-10 h-10 rounded-full object-cover" />`
            : `<div class="w-10 h-10 rounded-full bg-clay text-cream flex items-center justify-center font-bold">${name[0]}</div>`
          }
          <div>
            <div class="font-display font-bold text-sm">${name}</div>
            <div class="text-xs text-ink/50">${review.date}</div>
          </div>
        </div>
      </div>
    `;
  }).join('');
  window.applyTwemoji?.();
}

function openReviewModal() {
  selectedRating = 5;
  updateStars();

  // Префилл имени для залогиненных
  if (currentUser) {
    document.getElementById('revName').value = currentUser.name;
  }

  document.getElementById('reviewModal').classList.remove('hidden');
}

function updateStars() {
  document.querySelectorAll('#ratingStars span').forEach(star => {
    const r = parseInt(star.dataset.rating);
    star.textContent = r <= selectedRating ? '★' : '☆';
    star.style.color = r <= selectedRating ? '#D4A24C' : '#ccc';
  });
}

function setupReviewForm() {
  // Звёзды
  document.querySelectorAll('#ratingStars span').forEach(star => {
    star.addEventListener('click', () => {
      selectedRating = parseInt(star.dataset.rating);
      updateStars();
    });
  });

  // Submit
  document.getElementById('reviewForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('revName').value.trim();
    const text = document.getElementById('revText').value.trim();

    const newReview = {
      id: Date.now(),
      name,
      rating: selectedRating,
      text: { ru: text, uz: text, en: text },
      date: new Date().toISOString().split('T')[0],
      userAdded: true,
    };

    allReviews.unshift(newReview);
    saveUserReviews();
    closeModal('reviewModal');
    showToast(t('rev.thanks'), '⭐');
    e.target.reset();
    selectedRating = 5;
    renderReviews();
  });
}

// ============================================
// КОНТАКТНАЯ ФОРМА
// ============================================
function setupContactForm() {
  document.getElementById('contactForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    showToast(t('contact.formSuccess'), '✉️');
    e.target.reset();
  });
}

// ============================================
// TOAST
// ============================================
let toastTimeout;
function showToast(text, icon = '✓') {
  const toast = document.getElementById('toast');
  document.getElementById('toastIcon').textContent = icon;
  document.getElementById('toastText').textContent = text;
  toast.classList.remove('hidden');
  window.applyTwemoji?.();
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.add('hidden'), 3500);
}

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  // Загружаем данные
  loadItems();
  loadUsers();
  loadReviews();
  loadCurrentUser();

  // Применяем язык
  applyTranslations();
  const flags = { ru: '🇷🇺', uz: '🇺🇿', en: '🇬🇧' };
  const codes = { ru: 'RU', uz: 'UZ', en: 'EN' };
  document.getElementById('currentLangFlag').textContent = flags[currentLang];
  document.getElementById('currentLangCode').textContent = codes[currentLang];
  document.documentElement.lang = currentLang;

  // Рендеры
  renderFeatured();
  renderReviews();

  // Формы
  setupAddForm();
  setupAuthForms();
  setupReviewForm();
  setupContactForm();

  // Закрытие модалок по клику на фон
  document.querySelectorAll('.modal').forEach(m => {
    m.addEventListener('click', (e) => {
      if (e.target === m) m.classList.add('hidden');
    });
  });

  // Esc для закрытия модалок
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    }
  });

  // Применяем тему
  applyTheme(localStorage.getItem('rentuz_theme') || 'dark');
});

// ============================================
// ТЕМА (LIGHT / DARK)
// ============================================
function applyTheme(theme) {
  const html = document.documentElement;
  if (theme === 'light') {
    html.classList.add('light');
    html.classList.remove('dark');
  } else {
    html.classList.add('dark');
    html.classList.remove('light');
  }
  localStorage.setItem('rentuz_theme', theme);
}

function toggleTheme() {
  const current = localStorage.getItem('rentuz_theme') || 'dark';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}
