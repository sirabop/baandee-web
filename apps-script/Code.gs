/**
 * Baan Dee — Google Apps Script backend (Code.gs)
 * เวอร์ชันที่เขียนให้ตรงกับชีตเดิม (แท็บ "ยานพาหนะ", "ของใช้ในบ้าน" และแท็บแรกสำหรับมิเตอร์)
 *
 * วิธีติดตั้ง (ทำครั้งเดียว)
 * 1. เปิด Google Sheet ที่ใช้อยู่ > ส่วนขยาย > Apps Script
 * 2. สำรองโค้ดเดิมไว้ก่อน แล้ววางโค้ดนี้แทนทั้งหมด > กด Save
 * 3. ตั้งค่าโปรเจกต์ (ไอคอนเฟือง) > Script properties > Add script property
 *      ชื่อ  API_TOKEN
 *      ค่า   รหัสสุ่มยาวอย่างน้อย 24 ตัวอักษร (สั้นกว่านี้ระบบจะปฏิเสธทุกคำขอ)
 * 4. Deploy > Manage deployments > กดดินสอที่ deployment เดิม > Version: New version > Deploy
 *    (URL เดิมไม่เปลี่ยน แต่ใช้ได้เฉพาะคำขอที่มีรหัส) ถ้ามี deployment อื่นให้ Archive ทิ้ง
 * 5. เปิดแอป > หน้าตั้งค่า > ใส่รหัสเดียวกัน > ทดสอบการเชื่อมต่อ (ทำทุกเครื่องที่ใช้)
 *
 * โครงชีต (เหมือนโค้ดเดิมทุกอย่าง ไม่มีคอลัมน์ใหม่):
 *   ยานพาหนะ     : วันที่ | ประเภทรถ | ร้าน/อู่ | รายละเอียด | ค่าใช้จ่าย   (แถวแรกเป็นหัวตาราง)
 *   ของใช้ในบ้าน   : วันที่ | ชื่อ | รายละเอียด | ค่าใช้จ่าย              (แถวแรกเป็นหัวตาราง)
 *   แท็บแรกของไฟล์ : วันที่แบบไทย (เช่น 5 ธ.ค. 2569) | เลขมิเตอร์ | ยอดเงินค่าไฟ
 */

const SHEET_NAMES = {
  vehicle: 'ยานพาหนะ',
  item: 'ของใช้ในบ้าน',
  meter: '', // ว่าง = แท็บแรกของไฟล์ (เหมือนโค้ดเดิม) ถ้าสลับแท็บแรกให้ใส่ชื่อแท็บมิเตอร์ตรงนี้
};

const COLUMNS = {
  vehicle: ['date', 'vehicle', 'shop', 'details', 'cost'],
  item: ['date', 'name', 'details', 'cost'],
  meter: ['dateStr', 'meterValue', 'amount'],
};

// คอลัมน์ข้อความ: ตั้งเป็น "ข้อความล้วน" ตอนเขียน ชีตจะไม่ตีความ = + - @ เป็นสูตร
const TEXT_COLUMNS = {
  vehicle: ['vehicle', 'shop', 'details'],
  item: ['name', 'details'],
  meter: ['dateStr'],
};

const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const MAX_ROWS_PER_SHEET = 5000;
const MAX_TEXT = 300;

function doGet(e) {
  return handle_(e, function (params) {
    if (!isType_(params.type)) throw new UserError_('bad_type');
    return { ok: true, data: list_(params.type) };
  });
}

function doPost(e) {
  return handle_(e, function (params) {
    // แอปเวอร์ชันเก่าไม่ได้ส่ง type มาตอนจดมิเตอร์ (โค้ดเดิมถือว่าเป็นมิเตอร์)
    const type = params.type || (params.meterValue !== undefined ? 'meter' : '');
    if (!isType_(type)) throw new UserError_('bad_type');
    append_(type, validate_(type, params));
    return { ok: true };
  });
}

function isType_(type) {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(SHEET_NAMES, type);
}

