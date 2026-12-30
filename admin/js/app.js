/* LoveNest Admin: UI controller. Data access goes through window.LoveNestApi only. */
(function () {
  'use strict';

  var api = window.LoveNestApi;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var flow = window.OrderStatus;

  var state = {
    users: [],
    products: [],
    orders: [],
    orderQuery: '',
    orderFilter: 'verify',
    openOrderId: null,
    productQuery: '',
    productCategory: 'all',
    userQuery: '',
    userRole: 'all',
    pendingImage: undefined, // undefined = unchanged, null = removed, { blob, url } = new photo
    imageBusy: false,
  };

  // ---------- helpers ----------

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function money(n) { return 'US$' + Number(n).toFixed(2); }
  function debounce(fn, wait) {
    var timer = null;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }
  function upsert(list, item) {
    var index = list.findIndex(function (x) { return x.id === item.id; });
    if (index === -1) list.unshift(item);
    else list[index] = item;
    return list;
  }
  function formatBytes(bytes) {
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }
  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function relativeDay(iso) {
    var days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return days + ' days ago';
    return formatDate(iso);
  }
  function initials(name) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('');
  }
  function categoryName(id) {
    var c = api.categories.find(function (x) { return x.id === id; });
    return c ? c.name : 'Uncategorised';
  }

  // ---------- appearance (light, dark or system, saved in the browser) ----------

  var THEME_ICONS = { light: 'bi-sun', dark: 'bi-moon-stars', system: 'bi-circle-half' };
  var THEME_LABELS = { light: 'Light', dark: 'Dark', system: 'System' };
  function syncThemeUI() {
    var theme = window.LoveNestTheme;
    if (!theme) return;
    var mode = theme.getMode();
    $$('[data-theme-mode]').forEach(function (btn) {
      var on = btn.dataset.themeMode === mode;
      btn.setAttribute('aria-checked', String(on));
      var check = $('.theme-check', btn);
      if (check) check.hidden = !on;
    });
    $$('[data-theme-toggle]').forEach(function (btn) {
      var icon = $('.theme-toggle-icon', btn);
      if (icon) icon.className = 'bi ' + (THEME_ICONS[mode] || THEME_ICONS.system) + ' theme-toggle-icon';
      btn.setAttribute('aria-label', 'Appearance: ' + (THEME_LABELS[mode] || THEME_LABELS.system));
      btn.title = 'Appearance: ' + (THEME_LABELS[mode] || THEME_LABELS.system);
    });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-theme-mode]');
    if (!btn || !window.LoveNestTheme) return;
    window.LoveNestTheme.setMode(btn.dataset.themeMode);
    syncThemeUI();
  });
  window.addEventListener('lovenest:themechange', syncThemeUI);
  syncThemeUI();

  // ---------- appearance (light, dark or system, saved in the browser) ----------

  var THEME_ICONS = { light: 'bi-sun', dark: 'bi-moon-stars', system: 'bi-circle-half' };
  var THEME_LABELS = { light: 'Light', dark: 'Dark', system: 'System' };
  function syncThemeUI() {
    var theme = window.LoveNestTheme;
    if (!theme) return;
    var mode = theme.getMode();
    $('[data-theme-mode]').forEach(function (btn) {
      var on = btn.dataset.themeMode === mode;
      btn.setAttribute('aria-checked', String(on));
      var check = $('.theme-check', btn);
      if (check) check.hidden = !on;
    });
    $('[data-theme-toggle]').forEach(function (btn) {
      var icon = $('.theme-toggle-icon', btn);
      if (icon) icon.className = 'bi ' + (THEME_ICONS[mode] || THEME_ICONS.system) + ' theme-toggle-icon';
      btn.setAttribute('aria-label', 'Appearance: ' + (THEME_LABELS[mode] || THEME_LABELS.system));
      btn.title = 'Appearance: ' + (THEME_LABELS[mode] || THEME_LABELS.system);
    });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-theme-mode]');
    if (!btn || !window.LoveNestTheme) return;
    window.LoveNestTheme.setMode(btn.dataset.themeMode);
    syncThemeUI();
  });
  window.addEventListener('lovenest:themechange', syncThemeUI);
  syncThemeUI();
  // ---------- validation (mirrors the mobile app's rules) ----------

  var EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
  var NAME_RE = /^[\p{L}][\p{L}\p{M} .'-]*$/u;

  var rules = {
    email: function (v) {
      v = v.trim();
      if (!v) return 'Enter an email address.';
      return v.length <= 254 && EMAIL_RE.test(v) && v.indexOf('..') === -1 ? null : 'Enter a valid email address.';
    },
    personName: function (v) {
      v = v.trim().replace(/\s+/g, ' ');
      if (!v) return 'Enter a full name.';
      if (v.length < 2) return 'This name looks too short.';
      if (v.length > 60) return 'Keep the name under 60 characters.';
      return NAME_RE.test(v) ? null : 'Use letters, spaces, hyphens or apostrophes only.';
    },
    password: function (v) {
      if (!v) return 'Enter a temporary password.';
      if (v.length < 8) return 'Use at least 8 characters.';
      if (v.length > 128) return 'Keep it under 128 characters.';
      if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Include at least one letter and one number.';
      return null;
    },
    productName: function (v) {
      v = v.trim();
      if (!v) return 'Enter a product name.';
      if (v.length < 2) return 'This name looks too short.';
      return v.length > 80 ? 'Keep the name under 80 characters.' : null;
    },
    categoryName: function (v) {
      v = v.trim();
      if (!v) return 'Enter a category name.';
      if (v.length < 2) return 'This name looks too short.';
      return v.length > 40 ? 'Keep the name under 40 characters.' : null;
    },
    price: function (v) {
      v = v.trim();
      if (!v) return 'Enter a price.';
      if (!/^\d{1,5}(\.\d{1,2})?$/.test(v)) return 'Enter a price like 25 or 25.50.';
      var n = Number(v);
      if (n <= 0) return 'The price must be more than zero.';
      return n > 10000 ? 'The price looks too high.' : null;
    },
    stock: function (v) {
      v = v.trim();
      if (!v) return null;
      return /^\d{1,5}$/.test(v) ? null : 'Enter a whole number for stock.';
    },
    description: function (v) {
      return v.trim().length > 500 ? 'Keep the description under 500 characters.' : null;
    },
  };

  function clearErrors(form) {
    $$('.field-error', form).forEach(function (el) { el.hidden = true; el.textContent = ''; });
    $$('.is-invalid-row', form).forEach(function (el) { el.classList.remove('is-invalid-row'); });
    $$('[aria-invalid]', form).forEach(function (el) { el.removeAttribute('aria-invalid'); });
  }
  function showErrors(form, errors, inputs) {
    var first = null;
    Object.keys(errors).forEach(function (key) {
      var msg = errors[key];
      if (!msg) return;
      var el = $('[data-error-for="' + key + '"]', form);
      if (el) {
        el.innerHTML = '<i class="bi bi-exclamation-circle" aria-hidden="true"></i>' + esc(msg);
        el.hidden = false;
      }
      var input = inputs && inputs[key];
      if (input) {
        input.setAttribute('aria-invalid', 'true');
        var row = input.closest('.field-row');
        if (row) row.classList.add('is-invalid-row');
        if (!first) first = input;
      }
    });
    if (first) first.focus();
    return Object.keys(errors).some(function (k) { return errors[k]; });
  }
  function showFieldErrors(form, fields, inputs) {
    var usable = {};
    var any = false;
    Object.keys(fields || {}).forEach(function (key) {
      var el = $('[data-error-for="' + key + '"]', form);
      if (el && fields[key]) { usable[key] = fields[key]; any = true; }
    });
    if (!any) return false;
    showErrors(form, usable, inputs);
    return true;
  }
  // Editing a field clears its own error so stale messages never linger.
  function clearFieldError(e) {
    var input = e.target;
    var map = input.form === productForm ? productInputs : input.form === userForm ? userInputs : input.form === categoryForm ? { name: categoryNameInput } : {};
    var key = Object.keys(map).find(function (k) { return map[k] === input; });
    if (!key) return;
    input.removeAttribute('aria-invalid');
    var row = input.closest('.field-row');
    if (row) row.classList.remove('is-invalid-row');
    var el = $('[data-error-for="' + key + '"]', input.form);
    if (el) el.hidden = true;
  }

  function setBusy(button, busy, busyLabel) {
    if (!button.dataset.label) button.dataset.label = button.innerHTML;
    button.disabled = busy;
    button.innerHTML = busy ? esc(busyLabel) : button.dataset.label;
  }

  // ---------- toast and confirm ----------

  var toastEl = $('#toast');
  var toast = new bootstrap.Toast(toastEl);
  function notify(message, isError) {
    toastEl.classList.toggle('is-error', !!isError);
    $('i', toastEl).className = isError ? 'bi bi-exclamation-circle-fill' : 'bi bi-check-circle-fill';
    $('#toast-text').textContent = message;
    toast.show();
  }

  var confirmModalEl = $('#confirm-modal');
  var confirmModal = new bootstrap.Modal(confirmModalEl);
  function confirmDestructive(title, message, actionLabel, cancelLabel) {
    $('#confirm-title').textContent = title;
    $('#confirm-message').textContent = message;
    $('#confirm-ok').textContent = actionLabel || 'Delete';
    $('#confirm-cancel').textContent = cancelLabel || 'Cancel';
    return new Promise(function (resolve) {
      var accepted = false;
      var ok = $('#confirm-ok');
      var onOk = function () { accepted = true; confirmModal.hide(); };
      ok.addEventListener('click', onOk, { once: true });
      confirmModalEl.addEventListener('hidden.bs.modal', function () {
        ok.removeEventListener('click', onOk);
        resolve(accepted);
      }, { once: true });
      confirmModal.show();
    });
  }

  function handleError(err) {
    if (err && err.code === 'unauthorized') {
      api.signOut();
      showLogin();
      notify('Your session has ended. Please sign in again.', true);
      return;
    }
    if (err && err.code === 'password_change_required') {
      showPasswordChange();
      return;
    }
    notify((err && err.message) || 'Something went wrong. Please try again.', true);
  }

  // ---------- sign in ----------

  var loginView = $('#login-view');
  var appView = $('#app-view');

  function showLogin() {
    appView.hidden = true;
    loginView.hidden = false;
    $('#login-form').hidden = false;
    $('#password-form').hidden = true;
    $('#login-email').focus();
  }

  function showPasswordChange() {
    appView.hidden = true;
    loginView.hidden = false;
    $('#login-form').hidden = true;
    $('#password-form').hidden = false;
    $('#pw-current').focus();
  }

  function showApp(session) {
    if (session.mustChangePassword) return showPasswordChange();
    loginView.hidden = true;
    appView.hidden = false;
    $$('[data-admin-name]').forEach(function (el) { el.textContent = session.name; });
    $$('[data-admin-email]').forEach(function (el) { el.textContent = session.email; });
    loadAll().then(route);
  }

  $('#password-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var current = $('#pw-current').value;
    var next = $('#pw-new').value;
    var errorEl = $('#password-error');
    var button = $('#password-submit');
    errorEl.hidden = true;
    var problem = !current ? 'Enter your temporary password.'
      : rules.password(next) ? rules.password(next).replace('temporary ', '')
      : next !== $('#pw-confirm').value ? 'The new passwords do not match.'
      : next === current ? 'Choose a password different from the temporary one.' : null;
    if (problem) {
      errorEl.textContent = problem;
      errorEl.hidden = false;
      return;
    }
    setBusy(button, true, 'Saving…');
    try {
      var session = await api.changePassword(current, next);
      this.reset();
      if (session) showApp(session);
      else showLogin();
      notify('Password changed');
    } catch (err) {
      errorEl.textContent = err.code === 'invalid_password' ? 'Your temporary password is incorrect.' : err.message;
      errorEl.hidden = false;
    } finally {
      setBusy(button, false);
    }
  });

  $('#login-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var email = $('#login-email');
    var password = $('#login-password');
    var errorEl = $('#login-error');
    var button = $('#login-submit');
    errorEl.hidden = true;

    var problem = rules.email(email.value) || (password.value ? null : 'Enter your password.');
    if (problem) {
      errorEl.textContent = problem;
      errorEl.hidden = false;
      return;
    }
    setBusy(button, true, 'Signing In…');
    try {
      var session = await api.signIn(email.value, password.value);
      password.value = '';
      showApp(session);
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.hidden = false;
    } finally {
      setBusy(button, false);
    }
  });

  document.addEventListener('click', async function (e) {
    if (e.target.closest('[data-action="sign-out"]')) {
      await api.signOut();
      showLogin();
    }
  });

  // ---------- navigation ----------

  var PAGES = { overview: 'Overview', orders: 'Orders', products: 'Products', users: 'Users' };

  function route() {
    var page = (location.hash.replace('#/', '') || 'overview').split('?')[0];
    if (!PAGES[page]) page = 'overview';
    $$('[data-page]').forEach(function (s) { s.hidden = s.dataset.page !== page; });
    $$('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === page) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('#toolbar-title').textContent = PAGES[page];
    document.title = PAGES[page] + ' · LoveNest Admin';
    window.scrollTo(0, 0);
    render();
  }
  window.addEventListener('hashchange', route);

  var toolbar = $('.toolbar');
  window.addEventListener('scroll', function () {
    toolbar.classList.toggle('scrolled', window.scrollY > 36);
  }, { passive: true });

  $('#sidebar-toggle').addEventListener('click', function () {
    var hidden = appView.classList.toggle('sidebar-hidden');
    this.setAttribute('aria-expanded', String(!hidden));
    this.setAttribute('aria-label', hidden ? 'Show sidebar' : 'Hide sidebar');
  });

  // ---------- data ----------

  async function loadAll() {
    var failed = null;
    async function one(load, apply) {
      try { apply(await load()); }
      catch (err) { failed = err; }
    }
    await Promise.all([
      one(function () { return api.listUsers(); }, function (v) { state.users = v; }),
      one(function () { return api.listProducts(); }, function (v) { state.products = v; }),
      one(function () { return api.listOrders(); }, function (v) { state.orders = v; }),
      one(function () { return api.loadCategories(); }, function () {}),
    ]);
    fillCategorySelects();
    if (failed) handleError(failed);
  }

  function render() {
    renderOverview();
    renderOrders();
    renderProducts();
    renderUsers();
  }

  // ---------- overview ----------

  function renderOverview() {
    var weekAgo = Date.now() - 7 * 86400000;
    var customers = state.users.filter(function (u) { return u.role === 'customer'; });
    $('#stat-customers').textContent = customers.length;
    $('#stat-new').textContent = customers.filter(function (u) { return new Date(u.createdAt).getTime() > weekAgo; }).length;
    $('#stat-products').textContent = state.products.length;
    var openOrders = state.orders.filter(function (o) { return !flow.isFinal(o.status); });
    $('#stat-open-orders').textContent = openOrders.length;
    // Oldest first: the order waiting longest needs attention first.
    var toHandle = openOrders.slice().sort(function (a, b) {
      var av = a.paymentStatus === 'pending_verification' ? 0 : 1;
      var bv = b.paymentStatus === 'pending_verification' ? 0 : 1;
      if (av !== bv) return av - bv;
      return new Date(a.placedAt) - new Date(b.placedAt);
    }).slice(0, 5);
    $('#open-orders-list').innerHTML = toHandle.length ? toHandle.map(function (o) {
      var info = flow.INFO[o.status];
      return '<li class="row-link" tabindex="0" role="button" data-action="open-order" data-id="' + esc(o.id) + '">' +
        '<i class="bi ' + info.icon + ' list-icon" aria-hidden="true"></i>' +
        '<span class="list-text"><span class="list-title">' + esc(o.orderNumber) + ' · ' + esc(o.customerName) + '</span>' +
        '<span class="list-subtitle">' + esc(info.label) + ' · ' + esc(relativeDay(o.placedAt)) + '</span></span>' +
        '<span class="meta">' + money(o.total) + '</span><i class="bi bi-chevron-right chevron" aria-hidden="true"></i></li>';
    }).join('') : '<li class="empty-row"><i class="bi bi-check2-all" aria-hidden="true"></i>&nbsp;All caught up</li>';

    var recentUsers = state.users.slice().sort(byNewest).slice(0, 5);
    $('#recent-users').innerHTML = recentUsers.length ? recentUsers.map(function (u) {
      return '<li><span class="avatar" aria-hidden="true">' + esc(initials(u.name)) + '</span>' +
        '<span class="list-text"><span class="list-title">' + esc(u.name) + '</span><span class="list-subtitle">' + esc(u.email) + '</span></span>' +
        '<span class="meta">' + esc(relativeDay(u.createdAt)) + '</span></li>';
    }).join('') : '<li class="empty-row">No users yet</li>';

    var recentProducts = state.products.slice().sort(byNewest).slice(0, 5);
    $('#recent-products').innerHTML = recentProducts.length ? recentProducts.map(function (p) {
      return '<li>' + thumb(p) +
        '<span class="list-text"><span class="list-title">' + esc(p.name) + '</span><span class="list-subtitle">' + esc(categoryName(p.categoryId)) + '</span></span>' +
        '<span class="meta">' + money(p.price) + '</span></li>';
    }).join('') : '<li class="empty-row">No products yet</li>';
  }
  function byNewest(a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }
  function thumb(p) {
    return p.image
      ? '<img class="thumb" src="' + esc(p.image) + '" alt="">'
      : '<span class="thumb thumb-placeholder" aria-hidden="true"><i class="bi bi-image"></i></span>';
  }

  // ---------- orders ----------

  var PAYMENT_METHOD = { ecocash: 'EcoCash' };

  function paymentLabel(o) {
    if (o.status === 'cancelled' && o.paymentStatus === 'paid') return '<span class="status refund-flag"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i>Refund due</span>';
    if (o.paymentStatus === 'pending_verification') return '<span class="status status-warn"><i class="bi bi-camera" aria-hidden="true"></i>Pending verification</span>';
    if (o.paymentStatus === 'paid') return '<span class="status status-ok"><i class="bi bi-check-circle" aria-hidden="true"></i>Paid</span>';
    if (o.paymentStatus === 'failed') return '<span class="status status-warn"><i class="bi bi-x-octagon" aria-hidden="true"></i>Payment failed</span>';
    if (o.paymentStatus === 'refunded') return '<span class="status status-off"><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i>Refunded</span>';
    return '<span class="status status-warn"><i class="bi bi-hourglass-split" aria-hidden="true"></i>Awaiting payment</span>';
  }

  function statusLabel(status) {
    var info = flow.INFO[status];
    var cls = status === 'delivered' ? 'status-ok' : status === 'cancelled' ? 'status-off' : 'role-admin';
    return '<span class="status ' + cls + '"><i class="bi ' + info.icon + '" aria-hidden="true"></i>' + esc(info.label) + '</span>';
  }

  var renderOrdersSoon = debounce(renderOrders, 120);
  $('#order-search').addEventListener('input', function () { state.orderQuery = this.value; renderOrdersSoon(); });
  $('#order-filter').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-filter]');
    if (!btn) return;
    state.orderFilter = btn.dataset.filter;
    $$('[data-filter]', this).forEach(function (b) { b.setAttribute('aria-checked', String(b === btn)); });
    renderOrders();
  });

  function renderOrders() {
    var q = state.orderQuery.trim().toLowerCase();
    var list = state.orders.filter(function (o) {
      if (state.orderFilter === 'verify' && o.paymentStatus !== 'pending_verification') return false;
      if (state.orderFilter === 'active' && flow.isFinal(o.status)) return false;
      if (state.orderFilter === 'delivered' && o.status !== 'delivered') return false;
      if (state.orderFilter === 'cancelled' && o.status !== 'cancelled') return false;
      if (!q) return true;
      return (o.orderNumber + ' ' + o.customerName + ' ' + o.customerEmail + ' ' + o.recipientName + ' ' + o.city).toLowerCase().indexOf(q) !== -1;
    }).sort(function (a, b) {
      // Active orders: oldest first so nothing waits too long. Others: newest first.
      return state.orderFilter === 'active' ? new Date(a.placedAt) - new Date(b.placedAt) : new Date(b.placedAt) - new Date(a.placedAt);
    });

    $('#orders-empty').hidden = list.length > 0;
    $('#orders-table-card').hidden = list.length === 0;
    $('#order-rows').innerHTML = list.map(function (o) {
      return '<tr class="row-link" tabindex="0" data-action="open-order" data-id="' + esc(o.id) + '" aria-label="Order ' + esc(o.orderNumber) + ', ' + esc(flow.INFO[o.status].label) + '">' +
        '<td><span class="list-text"><span class="list-title">' + esc(o.orderNumber) + '</span><span class="list-subtitle">' + esc(relativeDay(o.placedAt)) + ' · ' + o.items.length + ' item' + (o.items.length === 1 ? '' : 's') + '</span></span></td>' +
        '<td class="cell-hide-sm"><span class="list-text"><span class="list-title">' + esc(o.customerName) + '</span><span class="list-subtitle">' + esc(o.customerEmail) + '</span></span></td>' +
        '<td class="cell-hide-sm"><span class="list-text"><span class="list-title">' + esc(o.recipientName) + '</span><span class="list-subtitle">' + esc(o.city) + '</span></span></td>' +
        '<td class="cell-inline num"><strong>' + money(o.total) + '</strong></td>' +
        '<td class="cell-inline">' + paymentLabel(o) + '</td>' +
        '<td class="cell-inline">' + statusLabel(o.status) + '</td>' +
        '<td class="cell-actions"><i class="bi bi-chevron-right" aria-hidden="true"></i></td>' +
      '</tr>';
    }).join('');
  }

  var orderModalEl = $('#order-modal');
  var orderModal = new bootstrap.Modal(orderModalEl);
  orderModalEl.addEventListener('hidden.bs.modal', function () { state.openOrderId = null; });

  function openOrder(id) {
    state.openOrderId = id;
    renderOrderSheet();
    orderModal.show();
  }

  function renderOrderSheet() {
    var o = state.orders.find(function (x) { return x.id === state.openOrderId; });
    if (!o) return;
    var info = flow.INFO[o.status];
    var reached = o.status === 'cancelled' ? -1 : flow.STEPS.indexOf(o.status);
    var next = flow.next(o.status);
    var titleCls = o.status === 'delivered' ? ' is-delivered' : o.status === 'cancelled' ? ' is-cancelled' : '';

    $('#order-modal-title').textContent = 'Order ' + o.orderNumber;

    var update;
    if (flow.isFinal(o.status)) {
      update = '<p class="final-note"><i class="bi bi-lock" aria-hidden="true"></i>This order is ' + esc(info.label.toLowerCase()) + ' and can no longer be updated.</p>';
    } else if (o.paymentStatus === 'pending_verification') {
      // Cancel is only available while the order is still placed and the screenshot awaits approval.
      var cancelButton = o.status === 'placed'
        ? '<button type="button" class="btn btn-plain btn-destructive" data-action="cancel-order" data-id="' + esc(o.id) + '"><i class="bi bi-x-circle" aria-hidden="true"></i>Cancel Order</button>'
        : '';
      update = '<p class="group-footnote">Check the screenshot against EcoCash, then approve if the money arrived.</p>' +
        '<div class="update-actions">' +
          '<button type="button" class="btn btn-primary btn-lg" data-action="approve-payment" data-id="' + esc(o.id) + '"><i class="bi bi-check2-circle" aria-hidden="true"></i>Approve payment</button>' +
          cancelButton +
        '</div>';
    } else if (o.paymentStatus !== 'paid') {
      update = '<p class="group-footnote">Waiting for the customer to send EcoCash and upload a screenshot.</p>';
    } else {
      update = '<div class="grouped-fields"><label for="order-note" class="visually-hidden">Message to the customer</label>' +
          '<textarea id="order-note" class="field-input field-textarea" rows="2" maxlength="200" placeholder="Optional message to the customer, for example: Driver Blessing is on the way."></textarea></div>' +
        '<p class="group-footnote">The customer sees the new step and this message in the app.</p>' +
        '<div class="update-actions">' +
          '<button type="button" class="btn btn-primary btn-lg" data-action="advance-order" data-id="' + esc(o.id) + '"><i class="bi ' + flow.INFO[next].icon + '" aria-hidden="true"></i>' + esc(flow.INFO[next].action) + '</button>' +
        '</div>';
    }

    var items = o.items.map(function (i) {
      return '<div class="detail-line"><span>' + esc(i.name) + ' <span class="muted">x' + i.quantity + '</span></span><span class="num">' + money(i.price * i.quantity) + '</span></div>';
    }).join('');

    var history = o.history.slice().reverse().map(function (h) {
      return '<li><strong>' + esc(flow.INFO[h.status].label) + '</strong><div class="when">' +
        esc(new Date(h.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</div>' +
        (h.note ? '<div class="note">' + esc(h.note) + '</div>' : '') + '</li>';
    }).join('');

    $('#order-body').innerHTML =
      '<p class="group-label">Status</p>' +
      '<div class="detail-card">' +
        '<p class="order-status-title' + titleCls + '"><i class="bi ' + info.icon + '" aria-hidden="true"></i>' + esc(info.label) + '</p>' +
        '<div class="order-steps' + (o.status === 'delivered' ? ' is-delivered' : '') + '" aria-hidden="true">' +
          flow.STEPS.map(function (s, i) { return '<span class="' + (i <= reached ? 'done' : '') + '"></span>'; }).join('') +
        '</div>' +
        '<p class="text-secondary-label small mb-0">Placed ' + esc(formatDate(o.placedAt)) + '</p>' +
      '</div>' +
      '<p class="group-label">Update progress</p>' + update +
      '<div class="row g-3 mt-1">' +
        '<div class="col-12 col-md-6">' +
          '<p class="group-label">Customer</p>' +
          '<div class="detail-card"><strong>' + esc(o.customerName) + '</strong><div class="text-secondary-label">' + esc(o.customerEmail) + '</div></div>' +
        '</div>' +
        '<div class="col-12 col-md-6">' +
          '<p class="group-label">Deliver to</p>' +
          '<div class="detail-card"><strong>' + esc(o.recipientName) + '</strong>' +
            '<div>' + esc(o.address) + (o.apartment ? ', ' + esc(o.apartment) : '') + ', ' + esc(o.city) + '</div>' +
            '<a class="phone-link" href="tel:' + esc(o.recipientPhone) + '"><i class="bi bi-telephone" aria-hidden="true"></i>' + esc(o.recipientPhone) + '</a>' +
            (o.instructions ? '<div class="text-secondary-label">Instructions: ' + esc(o.instructions) + '</div>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<p class="group-label">Items</p>' +
      '<div class="detail-card">' + items +
        '<div class="detail-line"><span class="muted">Delivery</span><span class="num">' + money(o.deliveryFee) + '</span></div>' +
        '<div class="detail-line detail-total"><span>Total</span><span class="num">' + money(o.total) + '</span></div>' +
      '</div>' +
      '<p class="group-label">Payment</p>' +
      '<div class="detail-card"><div class="detail-line"><span>' + esc(PAYMENT_METHOD[o.paymentMethod]) + '</span>' + paymentLabel(o) + '</div>' +
        (o.paymentProof ? '<a href="' + esc(o.paymentProof) + '" target="_blank" rel="noopener"><img class="proof" src="' + esc(o.paymentProof) + '" alt="EcoCash screenshot"></a>' : '') +
      '</div>' +
      '<p class="group-label">History</p>' +
      '<div class="detail-card"><ul class="history">' + history + '</ul></div>';
  }

  async function changeOrderStatus(id, status, button) {
    var noteEl = $('#order-note');
    var note = noteEl ? noteEl.value : '';
    if (button) setBusy(button, true, 'Updating…');
    try {
      var updated = await api.updateOrderStatus(id, status, note);
      state.orders = upsert(state.orders, updated);
      render();
      renderOrderSheet();
      // The re-render removed the focused button; keep focus inside the sheet so Escape and Tab still work.
      orderModalEl.focus();
      var refund = status === 'cancelled' && updated.paymentStatus === 'paid';
      notify(refund ? 'Order cancelled. Refund the customer.' : 'Customer notified: ' + flow.INFO[status].label);
    } catch (err) {
      handleError(err);
      if (button && document.body.contains(button)) setBusy(button, false);
    }
  }

  // Rows act like buttons for keyboard users too.
  document.addEventListener('keydown', function (e) {
    var row = e.target.closest && e.target.closest('.row-link');
    if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); row.click(); }
  });

  // ---------- products ----------

  var categoryFilter = $('#product-category-filter');
  function fillCategorySelects() {
    var options = api.categories.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join('');
    var chosen = $('#product-category').value;
    categoryFilter.innerHTML = '<option value="all">All Categories</option>' + options;
    categoryFilter.value = state.productCategory;
    $('#product-category').innerHTML = '<option value="" disabled>Choose</option>' + options;
    if (chosen) $('#product-category').value = chosen;
  }

  var categoryModalEl = $('#category-modal');
  var categoryModal = categoryModalEl ? new bootstrap.Modal(categoryModalEl) : null;
  var categoryForm = $('#category-form');
  var categoryNameInput = $('#category-name');
  var addingCategory = false;

  function renderCategoryList() {
    var list = $('#category-list');
    if (!list) return;
    var onlyOne = api.categories.length <= 1;
    list.innerHTML = api.categories.map(function (c) {
      var used = state.products.some(function (p) { return p.categoryId === c.id; });
      var blocked = onlyOne || used;
      var title = onlyOne ? 'Keep at least one category.' : used ? 'Move or delete the products in this category first.' : 'Delete ' + c.name;
      return '<div class="field-row">' +
        '<span class="field-label flex-grow-1">' + esc(c.name) + '</span>' +
        '<button type="button" class="icon-button icon-button-sm" data-action="delete-category" data-id="' + esc(c.id) + '"' +
          (blocked ? ' disabled' : '') + ' aria-label="' + esc(title) + '" title="' + esc(title) + '">' +
          '<i class="bi bi-trash" aria-hidden="true"></i></button></div>';
    }).join('');
  }

  function openCategories() {
    if (categoryModal) categoryModal.show();
  }

  if (categoryModalEl) {
    categoryModalEl.addEventListener('shown.bs.modal', function () {
      if (categoryForm) clearErrors(categoryForm);
      renderCategoryList();
      if (categoryNameInput) categoryNameInput.focus();
    });
  }

  async function addCategory() {
    if (addingCategory || !categoryNameInput) return;
    if (categoryForm) clearErrors(categoryForm);
    var name = categoryNameInput.value.trim();
    if (showErrors(categoryForm, { name: rules.categoryName(name) }, { name: categoryNameInput })) return;
    var button = $('#category-save');
    addingCategory = true;
    if (button) setBusy(button, true, 'Adding…');
    try {
      var created = await api.createCategory(name);
      api.categories.push(created);
      fillCategorySelects();
      renderCategoryList();
      renderProducts();
      categoryNameInput.value = '';
      notify('Category added');
    } catch (err) {
      if (err.code === 'name_taken') showErrors(categoryForm, { name: err.message }, { name: categoryNameInput });
      else handleError(err);
    } finally {
      addingCategory = false;
      if (button) setBusy(button, false);
    }
  }

  if (categoryForm) {
    categoryForm.addEventListener('submit', function (e) {
      e.preventDefault();
      addCategory();
    });
  }
  if (categoryNameInput) {
    categoryNameInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addCategory(); }
    });
  }

  var renderProductsSoon = debounce(renderProducts, 120);
  $('#product-search').addEventListener('input', function () { state.productQuery = this.value; renderProductsSoon(); });
  categoryFilter.addEventListener('change', function () { state.productCategory = this.value; renderProducts(); });

  function renderProducts() {
    var words = state.productQuery.toLowerCase().split(/\s+/).filter(Boolean);
    var list = state.products.filter(function (p) {
      if (state.productCategory !== 'all' && p.categoryId !== state.productCategory) return false;
      var hay = (p.name + ' ' + p.description + ' ' + categoryName(p.categoryId)).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) !== -1; });
    }).sort(byNewest);

    $('#products-empty').hidden = list.length > 0;
    $('#product-grid').innerHTML = list.map(function (p) {
      var status = !p.visible
        ? '<span class="status status-off"><i class="bi bi-eye-slash" aria-hidden="true"></i>Hidden</span>'
        : p.stock === 0
          ? '<span class="status status-warn"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i>Out of stock</span>'
          : '<span class="status status-ok"><i class="bi bi-check-circle" aria-hidden="true"></i>' + esc(p.stock) + ' in stock</span>';
      return '<article class="product-card' + (p.visible ? '' : ' is-hidden') + '">' +
        '<div class="product-media">' + (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async">' : '<i class="bi bi-image" aria-hidden="true"></i>') + '</div>' +
        '<div class="product-body"><div class="product-info">' +
          '<h3 class="product-name">' + esc(p.name) + '</h3>' +
          '<p class="product-meta">' + esc(categoryName(p.categoryId)) + '</p>' +
          '<p class="product-price">' + money(p.price) + '</p>' + status +
        '</div>' + productMenu(p) + '</div></article>';
    }).join('');
  }

  function productMenu(p) {
    return '<div class="dropdown">' +
      '<button type="button" class="icon-button icon-button-sm" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Actions for ' + esc(p.name) + '"><i class="bi bi-three-dots" aria-hidden="true"></i></button>' +
      '<ul class="dropdown-menu dropdown-menu-end">' +
        '<li><button type="button" class="dropdown-item" data-action="edit-product" data-id="' + esc(p.id) + '"><i class="bi bi-pencil" aria-hidden="true"></i>Edit</button></li>' +
        '<li><button type="button" class="dropdown-item" data-action="toggle-product" data-id="' + esc(p.id) + '"><i class="bi ' + (p.visible ? 'bi-eye-slash' : 'bi-eye') + '" aria-hidden="true"></i>' + (p.visible ? 'Hide from App' : 'Show in App') + '</button></li>' +
        '<li><hr class="dropdown-divider"></li>' +
        '<li><button type="button" class="dropdown-item destructive" data-action="delete-product" data-id="' + esc(p.id) + '"><i class="bi bi-trash" aria-hidden="true"></i>Delete</button></li>' +
      '</ul></div>';
  }

  // Product sheet

  var productModalEl = $('#product-modal');
  var productModal = new bootstrap.Modal(productModalEl);
  var productForm = $('#product-form');
  var productInputs = {
    name: $('#product-name'),
    price: $('#product-price'),
    categoryId: $('#product-category'),
    stock: $('#product-stock'),
    description: $('#product-description'),
    visible: $('#product-visible'),
  };

  function openProduct(product) {
    clearErrors(productForm);
    productForm.reset();
    imageCheck++;
    state.imageBusy = false;
    imageDrop.classList.remove('is-busy');
    setImageStatus('');
    releasePreview();
    state.pendingImage = undefined;
    $('#product-id').value = product ? product.id : '';
    $('#product-modal-title').textContent = product ? 'Edit Product' : 'New Product';
    productInputs.name.value = product ? product.name : '';
    productInputs.price.value = product ? Number(product.price).toFixed(2) : '';
    productInputs.categoryId.value = product ? product.categoryId : '';
    productInputs.stock.value = product ? String(product.stock) : '';
    productInputs.description.value = product ? product.description : '';
    productInputs.visible.checked = product ? product.visible : true;
    updateCounter();
    showImage(product ? product.image : null);
    productModal.show();
  }
  productModalEl.addEventListener('shown.bs.modal', function () { productInputs.name.focus(); });
  productModalEl.addEventListener('hidden.bs.modal', function () {
    imageCheck++;
    state.imageBusy = false;
    imageDrop.classList.remove('is-busy');
    releasePreview();
    state.pendingImage = undefined;
  });

  function updateCounter() { $('#desc-counter').textContent = productInputs.description.value.length + '/500'; }
  productInputs.description.addEventListener('input', updateCounter);

  // Image picking, validation and compression

  var imageInput = $('#image-input');
  var imageDrop = $('#image-drop');
  var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  var MAX_IMAGE_PIXELS = 25 * 1000 * 1000;
  // Stay below the server's 2 MB database photo limit so uploads work with or without Cloudinary.
  var MAX_UPLOAD_BYTES = 1.8 * 1024 * 1024;
  var MAX_IMAGE_SIDE = 1600;
  var imageCheck = 0;

  function showImage(src) {
    var img = $('#image-preview');
    img.hidden = !src;
    if (src) img.src = src; else img.removeAttribute('src');
    $('#image-empty').hidden = !!src;
    $('#image-actions').hidden = !src;
  }
  function setImageStatus(text, busy) {
    var el = $('#image-status');
    if (!el) return;
    var icon = $('#image-status-icon');
    var label = $('#image-status-text');
    if (!text) {
      el.hidden = true;
      el.classList.remove('is-busy');
      label.textContent = '';
      return;
    }
    el.hidden = false;
    el.classList.toggle('is-busy', !!busy);
    if (icon) icon.className = busy ? 'bi bi-arrow-repeat spin' : 'bi bi-check-circle';
    label.textContent = text;
  }
  function clearImageError() {
    var el = $('[data-error-for="image"]', productForm);
    if (el) { el.hidden = true; el.textContent = ''; }
  }
  function pickImage() { imageInput.click(); }
  imageDrop.addEventListener('click', pickImage);
  imageDrop.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickImage(); }
  });
  $('#image-change').addEventListener('click', pickImage);
  $('#image-remove').addEventListener('click', function () {
    imageCheck++;
    state.imageBusy = false;
    releasePreview();
    state.pendingImage = null;
    showImage(null);
    setImageStatus('');
    clearImageError();
  });
  function releasePreview() {
    if (state.pendingImage && state.pendingImage.url) URL.revokeObjectURL(state.pendingImage.url);
  }
  imageInput.addEventListener('change', function () {
    if (this.files[0]) acceptImage(this.files[0]);
    this.value = '';
  });
  ['dragenter', 'dragover'].forEach(function (type) {
    imageDrop.addEventListener(type, function (e) { e.preventDefault(); imageDrop.classList.add('dragging'); });
  });
  ['dragleave', 'drop'].forEach(function (type) {
    imageDrop.addEventListener(type, function (e) { e.preventDefault(); imageDrop.classList.remove('dragging'); });
  });
  imageDrop.addEventListener('drop', function (e) {
    var file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) acceptImage(file);
  });

  async function acceptImage(file) {
    var token = ++imageCheck;
    clearImageError();
    state.imageBusy = true;
    imageDrop.classList.add('is-busy');
    setImageStatus('Checking and optimising photo…', true);
    try {
      var prepared = await prepareImage(file);
      if (token !== imageCheck) return;
      releasePreview();
      state.pendingImage = { blob: prepared.blob, url: URL.createObjectURL(prepared.blob) };
      showImage(state.pendingImage.url);
      setImageStatus('Photo ready: ' + prepared.width + ' x ' + prepared.height + ', ' + formatBytes(prepared.blob.size), false);
    } catch (err) {
      if (token !== imageCheck) return;
      setImageStatus('');
      showErrors(productForm, { image: (err && err.message) || 'This photo could not be read. Choose another JPG, PNG or WebP image.' });
    } finally {
      if (token === imageCheck) {
        state.imageBusy = false;
        imageDrop.classList.remove('is-busy');
      }
    }
  }

  // Check the real file signature rather than trusting the name or declared type.
  function sniffImage(bytes) {
    if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
        bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'image/png';
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
        bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
    return null;
  }

  function readU32BE(bytes, i) {
    return ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
  }
  function readU32LE(bytes, i) {
    return (bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) | (bytes[i + 3] << 24)) >>> 0;
  }

  function jpegDimensions(bytes) {
    var i = 2;
    while (i < bytes.length) {
      if (bytes[i] !== 0xff) return null;
      while (i < bytes.length && bytes[i] === 0xff) i++;
      if (i >= bytes.length) return null;
      var marker = bytes[i++];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (marker === 0xd9 || marker === 0xda) return null;
      if (i + 2 > bytes.length) return null;
      var len = (bytes[i] << 8) | bytes[i + 1];
      if (len < 2 || i + len > bytes.length) return null;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        if (i + 7 > bytes.length) return null;
        var height = (bytes[i + 3] << 8) | bytes[i + 4];
        var width = (bytes[i + 5] << 8) | bytes[i + 6];
        return width && height ? { width: width, height: height } : null;
      }
      i += len;
    }
    return null;
  }

  function webpDimensions(bytes) {
    var offset = 12;
    var width = 0;
    var height = 0;
    var chunks = 0;
    while (offset + 8 <= bytes.length && ++chunks <= 16) {
      var type = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
      var size = readU32LE(bytes, offset + 4);
      var data = offset + 8;
      if (data + size > bytes.length) return null;
      if (type === 'VP8X' && size >= 10) {
        width = 1 + (bytes[data + 4] | (bytes[data + 5] << 8) | (bytes[data + 6] << 16));
        height = 1 + (bytes[data + 7] | (bytes[data + 8] << 8) | (bytes[data + 9] << 16));
      } else if (type === 'VP8 ' && size >= 10) {
        if (bytes[data + 3] !== 0x9d || bytes[data + 4] !== 0x01 || bytes[data + 5] !== 0x2a) return null;
        var w8 = (bytes[data + 6] | (bytes[data + 7] << 8)) & 0x3fff;
        var h8 = (bytes[data + 8] | (bytes[data + 9] << 8)) & 0x3fff;
        if (!w8 || !h8 || (width && (width !== w8 || height !== h8))) return null;
        return { width: w8, height: h8 };
      } else if (type === 'VP8L' && size >= 5) {
        if (bytes[data] !== 0x2f) return null;
        var bits = readU32LE(bytes, data + 1);
        var wl = (bits & 0x3fff) + 1;
        var hl = ((bits >>> 14) & 0x3fff) + 1;
        if (width && (width !== wl || height !== hl)) return null;
        return { width: wl, height: hl };
      }
      offset = data + size + (size & 1);
    }
    return null;
  }

  function imageDimensions(bytes, kind) {
    if (kind === 'image/png') {
      if (bytes.length < 24 || bytes[12] !== 0x49 || bytes[13] !== 0x48 || bytes[14] !== 0x44 || bytes[15] !== 0x52) return null;
      var width = readU32BE(bytes, 16);
      var height = readU32BE(bytes, 20);
      return width && height ? { width: width, height: height } : null;
    }
    if (kind === 'image/jpeg') return jpegDimensions(bytes);
    if (kind === 'image/webp') return webpDimensions(bytes);
    return null;
  }

  async function decodeImage(blob) {
    if (typeof createImageBitmap === 'function') {
      try {
        var bitmap = await createImageBitmap(blob);
        if (bitmap.width && bitmap.height) return bitmap;
        if (bitmap.close) bitmap.close();
      } catch (e) { /* fall back to an image element below */ }
    }
    return await new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        if (img.naturalWidth && img.naturalHeight) resolve(img);
        else reject(new Error('decode'));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  async function makeJpeg(source, width, height, quality) {
    if (typeof OffscreenCanvas !== 'undefined') {
      try {
        var off = new OffscreenCanvas(width, height);
        var offCtx = off.getContext('2d');
        if (offCtx) {
          offCtx.fillStyle = '#FFFFFF';
          offCtx.fillRect(0, 0, width, height);
          offCtx.drawImage(source, 0, 0, width, height);
          var offBlob = await off.convertToBlob({ type: 'image/jpeg', quality: quality });
          if (offBlob && offBlob.type === 'image/jpeg') return offBlob;
        }
      } catch (e) { /* fall back to a regular canvas below */ }
    }
    return await new Promise(function (resolve, reject) {
      var canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      var ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('canvas')); return; }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(source, 0, 0, width, height);
      canvas.toBlob(function (blob) {
        if (blob && blob.type === 'image/jpeg') resolve(blob);
        else reject(new Error('encode'));
      }, 'image/jpeg', quality);
    });
  }

  // Shrink to fit 1600px and re-encode as JPEG, stepping quality and size down until the result
  // stays under the server's database photo limit.
  async function compressImage(source, width, height) {
    var scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(width, height));
    var outW = Math.max(1, Math.round(width * scale));
    var outH = Math.max(1, Math.round(height * scale));
    var qualities = [0.86, 0.76, 0.66, 0.54, 0.42];
    for (var round = 0; round < 6; round++) {
      for (var q = 0; q < qualities.length; q++) {
        var blob;
        try {
          blob = await makeJpeg(source, outW, outH, qualities[q]);
        } catch (e) {
          throw new Error('This photo could not be prepared for upload. Try another JPG, PNG or WebP photo.');
        }
        if (blob.size <= MAX_UPLOAD_BYTES) return { blob: blob, width: outW, height: outH };
      }
      if (Math.max(outW, outH) <= 480) break;
      outW = Math.max(1, Math.round(outW * 0.8));
      outH = Math.max(1, Math.round(outH * 0.8));
    }
    throw new Error('This photo is still too large after optimisation. Try a smaller or simpler photo.');
  }

  async function prepareImage(file) {
    if (!file || !file.size) throw new Error('This file is empty. Choose a photo.');
    if (file.size > MAX_IMAGE_BYTES) throw new Error('This photo is larger than 5 MB. Choose a smaller photo.');
    var buffer;
    try {
      buffer = await file.arrayBuffer();
    } catch (e) {
      throw new Error('This file could not be read. Choose another photo.');
    }
    var bytes = new Uint8Array(buffer);
    var kind = sniffImage(bytes);
    if (!kind) throw new Error('Choose a real JPG, PNG or WebP image. Renamed files are not accepted.');
    var header = imageDimensions(bytes, kind);
    if (!header) throw new Error('This image file is damaged or incomplete. Choose another JPG, PNG or WebP photo.');
    if (header.width * header.height > MAX_IMAGE_PIXELS) {
      throw new Error('This photo has too many pixels. Use a photo up to 25 megapixels.');
    }
    var typed = new Blob([buffer], { type: kind });
    var source;
    try {
      source = await decodeImage(typed);
    } catch (e) {
      throw new Error('This photo could not be opened. Choose another JPG, PNG or WebP photo.');
    }
    try {
      var width = source.width || source.naturalWidth;
      var height = source.height || source.naturalHeight;
      if (!width || !height) throw new Error('This photo could not be opened. Choose another JPG, PNG or WebP photo.');
      if (width * height > MAX_IMAGE_PIXELS) {
        throw new Error('This photo has too many pixels. Use a photo up to 25 megapixels.');
      }
      var result = await compressImage(source, width, height);
      return { blob: result.blob, width: result.width, height: result.height };
    } finally {
      if (source && source.close) source.close();
    }
  }

  productForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    clearErrors(productForm);
    if (state.imageBusy) {
      showErrors(productForm, { image: 'Wait for the photo check to finish, then save again.' });
      return;
    }
    var errors = {
      name: rules.productName(productInputs.name.value),
      price: rules.price(productInputs.price.value),
      stock: rules.stock(productInputs.stock.value),
      categoryId: productInputs.categoryId.value ? null : 'Choose a category.',
      description: rules.description(productInputs.description.value),
    };
    if (showErrors(productForm, errors, productInputs)) return;

    var id = $('#product-id').value;
    var existing = id && state.products.find(function (p) { return p.id === id; });
    var button = $('#product-save');
    setBusy(button, true, 'Saving…');
    try {
      var saved = await api.saveProduct({
        id: id || null,
        name: productInputs.name.value,
        price: Math.round(Number(productInputs.price.value) * 100) / 100,
        categoryId: productInputs.categoryId.value,
        stock: productInputs.stock.value.trim() ? Number(productInputs.stock.value) : 0,
        description: productInputs.description.value,
        visible: productInputs.visible.checked,
        imageBlob: state.pendingImage ? state.pendingImage.blob : null,
        removeImage: state.pendingImage === null && Boolean(existing && existing.image),
      });
      state.products = upsert(state.products, saved);
      releasePreview();
      state.pendingImage = undefined;
      productModal.hide();
      render();
      notify(id ? 'Product updated' : 'Product added');
    } catch (err) {
      if (err && err.fields) {
        // The form uses "price" while the server reports "priceCents".
        var mapped = {};
        Object.keys(err.fields).forEach(function (k) { mapped[k === 'priceCents' ? 'price' : k] = err.fields[k]; });
        if (!showFieldErrors(productForm, mapped, productInputs)) handleError(err);
      } else {
        handleError(err);
      }
    } finally {
      setBusy(button, false);
    }
  });

  // ---------- users ----------

  var renderUsersSoon = debounce(renderUsers, 120);
  $('#user-search').addEventListener('input', function () { state.userQuery = this.value; renderUsersSoon(); });
  $('#user-role-filter').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-role]');
    if (!btn) return;
    state.userRole = btn.dataset.role;
    $$('[data-role]', this).forEach(function (b) { b.setAttribute('aria-checked', String(b === btn)); });
    renderUsers();
  });

  function renderUsers() {
    var session = api.getSession() || {};
    var q = state.userQuery.trim().toLowerCase();
    var list = state.users.filter(function (u) {
      if (state.userRole !== 'all' && u.role !== state.userRole) return false;
      return !q || u.name.toLowerCase().indexOf(q) !== -1 || u.email.indexOf(q) !== -1;
    }).sort(byNewest);

    $('#users-empty').hidden = list.length > 0;
    $('#users-table-card').hidden = list.length === 0;
    $('#user-rows').innerHTML = list.map(function (u) {
      var isSelf = u.id === session.id;
      var provider = u.provider === 'google'
        ? '<span class="provider"><i class="bi bi-google" aria-hidden="true"></i>Google</span>'
        : '<span class="provider"><i class="bi bi-envelope" aria-hidden="true"></i>Email</span>';
      var status = u.status === 'active'
        ? '<span class="status status-ok"><i class="bi bi-check-circle" aria-hidden="true"></i>Active</span>'
        : '<span class="status status-off"><i class="bi bi-slash-circle" aria-hidden="true"></i>Suspended</span>';
      return '<tr>' +
        '<td><div class="user-cell"><span class="avatar" aria-hidden="true">' + esc(initials(u.name)) + '</span>' +
          '<span class="list-text"><span class="list-title">' + esc(u.name) + (isSelf ? ' <span class="text-secondary-label">(You)</span>' : '') + '</span>' +
          '<span class="list-subtitle">' + esc(u.email) + '</span></span></div></td>' +
        '<td class="cell-inline cell-indent"><span class="role-pill ' + (u.role === 'admin' ? 'role-admin' : '') + '">' + (u.role === 'admin' ? 'Admin' : 'Customer') + '</span></td>' +
        '<td class="cell-inline">' + provider + '</td>' +
        '<td class="cell-hide-sm">' + esc(formatDate(u.createdAt)) + '</td>' +
        '<td class="cell-inline">' + status + '</td>' +
        '<td class="cell-actions">' + userMenu(u, isSelf) + '</td>' +
      '</tr>';
    }).join('');
  }

  function userMenu(u, isSelf) {
    var suspendLabel = u.status === 'active' ? 'Suspend' : 'Reactivate';
    var suspendIcon = u.status === 'active' ? 'bi-slash-circle' : 'bi-arrow-counterclockwise';
    return '<div class="dropdown">' +
      '<button type="button" class="icon-button icon-button-sm" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Actions for ' + esc(u.name) + '"><i class="bi bi-three-dots" aria-hidden="true"></i></button>' +
      '<ul class="dropdown-menu dropdown-menu-end">' +
        '<li><button type="button" class="dropdown-item" data-action="edit-user" data-id="' + esc(u.id) + '"><i class="bi bi-pencil" aria-hidden="true"></i>Edit</button></li>' +
        '<li><button type="button" class="dropdown-item" data-action="suspend-user" data-id="' + esc(u.id) + '"' + (isSelf ? ' disabled' : '') + '><i class="bi ' + suspendIcon + '" aria-hidden="true"></i>' + suspendLabel + '</button></li>' +
        '<li><hr class="dropdown-divider"></li>' +
        '<li><button type="button" class="dropdown-item destructive" data-action="delete-user" data-id="' + esc(u.id) + '"' + (isSelf ? ' disabled' : '') + '><i class="bi bi-trash" aria-hidden="true"></i>Delete User</button></li>' +
      '</ul></div>';
  }

  // User sheet

  var userModalEl = $('#user-modal');
  var userModal = new bootstrap.Modal(userModalEl);
  var userForm = $('#user-form');
  var userInputs = {
    name: $('#user-name'),
    email: $('#user-email'),
    role: $('#user-role'),
    status: $('#user-status'),
    password: $('#user-password'),
  };

  function openUser(user) {
    clearErrors(userForm);
    userForm.reset();
    var editing = !!user;
    $('#user-id').value = editing ? user.id : '';
    $('#user-modal-title').textContent = editing ? 'Edit User' : 'New User';
    $('#user-save').textContent = editing ? 'Save' : 'Create';
    $('#user-save').dataset.label = $('#user-save').innerHTML;
    userInputs.name.value = editing ? user.name : '';
    userInputs.email.value = editing ? user.email : '';
    userInputs.email.readOnly = editing; // email changes need verification on the server
    userInputs.role.value = editing ? user.role : 'customer';
    userInputs.status.value = editing ? user.status : 'active';
    $('#user-status-row').hidden = !editing;
    $('#user-password-group').hidden = editing;
    userInputs.password.type = 'password';
    setPasswordToggle(false);
    userModal.show();
  }
  userModalEl.addEventListener('shown.bs.modal', function () { userInputs.name.focus(); });

  function setPasswordToggle(visible) {
    var btn = $('#toggle-password');
    btn.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
    $('i', btn).className = visible ? 'bi bi-eye-slash' : 'bi bi-eye';
  }
  $('#toggle-password').addEventListener('click', function () {
    var show = userInputs.password.type === 'password';
    userInputs.password.type = show ? 'text' : 'password';
    setPasswordToggle(show);
  });
  $('#generate-password').addEventListener('click', function () {
    userInputs.password.value = generatePassword();
    userInputs.password.type = 'text';
    setPasswordToggle(true);
  });

  // 12 characters from an unambiguous alphabet, always with a letter and a digit.
  function generatePassword() {
    var letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
    var digits = '23456789';
    var all = letters + digits;
    var bytes = new Uint32Array(12);
    crypto.getRandomValues(bytes);
    var chars = Array.prototype.map.call(bytes, function (b) { return all[b % all.length]; });
    chars[0] = letters[bytes[0] % letters.length];
    chars[11] = digits[bytes[11] % digits.length];
    return chars.join('');
  }

  userForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    clearErrors(userForm);
    var id = $('#user-id').value;
    var errors = { name: rules.personName(userInputs.name.value) };
    if (!id) {
      errors.email = rules.email(userInputs.email.value);
      errors.password = rules.password(userInputs.password.value);
    }
    if (showErrors(userForm, errors, userInputs)) return;

    var button = $('#user-save');
    setBusy(button, true, id ? 'Saving…' : 'Creating…');
    try {
      var saved = id
        ? await api.updateUser(id, { name: userInputs.name.value, role: userInputs.role.value, status: userInputs.status.value })
        : await api.createUser({ name: userInputs.name.value, email: userInputs.email.value, role: userInputs.role.value, password: userInputs.password.value });
      state.users = upsert(state.users, saved);
      var session = api.getSession();
      if (session && session.id === saved.id) { session.name = saved.name; session.role = saved.role; }
      if (session) $$('[data-admin-name]').forEach(function (el) { el.textContent = session.name; });
      userModal.hide();
      render();
      notify(id ? 'User updated' : 'User created');
    } catch (err) {
      if (err.code === 'email_taken') showErrors(userForm, { email: err.message }, userInputs);
      else if (err.code === 'last_admin' || err.code === 'self') showErrors(userForm, { role: err.message }, userInputs);
      else handleError(err);
    } finally {
      setBusy(button, false);
    }
  });

  // ---------- row actions ----------

  document.addEventListener('click', async function (e) {
    var target = e.target.closest('[data-action]');
    if (!target) return;
    var action = target.dataset.action;
    var id = target.dataset.id;
    var product = id && state.products.find(function (p) { return p.id === id; });
    var user = id && state.users.find(function (u) { return u.id === id; });

    try {
      if (action === 'open-order') openOrder(id);

      if (action === 'approve-payment') {
        setBusy(target, true, 'Approving…');
        try {
          var approved = await api.approvePayment(id);
          state.orders = upsert(state.orders, approved);
          render();
          renderOrderSheet();
          orderModalEl.focus();
          notify('Payment approved. Order is confirmed.');
        } catch (err) {
          handleError(err);
          if (document.body.contains(target)) setBusy(target, false);
        }
        return;
      }

      if (action === 'advance-order') {
        var current = state.orders.find(function (o) { return o.id === id; });
        if (current && flow.next(current.status)) await changeOrderStatus(id, flow.next(current.status), target);
      }

      if (action === 'cancel-order') {
        var toCancel = state.orders.find(function (o) { return o.id === id; });
        if (!toCancel) return;
        if (!(toCancel.status === 'placed' && toCancel.paymentStatus === 'pending_verification')) {
          notify('Cancel is only available while the EcoCash screenshot awaits approval and the order is still placed.');
          return;
        }
        var okC = await confirmDestructive('Cancel order ' + toCancel.orderNumber + '?', 'The customer will see that their order was cancelled. You can\'t undo this action.', 'Cancel Order', 'Keep Order');
        if (okC) await changeOrderStatus(id, 'cancelled', null);
      }

      if (action === 'manage-categories') openCategories();
      if (action === 'add-category') {
        e.preventDefault();
        await addCategory();
      }
      if (action === 'new-product') openProduct(null);
      if (action === 'edit-product' && product) openProduct(product);

      if (action === 'delete-category') {
        var cat = api.categories.find(function (c) { return c.id === id; });
        if (!cat) return;
        var okCat = await confirmDestructive('Delete "' + cat.name + '"?', 'This category will be removed from the shop. You can\'t undo this action.', 'Delete');
        if (!okCat) return;
        await api.deleteCategory(cat.id);
        api.categories = api.categories.filter(function (c) { return c.id !== cat.id; });
        if (state.productCategory === cat.id) state.productCategory = 'all';
        fillCategorySelects();
        renderCategoryList();
        renderProducts();
        notify('Category deleted');
      }
      if (action === 'new-user') openUser(null);
      if (action === 'edit-user' && user) openUser(user);

      if (action === 'toggle-product' && product) {
        var toggled = await api.saveProduct(Object.assign({}, product, { visible: !product.visible }));
        state.products = upsert(state.products, toggled);
        render();
        notify(product.visible ? 'Hidden from the app' : 'Now showing in the app');
      }

      if (action === 'delete-product' && product) {
        var okP = await confirmDestructive('Delete "' + product.name + '"?', 'This product will be removed from the app. You can\'t undo this action.', 'Delete');
        if (!okP) return;
        await api.deleteProduct(product.id);
        state.products = state.products.filter(function (p) { return p.id !== product.id; });
        render();
        notify('Product deleted');
      }

      if (action === 'suspend-user' && user) {
        var changed = await api.updateUser(user.id, { name: user.name, role: user.role, status: user.status === 'active' ? 'suspended' : 'active' });
        state.users = upsert(state.users, changed);
        render();
        notify(user.status === 'active' ? user.name + ' is suspended' : user.name + ' is active again');
      }

      if (action === 'delete-user' && user) {
        var okU = await confirmDestructive('Delete ' + user.name + '?', 'Their account, profile and saved details will be permanently deleted. You can\'t undo this action.', 'Delete');
        if (!okU) return;
        await api.deleteUser(user.id);
        state.users = state.users.filter(function (u) { return u.id !== user.id; });
        render();
        notify('User deleted');
      }
    } catch (err) {
      handleError(err);
    }
  });

  productForm.addEventListener('input', clearFieldError);
  productForm.addEventListener('change', clearFieldError);
  categoryForm.addEventListener('input', clearFieldError);
  userForm.addEventListener('input', clearFieldError);
  userForm.addEventListener('change', clearFieldError);

  // ---------- start ----------

  (async function start() {
    try {
      var restored = await api.loadSession();
      if (restored) showApp(restored);
      else showLogin();
    } catch (err) {
      showLogin();
      $('#login-error').textContent = err.message;
      $('#login-error').hidden = false;
    }
  })();
})();
