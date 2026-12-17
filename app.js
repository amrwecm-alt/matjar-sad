/* متجر صاد - Matjar Sad | نظام محاسبة ونقطة بيع */
const DB_KEY = 'matjar_sad_db_v1';

const METHODS = [
  { id: 'cash',   label: 'نقدي (كاش)',     icon: '💵', cls: '' },
  { id: 'card',   label: 'شبكة / بطاقة',   icon: '💳', cls: '' },
  { id: 'atm',    label: 'صرافة / ATM',    icon: '🏧', cls: '' },
  { id: 'tabby',  label: 'تابي Tabby',     icon: '🩵', cls: 'tabby' },
  { id: 'tamara', label: 'تمارا Tamara',   icon: '🟣', cls: 'tamara' },
  { id: 'bank',   label: 'تحويل بنكي',     icon: '🏦', cls: '' },
];
const methodLabel = id => (METHODS.find(m => m.id === id) || {}).label || id;
const r2 = n => Math.round((+n || 0) * 100) / 100;
const fmt = n => r2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
const fmtN = n => r2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function plusDays(n) { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const $ = id => document.getElementById(id);

/* ---------- State ---------- */
let db = loadDb();
let cart = [];               // أصناف الفاتورة الحالية
let payments = [];           // دفعات الكاش الحالية (تقسيم على طرق دفع)
let saleType = 'cash';       // cash | credit
let selectedMethod = 'cash';
let editingProductId = null, editingCustomerId = null;

function emptyDb() {
  return {
    settings: { name: 'متجر صاد', taxNumber: '', phone: '', address: '', vat: 15, prefix: 'INV' },
    products: [], customers: [], sales: [], purchases: [], expenses: [], receipts: [], treasury: [],
    counters: { sale: 1, purchase: 1 }
  };
}
function loadDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) { const d = JSON.parse(raw); if (d && d.settings && Array.isArray(d.products)) return d; }
  } catch (e) { /* ignore */ }
  localStorage.setItem(DB_KEY, JSON.stringify(demoDb()));
  return JSON.parse(localStorage.getItem(DB_KEY));
}
function save() { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

function demoDb() {
  const d = emptyDb();
  const t = todayStr();
  const ser = (serials, cost) => (serials || []).map(s => ({ serial: s, status: 'available', cost }));
  const mk = (name, barcode, category, brand, cost, price, qty, alert, unit, tracked, serials) =>
    ({ id: uid() + barcode, name, barcode, category, brand: brand || '', cost, price, qty, alertQty: alert, unit: unit || 'حبة', tracked: !!tracked, serials: tracked ? ser(serials, cost) : [] });
  d.products = [
    mk('آيفون 15 برو ماكس 256GB — تيتانيوم', '6282001', 'هواتف', 'Apple', 3950, 4449, 3, 2, 'جهاز', true, ['353101110001531', '353101110001532', '353101110001533']),
    mk('آيفون 13 — 128GB', '6282002', 'هواتف', 'Apple', 2150, 2449, 0, 2, 'جهاز', true, []),
    mk('سامسونج جالاكسي S24 ألترا 512GB', '6282003', 'هواتف', 'Samsung', 4100, 4699, 2, 2, 'جهاز', true, ['352099110045871', '352099110045872']),
    mk('سامسونج جالاكسي A55 — 128GB', '6282004', 'هواتف', 'Samsung', 1150, 1349, 4, 2, 'جهاز', true, ['356789110078901', '356789110078902', '356789110078903', '356789110078904']),
    mk('شاومي ريدمي نوت 13 — 256GB', '6282005', 'هواتف', 'Xiaomi', 620, 749, 6, 3, 'جهاز', true, ['861234110056701', '861234110056702', '861234110056703', '861234110056704', '861234110056705', '861234110056706']),
    mk('غطاء حماية MagSafe للآيفون 15', '6282101', 'إكسسوارات وحماية', 'Apple', 25, 45, 30, 10),
    mk('شاحن سريع 25W — USB-C', '6282102', 'شواحن وكابلات', 'Samsung', 35, 65, 3, 10),
    mk('كابل USB-C مضفّر 1 متر', '6282103', 'شواحن وكابلات', 'Anker', 30, 55, 45, 10),
    mk('سماعات إيربودز برو 2', '6282201', 'سماعات وأصوات', 'Apple', 720, 849, 5, 3),
    mk('سماعات سلكية Type-C', '6282202', 'سماعات وأصوات', '', 15, 29, 60, 15),
    mk('واقي شاشة زجاجي — حماية كاملة', '6282203', 'إكسسوارات وحماية', '', 8, 20, 200, 50),
    mk('باور بانك 20000mAh شحن سريع', '6282301', 'شواحن وكابلات', '', 70, 119, 2, 8),
    mk('ساعة ذكية — شاشة AMOLED', '6282302', 'إكسسوارات وحماية', '', 180, 299, 8, 3),
    mk('بطارية آيفون أصلية (قطع صيانة)', '6282401', 'صيانة وقطع غيار', 'Apple', 320, 450, 4, 2),
    mk('شاشة آيفون 12 — قطعة أصلية', '6282402', 'صيانة وقطع غيار', 'Apple', 610, 820, 0, 2),
  ];
  d.customers = [
    { id: uid() + 'a', name: 'أبو فهد — عميل آجل', phone: '0555123456', address: 'حي الروضة', opening: 0 },
    { id: uid() + 'b', name: 'مؤسسة النور للأجهزة', phone: '0112345678', address: 'الرياض', opening: 1250 },
    { id: uid() + 'c', name: 'أم سارة', phone: '0555987654', address: '', opening: 0 },
  ];
  const P = Object.fromEntries(d.products.map(p => [p.barcode, p]));
  const demoSale = (number, type, customer, items, methodAmounts, dueDate) => {
    const its = items.map(([code, qty, serial]) => {
      const p = P[code]; p.qty -= qty;
      if (serial) { const s = (p.serials || []).find(x => x.serial === serial); if (s) s.status = 'sold'; }
      return { productId: p.id, name: p.name, qty, price: p.price, cost: p.cost, serials: serial ? [serial] : [] };
    });
    const total = r2(its.reduce((s, i) => s + i.qty * i.price, 0));
    const pays = methodAmounts.map(([m, a]) => ({ method: m, amount: a, ref: '' }));
    const sale = { id: uid() + number, number, date: t, type, customerId: customer ? customer.id : '', customerName: customer ? customer.name : 'عميل نقدي', items: its, discount: 0, total, payments: pays, dueDate: dueDate || '', notes: 'فاتورة تجريبية — محل جوالات' };
    d.sales.push(sale);
    pays.forEach(pay => d.treasury.push({ id: uid(), date: t, dir: 'in', method: pay.method, amount: pay.amount, desc: 'مبيعات كاش — فاتورة ' + number, refId: sale.id, refType: 'sale' }));
    return sale;
  };
  demoSale('INV-0001', 'cash', null, [['6282203', 1], ['6282101', 1]], [['cash', 65]]);
  demoSale('INV-0002', 'cash', d.customers[2], [['6282004', 1, '356789110078901']], [['tabby', 1349]]);
  demoSale('INV-0003', 'credit', d.customers[0], [['6282001', 1, '353101110001531'], ['6282102', 1]], [['cash', 1000]], plusDays(14));
  demoSale('INV-0004', 'cash', null, [['6282201', 1], ['6282103', 1]], [['card', 500], ['tamara', 404]]);
  d.counters.sale = 5;
  d.purchases = [
    { id: uid(), number: 'PUR-0001', date: t, supplier: 'وكيل سامسونج المعتمد', productId: P['6282003'].id, productName: P['6282003'].name, qty: 2, cost: 4100, total: 8200, method: 'bank', notes: 'دفعة جديدة أجهزة S24', serials: ['352099110045871', '352099110045872'] }
  ];
  d.counters.purchase = 2;
  d.expenses = [{ id: uid(), date: t, category: 'عمولات تابي / تمارا', desc: 'عمولة مبيعات تابي وتمارا', amount: 85, method: 'bank' }];
  d.treasury.push({ id: uid(), date: t, dir: 'out', method: 'bank', amount: 85, desc: 'مصروف: عمولات تابي / تمارا', refId: d.expenses[0].id, refType: 'expense' });
  return d;
}

/* ---------- Helpers ---------- */
function toast(msg, err) {
  const t = $('toast'); t.textContent = msg; t.className = 'toast' + (err ? ' err' : '');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.add('hidden'), 3200);
}
function nextInvoiceNumber() { return db.settings.prefix + '-' + String(db.counters.sale).padStart(4, '0'); }
function salePaid(s) { return r2((s.payments || []).reduce((a, p) => a + (+p.amount || 0), 0)); }
function saleDue(s) { return r2(s.total - salePaid(s)); }
function saleStatus(s) {
  if (saleDue(s) <= 0.01) return { key: 'paid', label: 'مدفوعة ✓', cls: '' };
  if (salePaid(s) > 0) return { key: 'partial', label: 'جزئي — متبقي ' + fmt(saleDue(s)), cls: 'gold' };
  return { key: 'credit', label: 'آجلة', cls: 'red' };
}
function typeBadge(s) { return s.type === 'cash' ? '<span class="badge">💵 كاش</span>' : '<span class="badge gold">⏳ آجل</span>'; }
function paymentsSummary(s) {
  if (!s.payments || !s.payments.length) return s.type === 'credit' ? '<span class="muted">بدون دفعة مقدمة</span>' : '—';
  const g = {};
  s.payments.forEach(p => { g[p.method] = (g[p.method] || 0) + p.amount; });
  return Object.entries(g).map(([m, a]) => esc(methodLabel(m)) + ': ' + fmt(a)).join('<br>');
}
function customerBalance(cid) {
  const c = db.customers.find(x => x.id === cid); if (!c) return 0;
  let bal = +c.opening || 0;
  db.sales.filter(s => s.type === 'credit' && s.customerId === cid).forEach(s => { bal += saleDue(s); });
  db.receipts.filter(r => r.customerId === cid).forEach(r => { bal -= +r.amount || 0; });
  return r2(bal);
}
function balanceBadge(cid) {
  const b = customerBalance(cid);
  if (b > 0.01) return '<span class="badge red">عليه آجل: ' + fmt(b) + '</span>';
  if (b < -0.01) return '<span class="badge blue">له رصيد مقدم: ' + fmt(-b) + '</span>';
  return '<span class="badge">لا يوجد عليه آجل</span>';
}
function expensesTotal(from, to) {
  return r2(db.expenses.filter(e => (!from || e.date >= from) && (!to || e.date <= to)).reduce((a, e) => a + (+e.amount || 0), 0));
}
function saleProfit(s) {
  const vat = +db.settings.vat || 0;
  const revenueNet = (+db.settings.vat >= 0) ? s.total / (1 + vat / 100) : s.total;
  const cost = (s.items || []).reduce((a, i) => a + i.qty * (+i.cost || 0), 0);
  return r2(revenueNet - cost);
}