function handle_(e, fn) {
  let body;
  try {
    const params = (e && e.parameter) || {};
    body = authorized_(params.token) ? fn(params) : { ok: false, error: 'unauthorized' };
  } catch (err) {
    const known = err instanceof UserError_;
    body = { ok: false, error: known ? err.message : 'server_error' };
    if (!known) console.error(err);
  }
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

function authorized_(token) {
  const expected = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  // รหัสสั้นเกินไปเดาได้ง่าย: ปิดระบบไว้จนกว่าจะตั้งรหัสยาวอย่างน้อย 24 ตัว
  if (!expected || expected.length < 24 || typeof token !== 'string') return false;
  // เทียบแบบใช้เวลาคงที่ ไม่ให้เดารหัสทีละตัวจากเวลาตอบกลับ
  let diff = token.length ^ expected.length;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ (token.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function UserError_(message) {
  this.message = message;
}

// ---------- ตรวจข้อมูลก่อนเขียน ----------
function text_(value, required) {
  const s = String(value === undefined || value === null ? '' : value).trim();
  if (required && !s) throw new UserError_('missing_field');
  if (s.length > MAX_TEXT) throw new UserError_('too_long');
  return s;
}

function number_(value, min, max, required) {
  if (value === undefined || value === null || String(value).trim() === '') {
    if (required) throw new UserError_('missing_field');
    return '';
  }
  const n = Number(value);
  if (!isFinite(n) || n < min || n > max) throw new UserError_('bad_number');
  return Math.round(n * 100) / 100;
}

function pad_(n) {
  return (n < 10 ? '0' : '') + n;
}

function isoDate_(value) {
  const s = String(value || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) throw new UserError_('bad_date');
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) throw new UserError_('bad_date');
  return s;
}

// "5 ธ.ค. 2569" → "2026-12-05" (ว่างถ้าอ่านไม่ได้)
function thaiToIso_(value) {
  const m = /(\d{1,2})\s+(\S+)\s+(\d{4})/.exec(String(value || ''));
  if (!m) return '';
  const month = THAI_MONTHS.indexOf(m[2]);
  if (month < 0) return '';
  let year = Number(m[3]);
  if (year > 2400) year -= 543;
  const day = Number(m[1]);
  const date = new Date(year, month, day);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return '';
  return year + '-' + pad_(month + 1) + '-' + pad_(day);
}

function isoToThai_(iso) {
  const p = iso.split('-').map(Number);
  return p[2] + ' ' + THAI_MONTHS[p[1] - 1] + ' ' + (p[0] + 543);
}

function tz_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
}

function todayIso_() {
  return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
}

// คืนแถวตามลำดับคอลัมน์ของชีต
function validate_(type, p) {
  if (type === 'vehicle') {
    return [isoDate_(p.date), text_(p.vehicle, true), text_(p.shop), text_(p.details, true), number_(p.cost, 0, 10000000, true)];
  }
  if (type === 'item') {
    return [isoDate_(p.date), text_(p.name, true), text_(p.details), number_(p.cost || 0, 0, 10000000, true)];
  }
  // meter: เก็บ 3 คอลัมน์เหมือนเดิม วันที่เป็นข้อความไทย
  const meterValue = Math.round(number_(p.meterValue, 0, 9999999, true));
  const iso = p.dateStr ? thaiToIso_(p.dateStr) : (p.date ? isoDate_(p.date) : todayIso_());
  if (!iso) throw new UserError_('bad_date');
  const dateStr = p.dateStr ? text_(p.dateStr, true) : isoToThai_(iso);
  return [dateStr, meterValue, number_(p.amount, 0, 1000000, false)];
}

// ---------- ชีต ----------
function sheet_(type) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const name = SHEET_NAMES[type];
  const sh = name ? ss.getSheetByName(name) : ss.getSheets()[0];
  if (!sh) throw new UserError_('missing_sheet');
  return sh;
}

function append_(type, row) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = sheet_(type);
    const last = sh.getLastRow();
    if (last >= MAX_ROWS_PER_SHEET) throw new UserError_('sheet_full');
    const r = last + 1;
    COLUMNS[type].forEach(function (key, i) {
      if (TEXT_COLUMNS[type].indexOf(key) >= 0) sh.getRange(r, i + 1).setNumberFormat('@');
    });
    // วันที่ (yyyy-MM-dd) ปล่อยให้ชีตแปลงเป็นวันที่เองเหมือนโค้ดเดิม ส่วนตัวเลขเก็บเป็นตัวเลขจริง
    sh.getRange(r, 1, 1, row.length).setValues([row]);
  } finally {
    lock.releaseLock();
  }
}

function cellDate_(v) {
  return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
}

function meterRow_(r) {
  const raw = r[1];
  if (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean' || !isFinite(Number(raw))) return null; // หัวตารางหรือแถวว่าง
  let iso, dateStr;
  if (r[0] instanceof Date) {
    iso = cellDate_(r[0]);
    dateStr = isoToThai_(iso);
  } else {
    dateStr = String(r[0]);
    iso = thaiToIso_(dateStr);
  }
  if (!iso) return null;
  const amount = r[2] === '' || r[2] === null || r[2] === undefined ? '' : Number(r[2]);
  return { date: iso, dateStr: dateStr, meterValue: Number(raw), amount: isFinite(amount) ? amount : '' };
}

function plainRow_(type, r) {
  const o = {};
  let empty = true;
  COLUMNS[type].forEach(function (key, i) {
    let v = r[i];
    if (v instanceof Date) v = cellDate_(v);
    else if (v === null || v === undefined) v = '';
    if (v !== '') empty = false;
    o[key] = v;
  });
  return empty ? null : o;
}

// คืนรายการล่าสุดก่อน
function list_(type) {
  const sh = sheet_(type);
  const first = type === 'meter' ? 1 : 2; // ยานพาหนะ/ของใช้ มีแถวหัวตาราง
  const last = sh.getLastRow();
  if (last < first) return [];
  const values = sh.getRange(first, 1, last - first + 1, COLUMNS[type].length).getValues();
  const out = [];
  values.forEach(function (r) {
    const row = type === 'meter' ? meterRow_(r) : plainRow_(type, r);
    if (row) out.push(row);
  });
  return out.reverse();
}
