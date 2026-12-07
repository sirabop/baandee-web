/*
 * core.js: ฟังก์ชันที่ทุกหน้าใช้ร่วมกัน (ตั้งค่า, จัดรูปแบบวันที่/เงิน, เรียก Google Sheets, ประวัติมิเตอร์)
 * ใช้ผ่านตัวแปร BD เช่น BD.api.list('item')
 */
(function () {
  'use strict';

  const CFG = window.BAANDEE_CONFIG || {};
  const KEYS = {
    settings: 'baandeeSettings',
    token: 'baandeeToken',
    meter: 'meterHistory',
  };

  // ---------- localStorage แบบไม่พัง (เช่น โหมดส่วนตัว หรือข้อมูลเสีย) ----------
  function readJSON(key, fallback, validate) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const value = JSON.parse(raw);
      return !validate || validate(value) ? value : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function readStr(key) {
    try { return localStorage.getItem(key) || ''; } catch (e) { return ''; }
  }
  function writeStr(key, value) {
    try {
      if (value) localStorage.setItem(key, value); else localStorage.removeItem(key);
    } catch (e) { /* ignore */ }
  }
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

  // ---------- ตัวเลข ----------
  function toNumber(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  function money(v, decimals) {
    const d = decimals === undefined ? 2 : decimals;
    return toNumber(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  // ---------- การตั้งค่า (ไฟล์ config.js + ค่าที่กรอกในหน้าตั้งค่า) ----------
  const SETTING_FIELDS = ['scriptUrl', 'ownerName', 'houseName', 'commonFee', 'mortgage'];
  function settings() {
    const saved = readJSON(KEYS.settings, {}, isObject);
    const s = Object.assign({}, CFG);
    SETTING_FIELDS.forEach((k) => {
      if (saved[k] !== undefined && saved[k] !== '') s[k] = saved[k];
    });
    s.commonFee = toNumber(s.commonFee);
    s.mortgage = toNumber(s.mortgage);
    s.meterDueDay = toNumber(s.meterDueDay) || 28;
    return s;
  }
  function saveSettings(values) {
    const saved = {};
    SETTING_FIELDS.forEach((k) => {
      if (values[k] !== undefined && values[k] !== '') saved[k] = values[k];
    });
    writeJSON(KEYS.settings, saved);
  }
  const getToken = () => readStr(KEYS.token).trim();
  const setToken = (t) => writeStr(KEYS.token, String(t || '').trim());

  // ---------- วันที่ภาษาไทย ----------
  const MONTH_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const MONTH_LONG = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const pad = (n) => String(n).padStart(2, '0');

  function isoDate(d) {
    const x = d || new Date();
    return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  }
  function parseIso(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // "5 พ.ย. 2569" → Date (ใช้ย้ายข้อมูลจากเวอร์ชันเก่า)
  function parseThai(s) {
    const m = /(\d{1,2})\s+(\S+)\s+(\d{4})/.exec(String(s || ''));
    if (!m) return null;
    const month = MONTH_SHORT.indexOf(m[2]);
    if (month < 0) return null;
    let year = Number(m[3]);
    if (year > 2400) year -= 543;
    return new Date(year, month, Number(m[1]));
  }
  const toDate = (v) => (v instanceof Date ? v : parseIso(v));
  function thaiDate(v) {
    const d = toDate(v);
    if (!d) return v === undefined || v === null ? '' : String(v);
    return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear() + 543}`;
  }
  function monthShort(v) {
    const d = toDate(v);
    return d ? MONTH_SHORT[d.getMonth()] : '';
  }
  function monthLabel(v) {
    const d = toDate(v);
    return d ? `${MONTH_SHORT[d.getMonth()]} ${String(d.getFullYear() + 543).slice(-2)}` : '';
  }
  function monthLong(v) {
    const d = toDate(v);
    return d ? `${MONTH_LONG[d.getMonth()]} ${d.getFullYear() + 543}` : '';
  }
  function monthKey(v) {
    const d = toDate(v);
    return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}` : '';
  }

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  function setText(id, text) {
    const node = $(id);
    if (node) node.textContent = text;
  }
  // สร้าง element โดยใส่ข้อความด้วย textContent เสมอ (กัน XSS)
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }
  function icon(name, className) {
    return el('span', 'material-symbols-outlined ' + (className || ''), name);
  }
  let toastTimer = null;
  function toast(message, kind, ms) {
    let node = document.querySelector('.bd-toast');
    if (!node) {
      node = el('div', 'bd-toast');
      node.setAttribute('role', 'status');
      document.body.appendChild(node);
    }
    node.dataset.kind = kind || 'ok';
    node.textContent = message;
    node.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { node.style.opacity = '0'; }, ms || 3200);
  }
  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      button.dataset.idle = button.dataset.idle || button.innerHTML;
      button.disabled = true;
      button.replaceChildren(icon('sync', 'animate-spin text-[20px]'), document.createTextNode(' ' + (label || 'กำลังบันทึก...')));
    } else {
      button.disabled = false;
      if (button.dataset.idle) button.innerHTML = button.dataset.idle; // คืนค่า HTML เดิมของปุ่มเอง ไม่ใช่ข้อมูลภายนอก
    }
  }

  // ---------- Google Sheets (Apps Script) ----------
  class ApiError extends Error {
    constructor(code, detail) {
      super(code);
      this.code = code;
      this.detail = detail;
    }
  }
  const MESSAGES = {
    no_url: 'ยังไม่ได้ตั้ง URL ของ Apps Script ไปที่หน้าตั้งค่าก่อนนะครับ',
    no_token: 'ยังไม่ได้ใส่รหัสเชื่อมต่อ ไปที่หน้าตั้งค่าก่อนนะครับ',
    unauthorized: 'รหัสเชื่อมต่อไม่ถูกต้อง ตรวจสอบในหน้าตั้งค่าครับ',
    network: 'เชื่อมต่อไม่ได้ เช็กอินเทอร์เน็ตแล้วลองใหม่ครับ',
    bad_number: 'ตัวเลขไม่ถูกต้อง',
    bad_date: 'วันที่ไม่ถูกต้อง',
    missing_field: 'กรอกข้อมูลไม่ครบ',
    too_long: 'ข้อความยาวเกินไป (ไม่เกิน 300 ตัวอักษร)',
    sheet_full: 'ชีตมีข้อมูลเต็มแล้ว',
    missing_sheet: 'ไม่พบแท็บในชีต ตรวจชื่อแท็บ "ยานพาหนะ" / "ของใช้ในบ้าน" ใน Apps Script',
    bad_type: 'เซิร์ฟเวอร์ไม่รู้จักข้อมูลประเภทนี้ (อัปเดต Code.gs แล้วหรือยัง?)',
    server_error: 'เซิร์ฟเวอร์ผิดพลาด ลองใหม่อีกครั้งครับ',
  };
  function apiMessage(err) {
    if (err && MESSAGES[err.code]) return MESSAGES[err.code];
    return 'เกิดข้อผิดพลาด: ' + ((err && err.message) || err);
  }

  async function request(method, fields) {
    const s = settings();
    if (!s.scriptUrl) throw new ApiError('no_url');
    if (navigator.onLine === false) throw new ApiError('network');
    const token = getToken();
    // ส่งได้แม้ยังไม่มีรหัส เพื่อให้ใช้กับ Code.gs ตัวเก่าได้ระหว่างย้ายระบบ
    const params = new URLSearchParams(Object.assign({}, fields, token ? { token } : {}));
    let res;
    try {
      if (method === 'GET') {
        const sep = s.scriptUrl.includes('?') ? '&' : '?';
        res = await fetch(s.scriptUrl + sep + params.toString(), { cache: 'no-store' });
      } else {
        // form-urlencoded = simple request ไม่ต้อง preflight และอ่านผลตอบกลับได้จริง (ไม่ใช้ no-cors)
        res = await fetch(s.scriptUrl, { method: 'POST', body: params });
      }
    } catch (e) {
      throw new ApiError('network', e.message);
    }
    let data = null;
    try { data = JSON.parse(await res.text()); } catch (e) { /* Code.gs ตัวเก่าอาจไม่ตอบเป็น JSON */ }
    if (!res.ok) throw new ApiError('server_error', 'HTTP ' + res.status);
    if (data && data.ok === false) {
      const code = data.error === 'unauthorized' && !token ? 'no_token' : (data.error || 'server_error');
      throw new ApiError(code);
    }
    return data;
  }
  async function list(type) {
    const data = await request('GET', { type });
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.data)) return data.data;
    throw new ApiError('server_error', 'unexpected response');
  }
  const post = (fields) => request('POST', fields);

  // แคชรายการในเครื่อง: เก็บเฉพาะ object และค่าที่เป็นข้อความ/ตัวเลข
  function readRecords(key) {
    const rows = readJSON(key, [], Array.isArray);
    return rows.filter(isObject).map((r) => {
      const clean = {};
      Object.keys(r).forEach((k) => {
        const v = r[k];
        clean[k] = typeof v === 'number' ? v : (v === null || v === undefined ? '' : String(v));
      });
      return clean;
    });
  }
  const writeRecords = (key, rows) => writeJSON(key, rows);

  // ---------- ประวัติมิเตอร์ / ค่าไฟ ----------
  function normalizeEntry(e) {
    const meter = e.meterValue === '' || e.meterValue === null || e.meterValue === undefined ? null : Number(e.meterValue);
    const amount = e.amount === '' || e.amount === null || e.amount === undefined ? null : Number(e.amount);
    return {
      date: String(e.date).slice(0, 10),
      dateStr: e.dateStr ? String(e.dateStr) : thaiDate(String(e.date).slice(0, 10)),
      meterValue: Number.isFinite(meter) ? Math.round(meter) : null,
      amount: Number.isFinite(amount) ? amount : null,
      pending: e.pending === true,
    };
  }
  const isEntry = (e) => isObject(e) && !!parseIso(e.date);

  // รวมให้เหลือเดือนละรายการ (รายการหลังทับรายการก่อน) แล้วเรียงจากเก่าไปใหม่
  function byMonth(entries) {
    const map = new Map();
    entries.forEach((e) => map.set(monthKey(e.date), e));
    return Array.from(map.values()).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }

  function meterHistory() {
    let raw = readJSON(KEYS.meter, null, Array.isArray);
    if (!raw) {
      raw = (CFG.meterSeed || []).slice();
      // ย้ายข้อมูลจากเวอร์ชันเก่า (latestMeterData / latestMeterDate / latestBillAmount)
      const oldValue = readStr('latestMeterData');
      const oldDate = parseThai(readStr('latestMeterDate'));
      if (oldValue && oldDate) {
        const oldBill = Number(readStr('latestBillAmount'));
        raw.push({ date: isoDate(oldDate), meterValue: oldValue, amount: Number.isFinite(oldBill) && oldBill > 0 ? oldBill : null });
      }
      writeJSON(KEYS.meter, raw);
    }
    return byMonth(raw.filter(isEntry).map(normalizeEntry));
  }
  function saveMeterEntry(entry) {
    const e = normalizeEntry(entry);
    const rest = meterHistory().filter((x) => monthKey(x.date) !== monthKey(e.date));
    writeJSON(KEYS.meter, byMonth(rest.concat([e])));
    return e;
  }
  // ข้อมูลจากชีตเป็นหลัก ยกเว้นเดือนที่ยังส่งไม่สำเร็จ (pending)
  function mergeServerMeter(rows) {
    if (!Array.isArray(rows)) return;
    const server = rows.filter((r) => isEntry(r) && r.meterValue !== '' && Number.isFinite(Number(r.meterValue))).map(normalizeEntry);
    if (!server.length) return;
    const local = meterHistory();
    const pendingMonths = new Set(local.filter((e) => e.pending).map((e) => monthKey(e.date)));
    const fromServer = server.reverse().filter((e) => !pendingMonths.has(monthKey(e.date))); // ชีตส่งล่าสุดก่อน
    writeJSON(KEYS.meter, byMonth(local.concat(fromServer)));
  }
  async function flushPendingMeter() {
    let sent = 0;
    for (const e of meterHistory().filter((x) => x.pending)) {
      try {
        await post({ type: 'meter', date: e.date, dateStr: e.dateStr, meterValue: e.meterValue, amount: e.amount === null ? '' : e.amount });
        saveMeterEntry(Object.assign({}, e, { pending: false }));
        sent += 1;
      } catch (err) {
        break;
      }
    }
    return sent;
  }
  async function syncMeter() {
    const sent = await flushPendingMeter();
    try { mergeServerMeter(await list('meter')); } catch (e) { /* ใช้ข้อมูลในเครื่องต่อ */ }
    return { history: meterHistory(), sent };
  }
  const entryForMonth = (history, key) => history.find((e) => monthKey(e.date) === key) || null;
  function previousReading(history, key) {
    const older = history.filter((e) => monthKey(e.date) < key && e.meterValue !== null);
    return older.length ? older[older.length - 1] : null;
  }
  function latestBill(history) {
    const withAmount = history.filter((e) => e.amount !== null && e.amount > 0);
    return withAmount.length ? withAmount[withAmount.length - 1] : null;
  }
  function unitsFor(history, entry) {
    if (!entry || entry.meterValue === null) return null;
    const prev = previousReading(history, monthKey(entry.date));
    return prev ? entry.meterValue - prev.meterValue : null;
  }

  // ---------- Service worker (ใช้ออฟไลน์ได้) ----------
  // ไม่เปิดบน localhost เพื่อไม่ให้แคชเก่าค้างระหว่างแก้โค้ดด้วย Live Server (เปิดได้ด้วย ?sw=1)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const params = new URLSearchParams(location.search);
    if (params.get('sw') === '1') writeStr('baandeeForceSW', '1');
    if (params.get('sw') === '0') writeStr('baandeeForceSW', '');
    const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
    if (!isLocal || readStr('baandeeForceSW') === '1') {
      window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
    }
  }
  window.addEventListener('offline', () => toast('ออฟไลน์อยู่ ดูข้อมูลล่าสุดที่เก็บในเครื่องได้', 'warn'));

  window.BD = {
    KEYS, readJSON, writeJSON, toNumber, money,
    settings, saveSettings, getToken, setToken,
    isoDate, parseIso, thaiDate, monthShort, monthLabel, monthLong, monthKey,
    $, setText, el, icon, toast, setBusy,
    api: { list, post, message: apiMessage, ApiError },
    records: { read: readRecords, write: writeRecords },
    meter: {
      history: meterHistory, save: saveMeterEntry, sync: syncMeter, flush: flushPendingMeter,
      entryForMonth, previousReading, latestBill, unitsFor,
    },
  };
})();
