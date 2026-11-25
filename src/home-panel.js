import { supabase } from './lib/supabase.js';
import { PERIODS, percentChange, buildAlerts, sourceShares, parseFollowerCounts, followersChanged } from './lib/home-logic.js';

const $ = (selector) => document.querySelector(selector);

const TEXT = {
  ar: {
    sales: 'عدد المبيعات', revenue: 'إجمالي المبيعات', visits: 'زيارات الموقع', visitors: 'زوار فريدون تقريبًا',
    views: 'مشاهدات السيارات', calls: 'ضغطات الاتصال', whatsapp: 'ضغطات واتساب', average: 'متوسط سعر البيع',
    vsPrev: 'مقارنة بالفترة السابقة', newer: 'جديد', noData: 'لا توجد بيانات في هذه الفترة.', egp: 'ج.م',
    ranges: { day: 'آخر 24 ساعة', week: 'آخر 7 أيام', month: 'آخر 30 يومًا', year: 'آخر 12 شهرًا' },
    salesChart: 'المبيعات (عدد السيارات)', visitsChart: 'زيارات الموقع',
    available: 'متاحة', reserved: 'محجوزة', sold: 'مباعة', stock: 'قيمة المتاح للبيع', total: 'إجمالي السيارات',
    alert: {
      without_photos: (n) => `${n} سيارة بدون صور — لن تجذب العملاء`,
      without_price: (n) => `${n} سيارة بدون سعر`,
      unpublished: (n) => `${n} سيارة مخفية عن الموقع`,
    },
    noAlerts: 'كل شيء على ما يرام ✓', source: { direct: 'مباشر', search: 'محركات بحث', social: 'شبكات اجتماعية', referral: 'مواقع أخرى', other: 'أخرى' },
    loadError: 'تعذّر تحميل إحصاءات الرئيسية. طبّق ملف 20261124 ثم حدّث الصفحة.',
    fInvalid: 'أدخل أعدادًا صحيحة (أرقام فقط).', fSaving: 'جارٍ تحديث الموقع…', fSaved: 'تم التحديث ✓ الأعداد الجديدة ظاهرة الآن للعملاء في الموقع.', fError: 'لم يتم التحديث. تحقق من الاتصال والصلاحية.', fLoaded: 'غيّر أي رقم ثم اضغط «تحديث».',
    soldAt: 'بيعت',
  },
  en: {
    sales: 'Cars sold', revenue: 'Sales revenue', visits: 'Site visits', visitors: 'Approx. unique visitors',
    views: 'Vehicle views', calls: 'Call clicks', whatsapp: 'WhatsApp clicks', average: 'Average sale price',
    vsPrev: 'vs previous period', newer: 'new', noData: 'No data in this period.', egp: 'EGP',
    ranges: { day: 'Last 24 hours', week: 'Last 7 days', month: 'Last 30 days', year: 'Last 12 months' },
    salesChart: 'Sales (cars sold)', visitsChart: 'Site visits',
    available: 'Available', reserved: 'Reserved', sold: 'Sold', stock: 'Value of cars for sale', total: 'Total vehicles',
    alert: {
      without_photos: (n) => `${n} vehicle(s) without photos`,
      without_price: (n) => `${n} vehicle(s) without a price`,
      unpublished: (n) => `${n} vehicle(s) hidden from the website`,
    },
    noAlerts: 'Everything looks good ✓', source: { direct: 'Direct', search: 'Search engines', social: 'Social', referral: 'Referral', other: 'Other' },
    loadError: 'Could not load Home statistics. Apply migration 20261124, then refresh.',
    fInvalid: 'Enter valid whole numbers.', fSaving: 'Updating the website…', fSaved: 'Updated ✓ The new counts are now live on the customer website.', fError: 'Not updated. Check connectivity and authorization.', fLoaded: 'Change any number, then press “Update”.',
    soldAt: 'Sold',
  },
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function initHomePanel({ getLanguage }) {
  let period = 'week';
  let data = null;
  let savedFollowers = { facebook: 0, instagram: 0, tiktok: 0 };
  const lang = () => (getLanguage() === 'en' ? 'en' : 'ar');
  const T = () => TEXT[lang()];
  const locale = () => (lang() === 'ar' ? 'ar-EG' : 'en-US');
  const num = (v) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(Number(v) || 0);
  const money = (v) => `${num(v)} ${T().egp}`;

  function kpi(label, value, current, previous, { gold = false } = {}) {
    const card = el('article', `kpi${gold ? ' kpi-gold' : ''}`);
    card.append(el('span', 'kpi-label', label), el('strong', 'kpi-value', value));
    const change = percentChange(current, previous);
    const delta = el('small', 'kpi-delta');
    if (change === null) { delta.textContent = `▲ ${T().newer}`; delta.classList.add('up'); }
    else if (change === 0) { delta.textContent = `— 0% ${T().vsPrev}`; }
    else { delta.textContent = `${change > 0 ? '▲' : '▼'} ${num(Math.abs(change))}% ${T().vsPrev}`; delta.classList.add(change > 0 ? 'up' : 'down'); }
    card.append(delta);
    return card;
  }

  function bars(node, rows, key) {
    node.replaceChildren();
    if (!rows?.length) { node.append(el('p', 'muted', T().noData)); return; }
    const max = Math.max(1, ...rows.map((r) => Number(r[key]) || 0));
    for (const row of rows) {
      const col = el('div', 'bar-col');
      const bar = document.createElement('i');
      bar.style.setProperty('--bar-height', `${Math.max(2, ((Number(row[key]) || 0) / max) * 100)}%`);
      const date = new Date(row.bucket);
      const opts = period === 'day' ? { hour: '2-digit', hourCycle: 'h23' } : period === 'year' ? { month: 'short' } : { day: 'numeric', month: 'numeric' };
      const label = el('b', null, Number.isNaN(date.valueOf()) ? '—' : new Intl.DateTimeFormat(locale(), { ...opts, timeZone: 'Africa/Cairo' }).format(date));
      col.title = `${label.textContent}: ${num(row[key])}`;
      col.append(el('span', 'bar-value', num(row[key])), bar, label);
      node.append(col);
    }
  }

  function list(node, items, build) {
    node.replaceChildren();
    if (!items?.length) { node.append(el('li', 'muted', T().noData)); return; }
    items.forEach((item) => node.append(build(item)));
  }

  function carName(item) {
    const l = lang();
    return `${item[`brand_${l}`] || item.brand_en || item.brand_ar || ''} ${item[`model_${l}`] || item.model_en || item.model_ar || ''}`.trim() || item.slug || '';
  }

  function render() {
    const t = T();
    document.querySelectorAll('[data-period]').forEach((b) => b.classList.toggle('is-active', b.dataset.period === period));
    $('#homeRange').textContent = t.ranges[period];
    const kpis = $('#homeKpis');
    kpis.replaceChildren();
    if (!data) { kpis.append(el('p', 'muted', t.noData)); }
    else {
      const s = data.sales || {}; const ps = data.previous_sales || {};
      const v = data.visitors || {}; const pv = data.previous_visitors || {};
      kpis.append(
        kpi(t.revenue, money(s.revenue), s.revenue, ps.revenue, { gold: true }),
        kpi(t.sales, num(s.count), s.count, ps.count),
        kpi(t.visits, num(v.visits), v.visits, pv.visits),
        kpi(t.visitors, num(v.unique_visitors), v.unique_visitors, pv.unique_visitors),
        kpi(t.views, num(v.vehicle_views), v.vehicle_views, pv.vehicle_views),
        kpi(t.calls, num(v.call_clicks), v.call_clicks, pv.call_clicks),
        kpi(t.whatsapp, num(v.whatsapp_clicks), v.whatsapp_clicks, pv.whatsapp_clicks),
        kpi(t.average, money(s.average), s.average, ps.average),
      );
    }
    $('#salesChartTitle').textContent = t.salesChart;
    $('#visitsChartTitle').textContent = t.visitsChart;
    bars($('#salesChart'), data?.trend, 'sales_count');
    bars($('#visitsChart'), data?.trend, 'visits');

    const inv = data?.inventory || {};
    const invNode = $('#homeInventory');
    invNode.replaceChildren();
    [[t.total, num(inv.vehicles)], [t.available, num(inv.available)], [t.reserved, num(inv.reserved)], [t.sold, num(inv.sold)], [t.stock, money(inv.available_value)]]
      .forEach(([label, value]) => { const li = el('li'); li.append(el('span', null, label), el('b', 'list-value', value)); invNode.append(li); });

    const alerts = $('#homeAlerts');
    alerts.replaceChildren();
    const found = buildAlerts(inv);
    if (!found.length) alerts.append(el('li', 'alert-ok', t.noAlerts));
    found.forEach((a) => alerts.append(el('li', `alert-${a.level}`, t.alert[a.id](num(a.count)))));

    list($('#recentSales'), data?.recent_sales, (item) => {
      const li = el('li'); const d = new Date(item.sold_at);
      const name = el('span', null, `${carName(item)} ${item.year || ''}`.trim());
      const when = Number.isNaN(d.valueOf()) ? '' : new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeZone: 'Africa/Cairo' }).format(d);
      li.append(name, el('b', 'list-value', item.price_egp != null ? `${money(item.price_egp)} · ${when}` : when));
      return li;
    });
    list($('#topVehicles'), data?.top_vehicles, (item) => { const li = el('li'); li.append(el('span', null, carName(item)), el('b', 'list-value', num(item.views))); return li; });
    list($('#sourceBreakdown'), sourceShares(data?.sources), (item) => {
      const li = el('li'); li.append(el('span', null, t.source[item.source] || t.source.other), el('b', 'list-value', `${num(item.visits)} · ${num(item.percent)}%`)); return li;
    });
  }

  async function load(nextPeriod = period) {
    if (!PERIODS.includes(nextPeriod)) return;
    period = nextPeriod;
    const { data: result, error } = await supabase.rpc('get_home_stats', { p_period: period });
    if (error || !result || typeof result !== 'object') { data = null; render(); throw error || new Error('Invalid stats response'); }
    data = result;
    render();
  }

  // ---- Followers: editable, with an "Update" button that appears once something changed. ----
  const fInputs = () => ({ facebook: $('#adminFollowersFacebook'), instagram: $('#adminFollowersInstagram'), tiktok: $('#adminFollowersTiktok') });
  const fCurrent = () => Object.fromEntries(Object.entries(fInputs()).map(([k, input]) => [k, input.value]));
  const fStatus = (message, kind = '') => { const node = $('#followersStatus'); node.textContent = message; node.className = `form-message ${kind}`.trim(); };

  function syncFollowerButton() {
    const parsed = parseFollowerCounts(fCurrent());
    $('#followersUpdate').hidden = !(parsed.ok ? followersChanged(parsed.values, savedFollowers) : true) ;
  }

  async function loadFollowers() {
    const { data: rows, error } = await supabase.from('social_followers').select('platform,followers');
    if (error) throw error;
    const inputs = fInputs();
    for (const row of rows || []) if (inputs[row.platform]) { inputs[row.platform].value = row.followers; savedFollowers[row.platform] = Number(row.followers) || 0; }
    $('#followersUpdate').hidden = true;
    fStatus(T().fLoaded);
  }

  async function saveFollowers(event) {
    event.preventDefault();
    const parsed = parseFollowerCounts(fCurrent());
    if (!parsed.ok) { fStatus(T().fInvalid, 'error'); return; }
    const button = $('#followersUpdate'); button.disabled = true; fStatus(T().fSaving);
    try {
      const results = await Promise.all(Object.entries(parsed.values).map(([platform, followers]) => supabase.from('social_followers').upsert({ platform, followers }, { onConflict: 'platform' })));
      const failed = results.find((r) => r.error); if (failed) throw failed.error;
      savedFollowers = { ...parsed.values };
      button.hidden = true; fStatus(T().fSaved, 'success');
    } catch (error) {
      fStatus(T().fError, 'error');
      if (import.meta.env?.DEV) console.error('Follower update failed:', error?.message || error);
    } finally { button.disabled = false; }
  }

  document.querySelectorAll('[data-period]').forEach((b) => b.addEventListener('click', () => load(b.dataset.period).catch(() => $('#homeError').replaceChildren(document.createTextNode(T().loadError)))));
  $('#homeRefresh').addEventListener('click', () => Promise.allSettled([load(), loadFollowers()]));
  $('#followersForm').addEventListener('submit', saveFollowers);
  $('#followersForm').addEventListener('input', syncFollowerButton);

  return {
    render,
    async loadAll() {
      $('#homeError').textContent = '';
      const [stats, followers] = await Promise.allSettled([load(), loadFollowers()]);
      if (stats.status === 'rejected') $('#homeError').textContent = T().loadError;
      if (followers.status === 'rejected') fStatus(T().fError, 'error');
    },
  };
}
