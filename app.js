import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const db = createClient(
  'https://ijogdpaszhnfyldncfsd.supabase.co',
  'sb_publishable_BORlzIad-ftbAe2UjqYagA_V-p5zhAl'
);

const $ = (selector) => document.querySelector(selector);

const authStatus = $('#auth-status');
const authForms = $('#auth-forms');
const userPanel = $('#user-panel');
const userInfo = $('#user-info');
const status = $('#status');
const list = $('#products-list');

const searchInput = $('#search-input');
const categoryFilter = $('#category-filter');
const sortSelect = $('#sort-select');

const adminPanel = $('#admin-panel');
const formStatus = $('#form-status');
const productForm = $('#product-form');
const productIdInput = $('#product-id');
const nameInput = $('#name');
const brandInput = $('#brand');
const categoryInput = $('#category');
const priceInput = $('#price');
const saveButton = $('#save-button');
const cancelButton = $('#cancel-button');

let isAdmin = false;
let products = [];

function resetProductForm() {
  productForm.reset();
  productIdInput.value = '';
  saveButton.textContent = 'Додати товар';
  cancelButton.hidden = true;
}

function setAdminState(value) {
  isAdmin = value;
  adminPanel.hidden = !value;
  if (!value) resetProductForm();
}

function showProducts() {
  list.replaceChildren();

  const searchTerm = searchInput.value.trim().toLowerCase();
  const selectedCategory = categoryFilter.value;
  const [sortField, sortDir] = sortSelect.value.split('-');

  // Пошук та фільтрація
  let filtered = products.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchTerm) ||
      item.brand.toLowerCase().includes(searchTerm);
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Сортування
  filtered.sort((a, b) => {
    if (sortField === 'id') {
      return sortDir === 'asc' ? a.id - b.id : b.id - a.id;
    }
    if (sortField === 'price') {
      return sortDir === 'asc' ? Number(a.price) - Number(b.price) : Number(b.price) - Number(a.price);
    }
    const comparison = a[sortField].localeCompare(b[sortField], 'uk');
    return sortDir === 'asc' ? comparison : -comparison;
  });

  if (filtered.length === 0) {
    status.textContent = products.length === 0
      ? 'Записів у базі даних немає.'
      : 'За вашим запитом товарів не знайдено.';
    return;
  }

  for (const product of filtered) {
    const li = document.createElement('li');
    li.className = 'product-item';

    const infoWrapper = document.createElement('div');
    const titleEl = document.createElement('strong');
    titleEl.textContent = `${product.brand} ${product.name}`;

    const metaEl = document.createElement('div');
    metaEl.className = 'product-meta';
    metaEl.textContent = `Категорія: ${product.category}`;

    infoWrapper.append(titleEl, metaEl);

    const rightWrapper = document.createElement('div');
    rightWrapper.className = 'product-right';

    const priceEl = document.createElement('span');
    priceEl.className = 'product-price';
    priceEl.textContent = `${Number(product.price).toLocaleString('uk-UA')} грн`;
    rightWrapper.append(priceEl);

    if (isAdmin) {
      const actions = document.createElement('div');
      actions.className = 'product-actions';

      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'btn-secondary';
      editButton.textContent = 'Редагувати';
      editButton.addEventListener('click', () => startEditing(product));

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'btn-danger';
      deleteButton.textContent = 'Видалити';
      deleteButton.addEventListener('click', () => deleteProduct(product.id, deleteButton));

      actions.append(editButton, deleteButton);
      rightWrapper.append(actions);
    }

    li.append(infoWrapper, rightWrapper);
    list.append(li);
  }

  status.textContent = `Відображено товарів: ${filtered.length} із ${products.length}`;
}

async function loadProducts() {
  status.textContent = 'Завантаження товарів...';
  list.replaceChildren();
  try {
    const { data, error } = await db
      .from('products')
      .select('id, name, brand, category, price')
      .order('id', { ascending: true });

    if (error) throw error;
    products = data ?? [];
    showProducts();
  } catch (error) {
    console.error('Помилка читання:', error);
    products = [];
    status.textContent = 'Не вдалося завантажити товари. Перевірте з’єднання або політики RLS.';
  }
}