/* ---------- Navigation ---------- */
const TITLES = { dashboard: 'لوحة التحكم', pos: 'فاتورة مبيعات جديدة', invoices: 'فواتير المبيعات', products: 'المنتجات والمخزون', customers: 'العملاء والآجل', purchases: 'فواتير المشتريات', expenses: 'المصروفات', treasury: 'الخزينة والصندوق', reports: 'التقارير', settings: 'الإعدادات والنسخ الاحتياطي' };
function go(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  $('view-' + view).classList.remove('hidden');
  document.querySelectorAll('#mainNav button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  $('pageTitle').textContent = TITLES[view] || '';
  const viewEl = $('view-' + view);
  viewEl.classList.remove('view-enter'); void viewEl.offsetWidth; viewEl.classList.add('view-enter');
  if (view === 'dashboard') renderDashboard();
  if (view === 'pos') { renderPosProducts(); renderCart(); }
  if (view === 'invoices') renderInvoices();
  if (view === 'products') renderProducts();
  if (view === 'customers') { renderCustomers(); renderReceipts(); fillCustomerSelects(); }
  if (view === 'purchases') renderPurchases();
  if (view === 'expenses') renderExpenses();
  if (view === 'treasury') renderTreasury();
  if (view === 'reports') renderReports();
  if (view === 'settings') fillSettings();
  requestAnimationFrame(() => animateCardValues());
  window.scrollTo(0, 0);
}

/* ---------- POS: products & cart ---------- */
function renderPosProducts() {
  const q = ($('posSearch').value || '').trim().toLowerCase();
  const cat = $('posCategory').value || '';
  const list = db.products.filter(p => (!q || p.name.toLowerCase().includes(q) || (p.barcode || '').includes(q) || (p.brand || '').toLowerCase().includes(q) || (p.serials || []).some(s => s.serial.includes(q))) && (!cat || p.category === cat));
  $('posProducts').innerHTML = list.length ? list.map((p, i) => `
    <div class="prod-card ${p.qty <= 0 ? 'out' : ''}" style="animation-delay:${i * 45}ms" onclick="addToCart('${p.id}')" title="${esc(p.name)}">
      <div class="prod-ic">${esc((p.name || 'ص').trim().charAt(0))}</div>
      <div class="pname">${esc(p.name)}</div>
      <div class="pprice">${fmt(p.price)}</div>
      <div class="pstock">${p.tracked ? ('📱 متوفر ' + availSerials(p).length + ' جهاز بالسيريال') : p.qty > 0 ? ('المخزون: ' + fmtN(p.qty) + ' ' + esc(p.unit || '')) : '⚠️ نفدت الكمية'}</div>
    </div>`).join('') : '<p class="muted" style="grid-column:1/-1;text-align:center;padding:30px">لا توجد منتجات مطابقة — أضف منتجات من قسم «المنتجات والمخزون»</p>';
}
function availSerials(p) { return ((p && p.serials) || []).filter(s => s.status === 'available'); }
function pickSerials(p, n) {
  if (!p.tracked) return [];
  const used = new Set(cart.flatMap(c => c.serials || []));
  return availSerials(p).filter(s => !used.has(s.serial)).slice(0, n).map(s => s.serial);
}
function addToCart(pid) {
  const p = db.products.find(x => x.id === pid); if (!p) return;
  const ex = cart.find(c => c.productId === pid);
  if (ex) { ex.qty = r2(ex.qty + 1); ex.serials = [...(ex.serials || []), ...pickSerials(p, 1)]; }
  else cart.push({ productId: p.id, name: p.name, qty: 1, price: +p.price || 0, cost: +p.cost || 0, serials: pickSerials(p, 1) });
  renderCart();
}
function cartQty(i, v) {
  const n = parseFloat(v);
  if (isFinite(n) && n > 0) {
    cart[i].qty = n;
    const p = db.products.find(x => x.id === cart[i].productId);
    if (p && p.tracked) {
      cart[i].serials = cart[i].serials || [];
      while (cart[i].serials.length < Math.ceil(n)) { const nx = pickSerials(p, 1)[0]; cart[i].serials.push(nx || ''); }
      cart[i].serials.length = Math.min(cart[i].serials.length, Math.ceil(n));
    }
  } else if (n === 0) cart.splice(i, 1);
  renderCart();
}
function setCartSerial(i, si, val) { if (!cart[i].serials) cart[i].serials = []; cart[i].serials[si] = val; renderCart(); }
function serialSelects(c) {
  const p = db.products.find(x => x.id === c.productId);
  if (!p || !p.tracked) return (c.serials && c.serials.length) ? '<div>' + c.serials.map(s => '<span class="serial-tag">📱 ' + esc(s) + '</span>').join(' ') + '</div>' : '';
  const idx = cart.indexOf(c);
  const avail = availSerials(p).map(s => s.serial);
  const wanted = Math.max(Math.ceil(+c.qty || 0), (c.serials || []).length);
  let h = '';
  for (let k = 0; k < wanted; k++) {
    const cur = (c.serials || [])[k] || '';
    const opts = [...new Set([cur, ...avail].filter(Boolean))];
    h += `<select class="serial-select" onchange="setCartSerial(${idx},${k},this.value)" title="اختر سيريال / IMEI الجهاز"><option value="">— اختر IMEI الجهاز —</option>${opts.map(s => `<option value="${esc(s)}" ${s === cur ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
  }
  return h;
}
function cartPrice(i, v) { const n = parseFloat(v); if (isFinite(n) && n >= 0) cart[i].price = n; renderCart(); }
function cartRemove(i) { cart.splice(i, 1); renderCart(); }

function calcCart() {
  const subtotal = r2(cart.reduce((a, c) => a + c.qty * c.price, 0));
  let discount = r2(parseFloat($('invoiceDiscount')?.value) || 0);
  discount = Math.max(0, Math.min(discount, subtotal));
  const total = r2(subtotal - discount);
  const vatRate = +db.settings.vat || 0;
  const vatPart = r2(total - total / (1 + vatRate / 100));
  const costTotal = cart.reduce((a, c) => a + c.qty * (+c.cost || 0), 0);
  const profit = r2(total / (1 + vatRate / 100) - costTotal);
  const paidCash = r2(payments.reduce((a, p) => a + p.amount, 0));
  let prepaid = 0;
  if (saleType === 'credit') { prepaid = r2(Math.max(0, Math.min(parseFloat($('creditPaid')?.value) || 0, total))); }
  return { subtotal, discount, total, vatPart, profit, paidCash, prepaid };
}

function renderCart() {
  const el = $('cartTable');
  if (!el) return;
  el.innerHTML = cart.length ? `<thead><tr><th>الصنف</th><th>السعر</th><th>الكمية</th><th>الإجمالي</th><th></th></tr></thead><tbody>` +
    cart.map((c, i) => `<tr>
      <td><b>${esc(c.name)}</b>${serialSelects(c)}</td>
      <td><input class="price" type="number" step="0.01" min="0" value="${c.price}" onchange="cartPrice(${i},this.value)"></td>
      <td><input class="qty" type="number" step="0.01" min="0" value="${c.qty}" onchange="cartQty(${i},this.value)"></td>
      <td><b>${fmt(c.qty * c.price)}</b></td>
      <td><button class="btn small danger" onclick="cartRemove(${i})">✕</button></td></tr>`).join('') + `</tbody>`
    : '<tbody><tr><td class="empty-cart">سلّة الفاتورة فارغة — اضغط على منتج لإضافته</td></tr></tbody>';

  const t = calcCart();
  $('tSubtotal').textContent = fmt(t.subtotal);
  $('tVat').textContent = fmt(t.vatPart);
  $('tTotal').textContent = fmt(t.total);
  $('tProfit').textContent = fmt(t.profit);
  $('vatRateLbl').textContent = db.settings.vat;
  $('invoiceNoPreview').textContent = nextInvoiceNumber();

  // قائمة الدفعات
  $('paymentsList').innerHTML = payments.map((p, i) => `
    <div class="pay-line"><span>${METHODS.find(m => m.id === p.method)?.icon || ''} <b>${esc(methodLabel(p.method))}</b> — ${fmt(p.amount)}${p.ref ? ' <small class="muted">(' + esc(p.ref) + ')</small>' : ''}</span>
    <button class="del" onclick="removePayment(${i})" title="حذف الدفعة">✕</button></div>`).join('');

  const remaining = r2(t.total - t.paidCash);
  const ps = $('payStatus');
  if (saleType === 'cash') {
    if (t.total <= 0) { ps.className = 'pay-status'; ps.textContent = 'أضف أصنافاً إلى الفاتورة أولاً'; }
    else if (remaining > 0.005) { ps.className = 'pay-status warn'; ps.textContent = '⏳ متبقي للسداد: ' + fmt(remaining) + ' — أضف دفعة بهذه الطرق أو اضغط «دفع كامل»'; }
    else if (remaining < -0.005) { ps.className = 'pay-status warn'; ps.textContent = '⚠️ المدفوع أكثر من الإجمالي بمقدار ' + fmt(-remaining); }
    else { ps.className = 'pay-status ok'; ps.textContent = '✅ تم سداد كامل الإجمالي (' + fmt(t.total) + ') — جاهزة للإتمام'; }
    $('creditHint').textContent = '';
  } else {
    const due = r2(t.total - t.prepaid);
    ps.className = 'pay-status warn';
    ps.textContent = t.prepaid > 0 ? ('دفعة مقدمة: ' + fmt(t.prepaid) + ' — المتبقي آجلاً على العميل: ' + fmt(due)) : ('كامل الإجمالي ' + fmt(t.total) + ' سيُسجَّل آجلاً على العميل');
    const cid = $('saleCustomer').value;
    $('creditHint').innerHTML = cid ? ('رصيد العميل الحالي قبل هذه الفاتورة: <b>' + fmt(customerBalance(cid)) + '</b> — وبعدها سيصبح: <b>' + fmt(r2(customerBalance(cid) + due)) + '</b> (يستحق بتاريخ ' + esc($('dueDate').value || '—') + ')')
      : '⚠️ اختر العميل أولاً — الفاتورة الآجلة لا تتم بدون عميل محدد.';
  }
  $('payAmount').placeholder = remaining > 0 ? ('المبلغ — المتبقي: ' + fmtN(remaining)) : 'المبلغ ر.س';
}

/* ---------- POS: نوع الفاتورة وطرق الدفع ---------- */
function initMethods() {
  $('methodGrid').innerHTML = METHODS.map(m => `
    <button type="button" class="method-btn ${m.cls} ${selectedMethod === m.id ? 'selected' : ''}" data-method="${m.id}" onclick="selectMethod('${m.id}')">
      <span class="ic">${m.icon}</span>${esc(m.label)}</button>`).join('');
  $('quickPayBtns').innerHTML = METHODS.map(m => `<button class="btn ghost" onclick="payFull('${m.id}')">دفع كامل ${esc(m.label.split(' ')[0])}</button>`).join('');
  $('creditPaidMethod').innerHTML = METHODS.map(m => `<option value="${m.id}">${esc(m.label)}</option>`).join('');
}
function selectMethod(id) {
  selectedMethod = id;
  document.querySelectorAll('.method-btn').forEach(b => b.classList.toggle('selected', b.dataset.method === id));
  const t = calcCart(); const rem = r2(t.total - t.paidCash);
  if (rem > 0 && document.activeElement !== $('payAmount')) $('payAmount').value = rem;
}
function setSaleType(type) {
  saleType = type;
  document.querySelectorAll('#saleTypeToggle button').forEach(b => b.classList.toggle('selected', b.dataset.type === type));
  $('cashPanel').classList.toggle('hidden', type !== 'cash');
  $('creditPanel').classList.toggle('hidden', type !== 'credit');
  if (type === 'credit' && !$('dueDate').value) $('dueDate').value = plusDays(30);
  renderCart();
}
function addPayment() {
  const t = calcCart();
  const amt = r2(parseFloat($('payAmount').value) || 0);
  const rem = r2(t.total - t.paidCash);
  if (amt <= 0) return toast('أدخل مبلغ الدفعة', true);
  if (amt > rem + 0.005) return toast('المبلغ أكبر من المتبقي (' + fmt(rem) + ')', true);
  payments.push({ method: selectedMethod, amount: amt, ref: $('payRef').value.trim() });
  $('payAmount').value = ''; $('payRef').value = '';
  renderCart();
}
function removePayment(i) { payments.splice(i, 1); renderCart(); }
function payFull(method) {
  const t = calcCart(); const rem = r2(t.total - t.paidCash);
  if (rem <= 0) return toast('لا يوجد مبلغ متبقي للسداد', true);
  const ex = payments.find(p => p.method === method && !p.ref);
  if (ex) ex.amount = r2(ex.amount + rem);
  else payments.push({ method, amount: rem, ref: '' });
  renderCart();
}

/* ---------- Customers (selects + quick add) ---------- */
function fillCustomerSelects() {
  const cur1 = $('saleCustomer')?.value || '', cur2 = $('rCustomer')?.value || '';
  const opts = db.customers.map(c => `<option value="${c.id}">${esc(c.name)}${customerBalance(c.id) > 0.01 ? ' — عليه ' + fmtN(customerBalance(c.id)) + ' ر.س' : ''}</option>`).join('');
  if ($('saleCustomer')) $('saleCustomer').innerHTML = `<option value="">👤 عميل نقدي (بدون اسم)</option>` + opts;
  if ($('saleCustomer')) $('saleCustomer').value = cur1 && db.customers.some(c => c.id === cur1) ? cur1 : '';
  if ($('rCustomer')) { $('rCustomer').innerHTML = '<option value="">— اختر العميل —</option>' + opts; $('rCustomer').value = cur2; }
  const sup = [...new Set(db.purchases.map(p => p.supplier).filter(Boolean))];
  $('supplierList').innerHTML = sup.map(s => `<option value="${esc(s)}">`).join('');
  onCustomerChange();
}
function onCustomerChange() {
  const cid = $('saleCustomer')?.value || '';
  const box = $('creditCustomerInfo');
  if (box) {
    if (cid) { box.classList.remove('hidden'); box.innerHTML = '👤 <b>' + esc((db.customers.find(c => c.id === cid) || {}).name || '') + '</b> — ' + balanceBadge(cid); }
    else box.classList.add('hidden');
  }
  renderCart();
}
function quickAddCustomer() {
  const name = $('quickCustName').value.trim();
  if (!name) return toast('اكتب اسم العميل الجديد', true);
  const c = { id: uid(), name, phone: $('quickCustPhone').value.trim(), address: '', opening: 0 };
  db.customers.push(c); save();
  $('quickCustName').value = ''; $('quickCustPhone').value = '';
  fillCustomerSelects(); $('saleCustomer').value = c.id; onCustomerChange();
  toast('تمت إضافة العميل: ' + name);
}

/* ---------- إتمام فاتورة المبيعات ---------- */
function completeSale(shouldPrint) {
  if (!cart.length) return toast('الفاتورة فارغة — أضف منتجاً أولاً', true);
  const t = calcCart();
  if (t.total <= 0) return toast('إجمالي الفاتورة صفر', true);
  for (const item of cart) {
    const p = db.products.find(x => x.id === item.productId);
    if (p && item.qty > p.qty && !confirm('⚠️ الكمية المطلوبة من «' + p.name + '" (' + item.qty + ') أكبر من المخزون (' + p.qty + ').\nإتمام البيع وتسجيل كمية سالبة بالمخزون؟')) return;
  }
  for (const item of cart) {
    const p = db.products.find(x => x.id === item.productId);
    if (p && p.tracked) {
      const ss = (item.serials || []).slice(0, Math.ceil(+item.qty || 0));
      if (ss.length < Math.ceil(+item.qty || 0) || ss.some(s => !s) || new Set(ss).size !== ss.length)
        return toast('📱 اختر سيريال / IMEI لكل جهاز في الفاتورة: ' + p.name, true);
    }
  }
  const cid = $('saleCustomer').value;
  const cust = db.customers.find(c => c.id === cid);
  let salePayments = [];
  if (saleType === 'cash') {
    const rem = r2(t.total - t.paidCash);
    if (Math.abs(rem) > 0.05) return toast('⚠️ الفاتورة النقدية غير مسددة بالكامل — المتبقي: ' + fmt(rem) + '. أكمل الدفع أولاً أو حوّلها إلى آجل.', true);
    salePayments = payments.map(p => ({ ...p }));
  } else {
    if (!cid) return toast('⚠️ الفاتورة الآجلة تحتاج اختيار عميل محدد', true);
    if (!$('dueDate').value) return toast('حدد تاريخ استحقاق الآجل', true);
    if (t.prepaid > 0) salePayments = [{ method: $('creditPaidMethod').value, amount: t.prepaid, ref: 'دفعة مقدمة' }];
  }

  const sale = {
    id: uid(), number: nextInvoiceNumber(), date: todayStr(),
    type: saleType,
    customerId: cid || '', customerName: cust ? cust.name : 'عميل نقدي',
    items: cart.map(c => ({ productId: c.productId, name: c.name, qty: +c.qty, price: +c.price, cost: +c.cost, serials: (c.serials || []).slice(0, Math.ceil(+c.qty || 0)) })),
    discount: t.discount, total: t.total, payments: salePayments,
    dueDate: saleType === 'credit' ? $('dueDate').value : '',
    notes: $('saleNotes').value.trim()
  };
  sale.items.forEach(it => {
    const p = db.products.find(x => x.id === it.productId);
    if (p) {
      p.qty = r2(p.qty - it.qty);
      (it.serials || []).forEach(sn => { const s = (p.serials || []).find(x => x.serial === sn); if (s) { s.status = 'sold'; s.saleNumber = sale.number; s.soldDate = sale.date; } });
    }
  });
  salePayments.forEach(pay => db.treasury.push({ id: uid(), date: sale.date, dir: 'in', method: pay.method, amount: pay.amount, desc: (sale.type === 'cash' ? 'مبيعات كاش' : 'دفعة مقدمة آجل') + ' — فاتورة ' + sale.number, refId: sale.id, refType: 'sale' }));
  db.sales.push(sale); db.counters.sale++;
  save();
  toast('✔ تمت الفاتورة ' + sale.number + ' — ' + saleStatus(sale).label);
  if (shouldPrint) printInvoice(sale, '80');
  resetPos(false);
  renderDashboard(); renderInvoices(); renderPosProducts(); fillCustomerSelects(); updateLowStock();
}
function resetPos(focusMsg = true) {
  cart = []; payments = [];
  $('invoiceDiscount').value = 0; $('saleNotes').value = '';
  $('creditPaid').value = 0; $('payAmount').value = ''; $('payRef').value = '';
  $('saleCustomer').value = '';
  setSaleType('cash'); $('dueDate').value = plusDays(30);
  renderCart(); onCustomerChange();
  if (focusMsg) toast('فاتورة جديدة فارغة');
}

/* ---------- Animated counters ---------- */
function animateCardValues() {
  document.querySelectorAll('.card .v').forEach(el => {
    if (el.dataset.anim) return; el.dataset.anim = '1';
    const hasRS = (el.textContent || '').includes('ر.س');
    const target = parseFloat((el.textContent || '').replace(/[^0-9.\-]/g, ''));
    if (!isFinite(target)) return;
    const show = v => hasRS ? fmt(v) : fmtN(v);
    const t0 = performance.now(), dur = 780;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = show(target * e);
      if (p < 1) requestAnimationFrame(step); else el.textContent = show(target);
    };
    requestAnimationFrame(step);
  });
}

/* ---------- Dashboard ---------- */
function renderDashboard() {
  const t = todayStr();
  const todaySales = db.sales.filter(s => s.date === t);
  const salesToday = r2(todaySales.reduce((a, s) => a + s.total, 0));
  const paidToday = r2(todaySales.reduce((a, s) => a + salePaid(s), 0));
  const creditToday = r2(todaySales.filter(s => s.type === 'credit').reduce((a, s) => a + saleDue(s), 0));
  const profitToday = r2(todaySales.reduce((a, s) => a + saleProfit(s), 0) - expensesTotal(t, t));
  const outstanding = r2(db.customers.reduce((a, c) => a + Math.max(0, customerBalance(c.id)), 0) + (db.customers.reduce((a, c) => a + c.opening, 0) ? 0 : 0));
  const stockVal = r2(db.products.reduce((a, p) => a + p.qty * (+p.cost || 0), 0));
  const trackedUnits = db.products.filter(p => p.tracked).reduce((a, p) => a + availSerials(p).length, 0);
  const lowCount = db.products.filter(p => p.qty <= (+p.alertQty || 0)).length;
  $('dashCards').innerHTML = `
    <div class="card gold"><div class="k">مبيعات اليوم</div><div class="v">${fmt(salesToday)}</div><div class="s">${todaySales.length} فاتورة</div></div>
    <div class="card green"><div class="k">المحصّل اليوم فعلياً</div><div class="v">${fmt(paidToday)}</div><div class="s">كاش + شبكة + تابي + تمارا...</div></div>
    <div class="card blue"><div class="k">آجل اليوم</div><div class="v">${fmt(creditToday)}</div><div class="s">مبيعات آجلة جديدة</div></div>
    <div class="card red"><div class="k">إجمالي الآجل المستحق</div><div class="v">${fmt(outstanding)}</div><div class="s">على العملاء الآن</div></div>
    <div class="card blue"><div class="k">📱 أجهزة جوال بالمخزون</div><div class="v">${fmtN(trackedUnits)}</div><div class="s">متوفرة بالسيريال IMEI — أصناف ناقصة/نافدة: ${lowCount}</div></div>
    <div class="card green"><div class="k">ربح اليوم (بعد المصروفات)</div><div class="v">${fmt(profitToday)}</div><div class="s">قيمة المخزون بالتكلفة: ${fmt(stockVal)}</div></div>`;

  // حسب طريقة الدفع اليوم
  const byM = {};
  todaySales.forEach(s => (s.payments || []).forEach(p => { byM[p.method] = (byM[p.method] || 0) + p.amount; }));
  const max = Math.max(1, ...Object.values(byM));
  $('dashByMethod').innerHTML = todaySales.length ? METHODS.filter(m => byM[m.id]).map(m => `
    <div class="bar-row"><span class="lbl2">${m.icon} ${esc(m.label)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(byM[m.id] / max * 100)}%"></div></div><b>${fmt(byM[m.id])}</b></div>`).join('')
    : '<p class="muted">لا توجد مبيعات اليوم بعد — اعمل أول فاتورة من قسم «فاتورة مبيعات جديدة»</p>';

  const outItems = db.products.filter(p => p.qty <= 0);
  const lowItems = db.products.filter(p => p.qty > 0 && p.qty <= (+p.alertQty || 0));
  const debtors = db.customers.filter(c => customerBalance(c.id) > 0.01).sort((a, b) => customerBalance(b.id) - customerBalance(a.id)).slice(0, 5);
  const stockRow = (p, label, color) => `<div class="alert-item"><span>${label} <b>${esc(p.name)}</b>${p.brand ? ' <small class="muted">(' + esc(p.brand) + ')</small>' : ''}</span><span><b style="color:${color}">${p.qty <= 0 ? 'نافد' : 'باقي ' + fmtN(p.qty)}</b> <button class="btn small primary" onclick="reorder('${p.id}')">🛒 شراء</button></span></div>`;
  $('dashAlerts').innerHTML =
    outItems.map(p => stockRow(p, '🔴 نافد من المخزن', '#B3261E')).join('') +
    lowItems.map(p => stockRow(p, '📦 مخزون منخفض', '#B34A00')).join('') +
    ((!outItems.length && !lowItems.length) ? '<div class="alert-item">✅ المخزن مكتمل — لا أصناف ناقصة</div>' : '') +
    debtors.map(c => `<div class="alert-item"><span>⏳ آجل على: <b>${esc(c.name)}</b></span><b>${fmt(customerBalance(c.id))}</b></div>`).join('');

  const last = [...db.sales].slice(-8).reverse();
  $('dashInvoices').innerHTML = last.length ? `<thead><tr><th>الفاتورة</th><th>التاريخ</th><th>العميل</th><th>النوع</th><th>الحالة</th><th>الإجمالي</th></tr></thead><tbody>` +
    last.map(s => `<tr><td><b>${esc(s.number)}</b></td><td>${s.date}</td><td>${esc(s.customerName)}</td><td>${typeBadge(s)}</td><td>${saleStatus(s).label}</td><td><b>${fmt(s.total)}</b></td></tr>`).join('') + '</tbody>'
    : '<tbody><tr><td class="muted" style="text-align:center;padding:20px">لا توجد فواتير بعد</td></tr></tbody>';

  const lastPur = [...db.purchases].slice(-5).reverse();
  const dpEl = $('dashPurchases');
  if (dpEl) dpEl.innerHTML = lastPur.length ? `<thead><tr><th>فاتورة الشراء</th><th>المورد</th><th>الصنف</th><th>الكمية</th><th>الإجمالي</th><th>الدفع</th></tr></thead><tbody>` +
    lastPur.map(p => `<tr><td><b>${esc(p.number)}</b><br><small class="muted">${p.date}</small></td><td>${esc(p.supplier)}</td><td>${esc(p.productName)}${(p.serials && p.serials.length) ? '<br><span class="serial-tag">📱 ' + p.serials.length + ' سيريال</span>' : ''}</td><td>${fmtN(p.qty)}</td><td><b>${fmt(p.total)}</b></td><td>${p.method === 'credit' ? '<span class="badge gold">آجل للمورد</span>' : esc(methodLabel(p.method))}</td></tr>`).join('') + '</tbody>'
    : '<tbody><tr><td class="muted" style="text-align:center;padding:20px">لا توجد مشتريات بعد — اشترِ أول دفعة أجهزة من قسم «فواتير المشتريات»</td></tr></tbody>';
}
function updateLowStock() {
  const low = db.products.filter(p => p.qty <= (+p.alertQty || 0));
  const el = $('lowStockAlert');
  if (low.length) { el.classList.add('show'); el.innerHTML = '⚠️ منتجات على حد التنبيه: ' + low.length + '<br>' + low.slice(0, 3).map(p => esc(p.name) + ' (' + fmtN(p.qty) + ')').join('<br>'); }
  else el.classList.remove('show');
  try {
    const bn = $('brandName'); const nm = (db.settings.name || 'متجر صاد').trim(); const parts = nm.split(/\s+/);
    bn.innerHTML = parts.length > 1 ? esc(parts.slice(0, -1).join(' ')) + ' <span>' + esc(parts[parts.length - 1]) + '</span>' : esc(nm);
  } catch (e) {}
}

/* ---------- Invoices list & detail ---------- */
function renderInvoices() {
  const q = ($('invSearch').value || '').trim().toLowerCase();
  const type = $('invTypeFilter').value, st = $('invStatusFilter').value, dt = $('invDate').value;
  const list = [...db.sales].reverse().filter(s =>
    (!q || s.number.toLowerCase().includes(q) || (s.customerName || '').toLowerCase().includes(q)) &&
    (!type || s.type === type) && (!st || saleStatus(s).key === st) && (!dt || s.date === dt));
  $('invoicesTable').innerHTML = list.length ? `<thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>العميل</th><th>النوع</th><th>طريقة(ق) الدفع</th><th>الحالة</th><th>الإجمالي</th><th>إجراءات</th></tr></thead><tbody>` +
    list.map(s => `<tr>
      <td><b>${esc(s.number)}</b></td><td>${s.date}${s.type === 'credit' && s.dueDate ? '<br><small class="muted">استحقاق: ' + s.dueDate + '</small>' : ''}</td>
      <td>${esc(s.customerName)}</td><td>${typeBadge(s)}</td><td>${paymentsSummary(s)}</td>
      <td><span class="badge ${saleStatus(s).cls}">${saleStatus(s).label}</span></td><td><b>${fmt(s.total)}</b></td>
      <td><button class="btn small ghost" onclick="viewInvoice('${s.id}')">عرض</button>
          <button class="btn small dark" onclick="printById('${s.id}')">🖨 طباعة</button>
          <button class="btn small danger" onclick="deleteSale('${s.id}')">حذف</button></td></tr>`).join('') + '</tbody>'
    : '<tbody><tr><td style="text-align:center;padding:24px" class="muted">لا توجد فواتير مطابقة</td></tr></tbody>';
}
function viewInvoice(id) {
  const s = db.sales.find(x => x.id === id); if (!s) return;
  const vatRate = +db.settings.vat || 0;
  const vatPart = r2(s.total - s.total / (1 + vatRate / 100));
  $('modalContent').innerHTML = `
    <h2 style="margin-top:0">فاتورة مبيعات ${esc(s.number)}</h2>
    <p><b>${esc(db.settings.name)}</b> — ${esc(s.date)} — ${typeBadge(s)} <span class="badge ${saleStatus(s).cls}">${saleStatus(s).label}</span></p>
    <p>العميل: <b>${esc(s.customerName)}</b>${s.type === 'credit' ? ' — تاريخ الاستحقاق: <b>' + esc(s.dueDate || '—') + '</b>' : ''}</p>
    <table><thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>
    ${s.items.map(i => `<tr><td>${esc(i.name)}${(i.serials && i.serials.length) ? '<br>' + i.serials.map(sn => '<span class="serial-tag">📱 ' + esc(sn) + '</span>').join(' ') : ''}</td><td>${fmtN(i.qty)}</td><td>${fmt(i.price)}</td><td>${fmt(i.qty * i.price)}</td></tr>`).join('')}
    </tbody></table>
    <div class="totals">
      ${(+s.discount > 0) ? `<div class="row between"><span>الخصم</span><b>- ${fmt(s.discount)}</b></div>` : ''}
      <div class="row between"><span>منه الضريبة (${vatRate}%) — شامل الضريبة</span><b>${fmt(vatPart)}</b></div>
      <div class="row between grand"><span>الإجمالي</span><b>${fmt(s.total)}</b></div>
    </div>
    <h4>تفصيل السداد / طريقة الدفع</h4>
    ${s.payments && s.payments.length ? s.payments.map(p => `<div class="pay-line"><span>${esc(methodLabel(p.method))}${p.ref ? ' <small class="muted">(' + esc(p.ref) + ')</small>' : ''}</span><b>${fmt(p.amount)}</b></div>`).join('') : '<p class="muted">لا توجد دفعات — الفاتورة آجلة بالكامل</p>'}
    ${saleDue(s) > 0.01 ? `<p style="color:var(--red);font-weight:800">المتبقي آجلاً: ${fmt(saleDue(s))}</p>` : '<p style="color:var(--green2);font-weight:800">✔ الفاتورة مسددة بالكامل</p>'}
    ${s.notes ? '<p class="muted">ملاحظات: ' + esc(s.notes) + '</p>' : ''}
    <div class="row gap" style="margin-top:16px;flex-wrap:wrap">
      <button class="btn dark" onclick="printById('${s.id}','80')">🖨 طباعة حراري 80مم</button>
      <button class="btn ghost" onclick="printById('${s.id}','a4')">🖨 طباعة A4</button>
      ${saleDue(s) > 0.01 && s.customerId ? `<button class="btn success" onclick="closeModal();collectFrom('${s.customerId}','${esc((s.number || '').replace(/'/g, ''))}')">💵 تحصيل الآجل الآن</button>` : ''}
      <button class="btn danger" onclick="closeModal();deleteSale('${s.id}')">🗑 حذف الفاتورة</button>
    </div>`;
  $('modal').classList.remove('hidden');
}
function closeModal() { $('modal').classList.add('hidden'); }
function deleteSale(id) {
  const s = db.sales.find(x => x.id === id); if (!s) return;
  if (!confirm('حذف الفاتورة ' + s.number + '؟ سيتم إرجاع الأصناف للمخزون وإلغاء حركات الخزينة المرتبطة بها.')) return;
  s.items.forEach(it => {
    const p = db.products.find(x => x.id === it.productId);
    if (p) {
      p.qty = r2(p.qty + it.qty);
      (it.serials || []).forEach(sn => { const s = (p.serials || []).find(x => x.serial === sn); if (s && s.status === 'sold') { s.status = 'available'; delete s.saleNumber; delete s.soldDate; } });
    }
  });
  db.treasury = db.treasury.filter(t => t.refId !== s.id);
  db.sales = db.sales.filter(x => x.id !== s.id);
  save(); refreshAll(); toast('تم حذف الفاتورة ' + s.number);
}
function printById(id, size) { const s = db.sales.find(x => x.id === id); if (s) printInvoice(s, size || '80'); }

/* ---------- Print invoice (thermal 80mm / A4) ---------- */
function printInvoice(s, size) {
  const st = db.settings; const vatRate = +st.vat || 0;
  const vatPart = r2(s.total - s.total / (1 + vatRate / 100));
  const sub = r2(s.items.reduce((a, i) => a + i.qty * i.price, 0));
  const w = size === 'a4' ? '210mm' : '80mm';
  const qrText = [st.name, st.taxNumber || '', s.number, s.date, String(s.total), 'VAT:' + vatPart].join('|');
  const payRows = (s.payments && s.payments.length)
    ? `<div class="sec">طريقة الدفع:</div>` + s.payments.map(p => `<div class="r"><span>${esc(methodLabel(p.method))}${p.ref ? ' (' + esc(p.ref) + ')' : ''}</span><span>${fmtN(p.amount)} ر.س</span></div>`).join('')
    : `<div class="r"><span>${s.type === 'credit' ? 'آجل — يستحق ' + esc(s.dueDate || '') : '—'}</span></div>`;
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>${esc(s.number)}</title>
  <style>body{font-family:Tahoma,Arial;margin:0}.sheet{width:${w};margin:0 auto;padding:10px;color:#000}
  h2{text-align:center;margin:2px 0;font-size:20px}.c{text-align:center}.muted{color:#444;font-size:12px}
  .r{display:flex;justify-content:space-between;font-size:13px;padding:3px 0}.b{font-weight:bold}
  .tot{border-top:1px dashed #000;margin-top:6px;padding-top:6px;font-size:16px}
  table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}th,td{border-bottom:1px solid #ccc;padding:4px;text-align:right}
  .sec{font-weight:bold;margin-top:10px;border-top:1px solid #000;padding-top:6px}
  #qr{width:110px;height:110px;margin:10px auto}</style></head><body><div class="sheet">
  <img src="assets/logo-mark.png" alt="" onerror="this.remove()" style="width:62px;height:62px;display:block;margin:2px auto">
  <h2>${esc(st.name || 'متجر صاد')}</h2>
  <div class="c muted">${esc(st.address || '')} ${st.phone ? '• ' + esc(st.phone) : ''}<br>${st.taxNumber ? 'سجل ضريبي: ' + esc(st.taxNumber) : ''}</div>
  <div class="r b" style="margin-top:8px"><span>فاتورة مبيعات ${esc(s.number)}</span><span>${esc(s.date)}</span></div>
  <div class="r"><span>العميل: ${esc(s.customerName)}</span><span>${s.type === 'credit' ? 'آجل' : 'كاش'}</span></div>
  <table><thead><tr><th>الصنف</th><th>كمية</th><th>سعر</th><th>إجمالي</th></tr></thead><tbody>
  ${s.items.map(i => `<tr><td>${esc(i.name)}${(i.serials && i.serials.length) ? '<br><small>IMEI: ' + i.serials.map(esc).join('، ') + '</small>' : ''}</td><td>${fmtN(i.qty)}</td><td>${fmtN(i.price)}</td><td>${fmtN(i.qty * i.price)}</td></tr>`).join('')}
  </tbody></table>
  <div class="tot">
    <div class="r"><span>المجموع قبل الخصم</span><span>${fmtN(sub)} ر.س</span></div>
    ${(+s.discount > 0) ? `<div class="r"><span>الخصم</span><span>- ${fmtN(s.discount)} ر.س</span></div>` : ''}
    <div class="r"><span>الإجمالي شامل الضريبة</span><b>${fmtN(s.total)} ر.س</b></div>
    <div class="r muted"><span>منه ضريبة القيمة المضافة (${vatRate}%)</span><span>${fmtN(vatPart)} ر.س</span></div>
  </div>
  ${payRows}
  ${saleDue(s) > 0.01 ? `<div class="r b"><span>المتبقي آجلاً</span><span>${fmtN(saleDue(s))} ر.س</span></div>` : '<div class="r b"><span>الحالة: مدفوعة بالكامل</span></div>'}
  ${s.notes ? `<div class="r"><span>ملاحظات: ${esc(s.notes)}</span></div>` : ''}
  <div id="qr"></div><div class="c muted">${esc(qrText)}</div>
  <div class="c" style="margin-top:8px">شكراً لتسوقكم معنا — ${esc(st.name || 'متجر صاد')}</div>
  </div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"><\/script>
  <script>try{new QRCode(document.getElementById('qr'),{text:${JSON.stringify(qrText)},width:110,height:110});}catch(e){}
  window.onload=function(){setTimeout(function(){window.print();},400);};</script>
  </body></html>`;
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return toast('المتصفح منع نافذة الطباعة — اسمح بالنوافذ المنبثقة', true);
  win.document.write(html); win.document.close();
}

/* ---------- Products ---------- */
function renderProducts() {
  const q = ($('prodSearch').value || '').trim().toLowerCase();
  const f = ($('prodFilter') && $('prodFilter').value) || '';
  const list = db.products.filter(p => {
    if (f === 'low' && p.qty > (+p.alertQty || 0)) return false;
    if (f === 'out' && p.qty > 0) return false;
    if (f === 'phones' && !p.tracked) return false;
    if (f === 'accessories' && p.tracked) return false;
    return !q || p.name.toLowerCase().includes(q) || (p.barcode || '').includes(q) || (p.category || '').toLowerCase().includes(q) || (p.brand || '').toLowerCase().includes(q) || (p.serials || []).some(s => s.serial.includes(q));
  });
  $('prodCount').textContent = list.length + ' منتج — قيمة المخزون بالتكلفة: ' + fmt(list.reduce((a, p) => a + p.qty * (+p.cost || 0), 0));
  $('productsTable').innerHTML = list.length ? `<thead><tr><th>المنتج</th><th>الماركة / السيريالات</th><th>الباركود</th><th>التصنيف</th><th>شراء</th><th>بيع (شامل الضريبة)</th><th>المخزون</th><th>حالة المخزون</th><th>إجراءات</th></tr></thead><tbody>` +
    list.map(p => { const low = p.qty <= (+p.alertQty || 0); return `<tr>
      <td><b>${esc(p.name)}</b></td><td>${esc(p.brand || '—')}${p.tracked ? '<br><span class="serial-tag">📱 ' + availSerials(p).length + ' جهاز متوفر بالسيريال</span>' : ''}</td><td>${esc(p.barcode || '—')}</td><td>${esc(p.category || '—')}</td>
      <td>${fmt(p.cost)}</td><td><b>${fmt(p.price)}</b></td><td>${fmtN(p.qty)} ${esc(p.unit || '')}</td>
      <td>${p.qty <= 0 ? '<span class="badge red">نفد ⚠️</span>' : low ? '<span class="badge gold">منخفض</span>' : '<span class="badge">متوفر ✓</span>'}</td>
      <td><button class="btn small ghost" onclick="editProduct('${p.id}')">تعديل</button> <button class="btn small danger" onclick="deleteProduct('${p.id}')">حذف</button></td></tr>`; }).join('') + '</tbody>'
    : '<tbody><tr><td style="text-align:center;padding:22px" class="muted">لا توجد منتجات — أضف أول منتج من الأعلى</td></tr></tbody>';
  // تصنيفات نقطة البيع
  const cats = [...new Set(db.products.map(p => p.category).filter(Boolean))];
  const cur = $('posCategory').value;
  $('posCategory').innerHTML = '<option value="">كل التصنيفات</option>' + cats.map(c => `<option ${c === cur ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const pp = $('purProduct'); const curP = pp.value;
  pp.innerHTML = db.products.map(p => `<option value="${p.id}">${esc(p.name)} (مخزون: ${fmtN(p.qty)})</option>`).join('');
  if (curP) pp.value = curP;
  updateLowStock();
}
function saveProduct(e) {
  e.preventDefault();
  const data = { name: $('pName').value.trim(), barcode: $('pBarcode').value.trim(), category: $('pCategory').value.trim(), cost: parseFloat($('pCost').value) || 0, price: parseFloat($('pPrice').value) || 0, qty: parseFloat($('pQty').value) || 0, alertQty: parseFloat($('pAlert').value) || 0, unit: $('pUnit').value.trim() || 'حبة', brand: $('pBrand').value.trim(), tracked: $('pTracked').checked };
  if (editingProductId) { Object.assign(db.products.find(p => p.id === editingProductId), data); toast('تم تعديل المنتج'); }
  else { db.products.push({ id: uid(), ...data }); toast('✔ تمت إضافة المنتج: ' + data.name); }
  const savedP = editingProductId ? db.products.find(p => p.id === editingProductId) : db.products[db.products.length - 1];
  if (savedP && savedP.tracked && (savedP.serials || []).length) savedP.qty = availSerials(savedP).length;
  save(); cancelProductEdit(); renderProducts(); renderPosProducts();
}
function editProduct(id) {
  const p = db.products.find(x => x.id === id); if (!p) return;
  editingProductId = id;
  $('pId').value = id; $('pName').value = p.name; $('pBarcode').value = p.barcode || ''; $('pCategory').value = p.category || '';
  $('pCost').value = p.cost; $('pPrice').value = p.price; $('pQty').value = p.qty; $('pAlert').value = p.alertQty; $('pUnit').value = p.unit || 'حبة';
  $('pBrand').value = p.brand || ''; $('pTracked').checked = !!p.tracked;
  $('productFormTitle').textContent = '✏️ تعديل: ' + p.name; window.scrollTo(0, 0);
}
function cancelProductEdit() { editingProductId = null; $('productForm').reset(); $('pQty').value = 0; $('pCost').value = 0; $('pAlert').value = 5; $('pUnit').value = 'حبة'; $('productFormTitle').textContent = '➕ إضافة منتج / صنف'; }
function deleteProduct(id) {
  const p = db.products.find(x => x.id === id);
  if (!confirm('حذف المنتج «' + (p ? p.name : '') + '» نهائياً من المخزون؟')) return;
  db.products = db.products.filter(x => x.id !== id);
  cart = cart.filter(c => c.productId !== id);
  save(); renderProducts(); renderPosProducts(); renderCart(); toast('تم حذف المنتج');
}

/* ---------- Customers ---------- */
function renderCustomers() {
  const q = ($('custSearch').value || '').trim().toLowerCase();
  const list = db.customers.filter(c => !q || c.name.toLowerCase().includes(q) || (c.phone || '').includes(q));
  $('customersTable').innerHTML = list.length ? `<thead><tr><th>العميل</th><th>الجوال</th><th>الرصيد الآجل</th><th>إجراءات</th></tr></thead><tbody>` +
    list.map(c => `<tr><td><b>${esc(c.name)}</b>${c.address ? '<br><small class="muted">' + esc(c.address) + '</small>' : ''}</td><td>${esc(c.phone || '—')}</td><td>${balanceBadge(c.id)}</td>
      <td><button class="btn small ghost" onclick="viewCustomer('${c.id}')">كشف حساب</button>
          <button class="btn small" onclick="collectFrom('${c.id}')">💵 تحصيل</button>
          <button class="btn small ghost" onclick="editCustomer('${c.id}')">تعديل</button>
          <button class="btn small danger" onclick="deleteCustomer('${c.id}')">حذف</button></td></tr>`).join('') + '</tbody>'
    : '<tbody><tr><td style="text-align:center;padding:22px" class="muted">لا يوجد عملاء بعد — أضف أول عميل من النموذج</td></tr></tbody>';
}
function saveCustomer(e) {
  e.preventDefault();
  const data = { name: $('cName').value.trim(), phone: $('cPhone').value.trim(), address: $('cAddress').value.trim(), opening: parseFloat($('cOpening').value) || 0 };
  if (editingCustomerId) { Object.assign(db.customers.find(c => c.id === editingCustomerId), data); toast('تم تعديل العميل'); }
  else { db.customers.push({ id: uid(), ...data }); toast('✔ تمت إضافة العميل: ' + data.name); }
  save(); cancelCustomerEdit(); renderCustomers(); fillCustomerSelects(); renderReceipts();
}
function editCustomer(id) {
  const c = db.customers.find(x => x.id === id); if (!c) return;
  editingCustomerId = id;
  $('cId').value = id; $('cName').value = c.name; $('cPhone').value = c.phone || ''; $('cAddress').value = c.address || ''; $('cOpening').value = c.opening || 0;
  $('custFormTitle').textContent = '✏️ تعديل: ' + c.name; window.scrollTo(0, 0);
}
function cancelCustomerEdit() { editingCustomerId = null; $('customerForm').reset(); $('cOpening').value = 0; $('custFormTitle').textContent = '➕ إضافة عميل'; }
function deleteCustomer(id) {
  const c = db.customers.find(x => x.id === id);
  if (customerBalance(id) > 0.01 && !confirm('هذا العميل عليه آجل ' + fmt(customerBalance(id)) + '. حذف العميل لن يلغي فواتيره. متابعة؟')) return;
  if (!confirm('حذف العميل «' + (c ? c.name : '') + '»؟')) return;
  db.customers = db.customers.filter(x => x.id !== id);
  save(); renderCustomers(); fillCustomerSelects(); toast('تم حذف العميل');
}
function viewCustomer(id) {
  const c = db.customers.find(x => x.id === id); if (!c) return;
  const credits = db.sales.filter(s => s.type === 'credit' && s.customerId === id);
  const receipts = db.receipts.filter(r => r.customerId === id);
  $('modalContent').innerHTML = `
    <h2 style="margin-top:0">👤 كشف حساب — ${esc(c.name)}</h2>
    <p>الجوال: ${esc(c.phone || '—')}<br>الرصيد الحالي: ${balanceBadge(id)} ${(+c.opening > 0) ? '<br><small class="muted">يشمل رصيد افتتاحي: ' + fmt(c.opening) + '</small>' : ''}</p>
    <h4>الفواتير الآجلة</h4>
    <table><thead><tr><th>الفاتورة</th><th>التاريخ</th><th>الاستحقاق</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr></thead><tbody>
    ${credits.length ? credits.map(s => `<tr><td><b>${esc(s.number)}</b></td><td>${s.date}</td><td>${esc(s.dueDate || '—')}</td><td>${fmt(s.total)}</td><td>${fmt(salePaid(s))}</td><td><b style="color:${saleDue(s) > 0.01 ? 'var(--red)' : 'var(--green2)'}">${fmt(saleDue(s))}</b></td></tr>`).join('') : '<tr><td colspan="6" class="muted">لا توجد فواتير آجلة</td></tr>'}
    </tbody></table>
    <h4>سندات القبض (التحصيلات)</h4>
    <table><thead><tr><th>التاريخ</th><th>المبلغ</th><th>الطريقة</th><th>ملاحظات</th></tr></thead><tbody>
    ${receipts.length ? receipts.map(r => `<tr><td>${r.date}</td><td>${fmt(r.amount)}</td><td>${esc(methodLabel(r.method))}</td><td>${esc(r.notes || '—')}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">لا توجد تحصيلات مسجلة</td></tr>'}
    </tbody></table>
    <div class="row gap" style="margin-top:16px"><button class="btn success" onclick="closeModal();collectFrom('${c.id}')">💵 تحصيل آجل منه الآن</button><button class="btn ghost" onclick="closeModal()">إغلاق</button></div>`;
  $('modal').classList.remove('hidden');
}
function collectFrom(cid, invoiceNo) {
  go('customers');
  $('rCustomer').value = cid;
  const bal = customerBalance(cid);
  if (bal > 0) $('rAmount').value = bal;
  if (invoiceNo) $('rNotes').value = 'سداد فاتورة ' + invoiceNo;
  $('rAmount').focus();
}
function saveReceipt(e) {
  e.preventDefault();
  const cid = $('rCustomer').value;
  const amount = r2(parseFloat($('rAmount').value) || 0);
  if (!cid) return toast('اختر العميل أولاً', true);
  if (amount <= 0) return toast('المبلغ غير صحيح', true);
  const r = { id: uid(), date: $('rDate').value || todayStr(), customerId: cid, customerName: (db.customers.find(c => c.id === cid) || {}).name || '', amount, method: $('rMethod').value, notes: $('rNotes').value.trim() };
  db.receipts.push(r);
  db.treasury.push({ id: uid(), date: r.date, dir: 'in', method: r.method, amount, desc: 'سند قبض — تحصيل آجل من ' + r.customerName, refId: r.id, refType: 'receipt' });
  save();
  $('receiptForm').reset(); $('rDate').value = todayStr();
  renderCustomers(); renderReceipts(); fillCustomerSelects();
  toast('✔ تم تحصيل ' + fmt(amount) + ' — أُضيف للخزينة');
}
function renderReceipts() {
  const list = [...db.receipts].reverse().slice(0, 15);
  $('receiptsList').innerHTML = list.length ? `<table><thead><tr><th>التاريخ</th><th>العميل</th><th>الطريقة</th><th>المبلغ</th><th></th></tr></thead><tbody>` +
    list.map(r => `<tr><td>${r.date}</td><td>${esc(r.customerName)}</td><td>${esc(methodLabel(r.method))}</td><td><b>${fmt(r.amount)}</b></td><td><button class="btn small danger" onclick="deleteReceipt('${r.id}')">حذف</button></td></tr>`).join('') + '</tbody></table>'
    : '<p class="muted">لا توجد سندات قبض بعد</p>';
}
function deleteReceipt(id) {
  if (!confirm('حذف سند القبض وعكس حركته من الخزينة؟')) return;
  db.receipts = db.receipts.filter(r => r.id !== id);
  db.treasury = db.treasury.filter(t => t.refId !== id);
  save(); renderReceipts(); renderCustomers(); fillCustomerSelects(); toast('تم حذف سند القبض');
}

/* ---------- Purchases ---------- */
function onPurProductChange() {
  const p = db.products.find(x => x.id === $('purProduct').value);
  $('purCost').value = p ? p.cost : '';
  $('purSerialsWrap').classList.toggle('hidden', !(p && p.tracked));
  if (p && p.tracked) $('purSerials').focus();
}
function reorder(pid) {
  go('purchases');
  $('purProduct').value = pid;
  onPurProductChange();
  $('purQty').focus();
  window.scrollTo(0, 0);
}
function savePurchase(e) {
  e.preventDefault();
  const pid = $('purProduct').value;
  const p = db.products.find(x => x.id === pid);
  if (!p) return toast('اختر منتجاً', true);
  let qty = parseFloat($('purQty').value) || 0;
  const cost = parseFloat($('purCost').value) || 0;
  let serialList = [];
  if (p.tracked) {
    serialList = $('purSerials').value.split(/\n|,/).map(s => s.trim()).filter(Boolean);
    if (!serialList.length) return toast('📱 هذا منتج بسيريال — أدخل سيريالات الأجهزة (IMEI)، سيريال في كل سطر', true);
    qty = serialList.length;
  } else if (qty <= 0 || cost < 0) return toast('أدخل كمية وسعر شراء صحيحين', true);
  const total = r2(qty * cost);
  const pur = { id: uid(), number: 'PUR-' + String(db.counters.purchase++).padStart(4, '0'), date: todayStr(), supplier: $('purSupplier').value.trim() || 'مورد عام', productId: pid, productName: p.name, qty, cost, total, method: $('purMethod').value, notes: $('purNotes').value.trim(), serials: serialList };
  db.purchases.push(pur);
  if (p.tracked) {
    p.serials = p.serials || [];
    serialList.forEach(sn => { if (!p.serials.some(s => s.serial === sn)) p.serials.push({ serial: sn, status: 'available', cost }); });
    p.qty = availSerials(p).length;
  } else p.qty = r2(p.qty + qty);
  if (+cost > 0) p.cost = cost;
  if (pur.method !== 'credit') db.treasury.push({ id: uid(), date: pur.date, dir: 'out', method: pur.method, amount: total, desc: 'مشتريات — فاتورة ' + pur.number + ' (' + pur.productName + ')', refId: pur.id, refType: 'purchase' });
  save();
  $('purchaseForm').reset(); renderProducts(); renderPosProducts(); renderPurchases(); fillCustomerSelects();
  toast('✔ تمت إضافة ' + fmtN(qty) + ' من «' + p.name + '» للمخزون' + (pur.method === 'credit' ? ' (آجل على المورد)' : ' — خُصم من الخزينة ' + fmt(total)));
}
function renderPurchases() {
  const list = [...db.purchases].reverse();
  $('purchasesTable').innerHTML = list.length ? `<thead><tr><th>رقم</th><th>التاريخ</th><th>المورد</th><th>المنتج</th><th>الكمية</th><th>سعر الشراء</th><th>الإجمالي</th><th>الدفع</th><th></th></tr></thead><tbody>` +
    list.map(p => `<tr><td><b>${esc(p.number)}</b></td><td>${p.date}</td><td>${esc(p.supplier)}</td><td>${esc(p.productName)}${(p.serials && p.serials.length) ? '<br><span class="serial-tag">📱 ' + p.serials.length + ' سيريال: ' + esc(p.serials.slice(0, 2).join('، ')) + (p.serials.length > 2 ? '...' : '') + '</span>' : ''}</td><td>${fmtN(p.qty)}</td><td>${fmt(p.cost)}</td><td><b>${fmt(p.total)}</b></td><td>${p.method === 'credit' ? '<span class="badge gold">آجل للمورد</span>' : esc(methodLabel(p.method))}</td><td><button class="btn small danger" onclick="deletePurchase('${p.id}')">حذف</button></td></tr>`).join('') + '</tbody></table>'
    : '<tbody><tr><td style="text-align:center;padding:22px" class="muted">لا توجد مشتريات مسجلة بعد</td></tr></tbody>';
}
function deletePurchase(id) {
  const p = db.purchases.find(x => x.id === id); if (!p) return;
  if (!confirm('حذف المشترية ' + p.number + '؟ ستُخصم الكمية من المخزون وتُلغى حركة الخزينة.')) return;
  const prod = db.products.find(x => x.id === p.productId);
  if (prod) {
    if (prod.tracked && p.serials) { prod.serials = (prod.serials || []).filter(s => !p.serials.includes(s.serial)); prod.qty = availSerials(prod).length; }
    else prod.qty = r2(prod.qty - p.qty);
  }
  db.purchases = db.purchases.filter(x => x.id !== id);
  db.treasury = db.treasury.filter(t => t.refId !== id);
  save(); renderPurchases(); renderProducts(); renderPosProducts(); toast('تم حذف المشترية');
}

/* ---------- Expenses ---------- */
function saveExpense(e) {
  e.preventDefault();
  const ex = { id: uid(), date: $('eDate').value || todayStr(), category: $('eCategory').value, desc: $('eDesc').value.trim(), amount: r2(parseFloat($('eAmount').value) || 0), method: $('eMethod').value };
  if (ex.amount <= 0) return toast('أدخل مبلغ المصروف', true);
  db.expenses.push(ex);
  db.treasury.push({ id: uid(), date: ex.date, dir: 'out', method: ex.method, amount: ex.amount, desc: 'مصروف: ' + ex.category + ' — ' + ex.desc, refId: ex.id, refType: 'expense' });
  save(); $('expenseForm').reset(); $('eDate').value = todayStr();
  renderExpenses(); toast('✔ تم تسجيل المصروف ' + fmt(ex.amount));
}
function renderExpenses() {
  const list = [...db.expenses].reverse();
  $('expensesTable').innerHTML = list.length ? `<thead><tr><th>التاريخ</th><th>التصنيف</th><th>البيان</th><th>طريقة الدفع</th><th>المبلغ</th><th></th></tr></thead><tbody>` +
    list.map(x => `<tr><td>${x.date}</td><td><span class="badge">${esc(x.category)}</span></td><td>${esc(x.desc)}</td><td>${esc(methodLabel(x.method))}</td><td><b style="color:var(--red)">- ${fmt(x.amount)}</b></td><td><button class="btn small danger" onclick="deleteExpense('${x.id}')">حذف</button></td></tr>`).join('') +
    `</tbody></table><p><b>إجمالي المصروفات: ${fmt(list.reduce((a, x) => a + +x.amount, 0))}</b></p>`
    : '<tbody><tr><td style="text-align:center;padding:22px" class="muted">لا توجد مصروفات مسجلة — تُسجَّل الحركات تلقائياً بالخزينة</td></tr></tbody>';
}
function deleteExpense(id) {
  if (!confirm('حذف هذا المصروف وعكس حركته من الخزينة؟')) return;
  db.expenses = db.expenses.filter(x => x.id !== id);
  db.treasury = db.treasury.filter(t => t.refId !== id);
  save(); renderExpenses(); toast('تم حذف المصروف');
}

/* ---------- Treasury ---------- */
function renderTreasury() {
  const from = $('treasuryFrom').value, to = $('treasuryTo').value;
  const net = {}; METHODS.forEach(m => net[m.id] = 0);
  db.treasury.forEach(t => { net[t.method] = (net[t.method] || 0) + (t.dir === 'in' ? +t.amount : -(+t.amount || 0)); });
  $('treasuryCards').innerHTML = METHODS.map(m => {
    const sponsor = (m.id === 'tabby' || m.id === 'tamara');
    return `<div class="card ${m.id === 'cash' ? 'green' : sponsor ? 'blue' : 'gold'}"><div class="k">${m.icon} ${esc(m.label)}${sponsor ? ' — بانتظار تسوية الشركة' : ''}</div><div class="v">${fmt(net[m.id] || 0)}</div><div class="s">صافي الوارد - المنصرف بهذه الطريقة</div></div>`;
  }).join('') + `<div class="card dark" style="background:linear-gradient(135deg,var(--wood),#4A3220);color:#fff"><div class="k" style="color:#FFB27A">إجمالي الصافي بكل الطرق</div><div class="v" style="color:#fff">${fmt(Object.values(net).reduce((a, b) => a + b, 0))}</div><div class="s" style="color:#EAD9C6">كاش + شبكة + بنك + تابي + تمارا</div></div>`;

  const list = [...db.treasury].reverse().filter(t => (!from || t.date >= from) && (!to || t.date <= to));
  let run = 0;
  $('treasuryTable').innerHTML = list.length ? `<thead><tr><th>التاريخ</th><th>البيان</th><th>الطريقة</th><th>وارد</th><th>منصرف</th></tr></thead><tbody>` +
    list.map(t => `<tr><td>${t.date}</td><td>${esc(t.desc)}</td><td>${esc(methodLabel(t.method))}</td>
      <td>${t.dir === 'in' ? '<b style="color:var(--green2)">' + fmt(t.amount) + '</b>' : '—'}</td>
      <td>${t.dir === 'out' ? '<b style="color:var(--red)">- ' + fmt(t.amount) + '</b>' : '—'}</td></tr>`).join('') + '</tbody></table>'
    : '<tbody><tr><td style="text-align:center;padding:22px" class="muted">لا توجد حركات — ستظهر هنا تلقائياً مع كل فاتورة أو مصروف</td></tr></tbody>';
}

/* ---------- Reports ---------- */
function setReportRange(kind) {
  const t = todayStr();
  if (kind === 'today') { $('repFrom').value = t; $('repTo').value = t; }
  else if (kind === 'month') { $('repFrom').value = t.slice(0, 8) + '01'; $('repTo').value = t; }
  else { $('repFrom').value = ''; $('repTo').value = ''; }
  renderReports();
}
function renderReports() {
  const from = $('repFrom').value || '0000-01-01', to = $('repTo').value || '9999-12-31';
  const sales = db.sales.filter(s => s.date >= from && s.date <= to);
  const totalSales = r2(sales.reduce((a, s) => a + s.total, 0));
  const cashSales = r2(sales.filter(s => s.type === 'cash').reduce((a, s) => a + s.total, 0));
  const creditSales = r2(sales.filter(s => s.type === 'credit').reduce((a, s) => a + s.total, 0));
  const profit = r2(sales.reduce((a, s) => a + saleProfit(s), 0) - expensesTotal(from === '0000-01-01' ? '' : from, to === '9999-12-31' ? '' : to));
  $('reportCards').innerHTML = `
    <div class="card gold"><div class="k">إجمالي المبيعات</div><div class="v">${fmt(totalSales)}</div><div class="s">${sales.length} فاتورة</div></div>
    <div class="card green"><div class="k">مبيعات كاش</div><div class="v">${fmt(cashSales)}</div><div class="s">مدفوعة فوراً</div></div>
    <div class="card blue"><div class="k">مبيعات آجلة</div><div class="v">${fmt(creditSales)}</div><div class="s">منها المستحق: ${fmt(r2(sales.filter(s => s.type === 'credit').reduce((a, s) => a + saleDue(s), 0)))}</div></div>
    <div class="card green"><div class="k">صافي الربح التقديري</div><div class="v">${fmt(profit)}</div><div class="s">بعد مصروفات الفترة</div></div>
    <div class="card red"><div class="k">مصروفات الفترة</div><div class="v">${fmt(expensesTotal(from === '0000-01-01' ? '' : from, to === '9999-12-31' ? '' : to))}</div><div class="s">إجمالي</div></div>`;

  const byM = {};
  sales.forEach(s => (s.payments || []).forEach(p => { byM[p.method] = (byM[p.method] || 0) + p.amount; }));
  const max = Math.max(1, ...Object.values(byM));
  $('reportByMethod').innerHTML = sales.length ? METHODS.map(m => `
    <div class="bar-row"><span class="lbl2">${m.icon} ${esc(m.label)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round((byM[m.id] || 0) / max * 100)}%"></div></div><b>${fmt(byM[m.id] || 0)}</b></div>`).join('')
    : '<p class="muted">لا توجد مبيعات في هذه الفترة</p>';

  const top = {};
  sales.forEach(s => (s.items || []).forEach(i => { top[i.name] = top[i.name] || { qty: 0, rev: 0 }; top[i.name].qty += i.qty; top[i.name].rev += i.qty * i.price; }));
  const topList = Object.entries(top).sort((a, b) => b[1].rev - a[1].rev).slice(0, 10);
  $('reportTopProducts').innerHTML = topList.length ? `<table><thead><tr><th>المنتج</th><th>الكمية المباعة</th><th>الإيراد</th></tr></thead><tbody>` +
    topList.map(([n, v]) => `<tr><td><b>${esc(n)}</b></td><td>${fmtN(v.qty)}</td><td>${fmt(v.rev)}</td></tr>`).join('') + '</tbody></table>'
    : '<p class="muted">لا توجد بيانات منتجات في هذه الفترة</p>';

  const rec = db.sales.filter(s => s.type === 'credit' && saleDue(s) > 0.01).sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  $('reportReceivables').innerHTML = rec.length ? `<thead><tr><th>الفاتورة</th><th>العميل</th><th>تاريخ الاستحقاق</th><th>الإجمالي</th><th>المدفوع مقدماً</th><th>المستحق</th><th></th></tr></thead><tbody>` +
    rec.map(s => `<tr><td><b>${esc(s.number)}</b></td><td>${esc(s.customerName)}</td><td>${esc(s.dueDate || '—')}${s.dueDate && s.dueDate < todayStr() ? ' <span class="badge red">متأخرة</span>' : ''}</td><td>${fmt(s.total)}</td><td>${fmt(salePaid(s))}</td><td><b style="color:var(--red)">${fmt(saleDue(s))}</b></td><td><button class="btn small ghost" onclick="viewInvoice('${s.id}')">عرض</button></td></tr>`).join('') + '</tbody></table>'
    : '<tbody><tr><td style="text-align:center;padding:20px" class="muted">✅ لا يوجد آجل مستحق حالياً</td></tr></tbody>';
}

/* ---------- Settings & backup ---------- */
function fillSettings() {
  const s = db.settings;
  $('sName').value = s.name || ''; $('sTaxNumber').value = s.taxNumber || ''; $('sPhone').value = s.phone || '';
  $('sAddress').value = s.address || ''; $('sVat').value = s.vat ?? 15; $('sPrefix').value = s.prefix || 'INV';
}
function saveSettings(e) {
  e.preventDefault();
  db.settings = { name: $('sName').value.trim() || 'متجر صاد', taxNumber: $('sTaxNumber').value.trim(), phone: $('sPhone').value.trim(), address: $('sAddress').value.trim(), vat: parseFloat($('sVat').value) || 0, prefix: $('sPrefix').value.trim() || 'INV' };
  save(); updateLowStock(); renderCart(); toast('✔ تم حفظ إعدادات «' + db.settings.name + '»');
}
function exportBackup() {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'matjar-sad-backup-' + todayStr() + '.json';
  a.click(); URL.revokeObjectURL(a.href);
  toast('تم تصدير النسخة الاحتياطية بنجاح');
}
function importBackup(ev) {
  const f = ev.target.files[0]; if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const d = JSON.parse(reader.result);
      if (!d.settings || !Array.isArray(d.products) || !Array.isArray(d.sales)) throw new Error('bad');
      if (!confirm('استيراد هذه النسخة سيستبدل كل البيانات الحالية. متابعة؟')) return;
      db = d; save(); refreshAll(); toast('✔ تم استيراد النسخة الاحتياطية بنجاح');
    } catch (err) { toast('ملف نسخة احتياطية غير صالح', true); }
  };
  reader.readAsText(f); ev.target.value = '';
}
function seedDemo(manual) {
  if (manual && !confirm('تحميل البيانات التجريبية سيستبدل البيانات الحالية. متابعة؟')) return;
  db = demoDb(); save(); refreshAll();
  if (manual) toast('تم تحميل البيانات التجريبية — جرّب فاتورة كاش بتابي وتمارا وفواتير الآجل');
}
function resetAll() {
  if (!confirm('تصفير كل البيانات (منتجات وفواتير وعملاء)؟ لا يمكن التراجع — صدّر نسخة احتياطية أولاً إن أردت.')) return;
  db = emptyDb(); save(); refreshAll(); toast('تم التصفير — ابدأ بإضافة منتجاتك');
}
function refreshAll() {
  cart = []; payments = [];
  fillCustomerSelects(); renderPosProducts(); renderCart();
  renderDashboard(); renderInvoices(); renderProducts(); renderCustomers(); renderReceipts();
  renderPurchases(); renderExpenses(); renderTreasury(); renderReports(); fillSettings(); updateLowStock();
  $('invoiceDiscount').value = 0; $('creditPaid').value = 0;
  setSaleType('cash'); $('dueDate').value = plusDays(30);
}

/* ---------- Init ---------- */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('#mainNav button').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
  $('modal').addEventListener('click', e => { if (e.target === $('modal')) closeModal(); });
  $('todayLine').textContent = new Date().toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) + ' — ' + (db.settings.name || 'متجر صاد');
  setTimeout(() => { const s = $('splash'); if (s) { s.classList.add('hide'); setTimeout(() => s.remove(), 700); } }, 1000);
  animateCardValues();
  $('rDate').value = todayStr(); $('eDate').value = todayStr();
  $('dueDate').value = plusDays(30);
  $('invDate').value = '';
  initMethods();
  fillCustomerSelects();
  renderPosProducts();
  renderCart();
  renderDashboard();
  updateLowStock();
  // اختصار Enter في خانة مبلغ الدفعة
  $('payAmount').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addPayment(); } });
  setSaleType('cash');
});