async function updateAuthState() {
  setAdminState(false);
  userPanel.hidden = true;
  authForms.hidden = true;

  try {
    const { data, error } = await db.auth.getUser();
    if (error || !data.user) {
      authForms.hidden = false;
      authStatus.textContent = 'Статус: гість (вхід не виконано). Доступний лише перегляд каталогу.';
      return;
    }

    userInfo.textContent = `Поточний користувач: ${data.user.email}`;
    userPanel.hidden = false;

    try {
      const { data: result, error: roleError } = await db.rpc('check_admin');
      if (roleError) throw roleError;

      setAdminState(result === true);
      authStatus.textContent = isAdmin
        ? 'Виконано вхід адміністратора (повний доступ CRUD).'
        : 'Виконано вхід звичайного користувача (лише читання).';
    } catch (roleError) {
      console.error('Помилка перевірки ролі:', roleError);
      authStatus.textContent = 'Вхід виконано, але роль не вдалося перевірити.';
    }
  } catch (error) {
    console.error('Помилка автентифікації:', error);
    authForms.hidden = false;
    authStatus.textContent = 'Не вдалося перевірити сеанс.';
  } finally {
    await loadProducts();
  }
}

$('#register-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  authStatus.textContent = 'Реєстрація...';

  try {
    const { data, error } = await db.auth.signUp({
      email: $('#register-email').value.trim(),
      password: $('#register-password').value
    });

    if (error) throw error;
    form.reset();

    if (data.session) {
      await updateAuthState();
    } else {
      authStatus.textContent = 'Реєстрація успішна! Перевірте пошту для підтвердження або увійдіть.';
    }
  } catch (error) {
    console.error('Помилка реєстрації:', error);
    authStatus.textContent = `Помилка реєстрації: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  authStatus.textContent = 'Виконується вхід...';

  try {
    const { error } = await db.auth.signInWithPassword({
      email: $('#login-email').value.trim(),
      password: $('#login-password').value
    });

    if (error) throw error;
    form.reset();
    await updateAuthState();
  } catch (error) {
    console.error('Помилка входу:', error);
    authStatus.textContent = 'Не вдалося виконати вхід. Перевірте email або пароль.';
  } finally {
    button.disabled = false;
  }
});

$('#logout-button').addEventListener('click', async () => {
  const logoutBtn = $('#logout-button');
  logoutBtn.disabled = true;
  try {
    const { error } = await db.auth.signOut();
    if (error) throw error;
    await updateAuthState();
  } catch (error) {
    console.error('Помилка виходу:', error);
    authStatus.textContent = 'Не вдалося завершити сеанс.';
  } finally {
    logoutBtn.disabled = false;
  }
});

function startEditing(product) {
  if (!isAdmin) return;
  productIdInput.value = String(product.id);
  nameInput.value = product.name;
  brandInput.value = product.brand;
  categoryInput.value = product.category;
  priceInput.value = String(product.price);
  saveButton.textContent = 'Зберегти зміни';
  cancelButton.hidden = false;
  formStatus.textContent = `Редагування товару №${product.id}`;
  nameInput.focus();
}

cancelButton.addEventListener('click', () => {
  resetProductForm();
  formStatus.textContent = '';
});

productForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!isAdmin) return;

  const name = nameInput.value.trim();
  const brand = brandInput.value.trim();
  const category = categoryInput.value;
  const price = parseFloat(priceInput.value);
  const productId = productIdInput.value;

  if (!name || name.length > 150 || !brand || brand.length > 100 || isNaN(price) || price <= 0) {
    formStatus.textContent = 'Перевірте коректність заповнення всіх полів форми.';
    return;
  }

  saveButton.disabled = true;
  formStatus.textContent = 'Збереження запису...';

  try {
    const query = productId
      ? db.from('products').update({ name, brand, category, price }).eq('id', Number(productId))
      : db.from('products').insert({ name, brand, category, price });

    const { error } = await query;
    if (error) throw error;

    resetProductForm();
    await loadProducts();
    formStatus.textContent = productId ? 'Зміни успішно збережено.' : 'Новий товар додано.';
  } catch (error) {
    console.error('Помилка збереження:', error);
    formStatus.textContent = `Помилка збереження: ${error.message}`;
  } finally {
    saveButton.disabled = false;
  }
});

async function deleteProduct(productId, btn) {
  if (!isAdmin || !confirm('Видалити вибраний товар із каталогу?')) return;

  btn.disabled = true;
  formStatus.textContent = 'Видалення товару...';

  try {
    const { error } = await db.from('products').delete().eq('id', productId);
    if (error) throw error;

    if (Number(productIdInput.value) === productId) resetProductForm();
    await loadProducts();
    formStatus.textContent = 'Товар видалено.';
  } catch (error) {
    console.error('Помилка видалення:', error);
    formStatus.textContent = `Не вдалося видалити товар: ${error.message}`;
    btn.disabled = false;
  }
}

searchInput.addEventListener('input', showProducts);
categoryFilter.addEventListener('change', showProducts);
sortSelect.addEventListener('change', showProducts);

await updateAuthState();
