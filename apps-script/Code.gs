/**
 * Baan Dee — Google Apps Script backend (Code.gs)
 *
 * วิธีติดตั้ง (ทำครั้งเดียว)
 * 1. เปิด Google Sheet ที่ใช้อยู่ > ส่วนขยาย > Apps Script
 * 2. สำรองโค้ดเดิมไว้ก่อน แล้ววางโค้ดนี้แทน
 * 3. ตรวจชื่อแท็บใน SHEETS และลำดับคอลัมน์ใน HEADERS ให้ตรงกับชีตเดิม
 * 4. ตั้งค่าโปรเจกต์ (ไอคอนเฟือง) > Script properties > เพิ่ม
 *      API_TOKEN = รหัสสุ่มยาวอย่างน้อย 24 ตัวอักษร (สั้นกว่านี้ระบบจะปฏิเสธทุกคำขอ)
 * 5. Deploy > Manage deployments > แก้ไข (ไอคอนดินสอ) > Version: New version > Deploy
 *    (แก้ deployment เดิม URL จะไม่เปลี่ยน และ URL เดิมจะต้องใช้รหัสทันที)
 *    ถ้ามี deployment อื่นในรายการ ให้ Archive ทิ้ง เพราะยังรันโค้ดเก่าที่ไม่ต้องใช้รหัส
 * 6. เปิดแอป แอปจะถามรหัสครั้งแรกที่เชื่อมต่อ ใส่รหัสเดียวกันบนทุกเครื่องที่ใช้
 *    (ถ้าใส่ผิด แอปจะลบรหัสนั้นและถามใหม่ครั้งถัดไป)
 *
 * หมายเหตุ: SHEETS และ HEADERS เดาจากข้อมูลที่หน้าเว็บส่งมา เพราะไม่มีโค้ดเดิมให้ดู
 * ถ้าชีตเดิมเรียงคอลัมน์ต่างจากนี้ ให้แก้ HEADERS ให้ตรงก่อน Deploy
 */

const SHEETS = {
  item: 'Items',
  vehicle: 'Vehicles',
  meter: 'Meter',
};

const HEADERS = {
  item: ['date', 'name', 'details', 'cost'],
  vehicle: ['date', 'vehicle', 'shop', 'details', 'cost'],
  meter: ['date', 'dateStr', 'meterValue', 'amount'],
};

const MAX_ROWS_PER_SHEET = 5000;
const MAX_TEXT = 300;

function doGet(e) {
  return handle_(e, function (params) {
    const type = params.type;
    if (!SHEETS[type]) throw new UserError_('bad_type');
    return { ok: true, data: list_(type) };
  });
}

function doPost(e) {
  return handle_(e, function (params) {
    // หน้า meter เวอร์ชันเก่าไม่ได้ส่ง type มา
    const type = params.type || (params.meterValue !== undefined ? 'meter' : '');
    if (!SHEETS[type]) throw new UserError_('bad_type');
    const row = validate_(type, params);
    append_(type, row);
    return { ok: true };
  });
}

function handle_(e, fn) {
  let body;
  try {
    const params = (e && e.parameter) || {};
    if (!authorized_(params.token)) {
      body = { ok: false, error: 'unauthorized' };
    } else {
      body = fn(params);
    }
  } catch (err) {
    body = { ok: false, error: err instanceof UserError_ ? err.message : 'server_error' };
    if (!(err instanceof UserError_)) console.error(err);
  }
  return ContentService.createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}

function authorized_(token) {
  const expected = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  // รหัสสั้นเกินไปเดาได้ง่าย: ปิดระบบไว้ก่อนจนกว่าจะตั้งรหัสยาวอย่างน้อย 24 ตัว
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

function text_(value, required) {
  const s = String(value === undefined || value === null ? '' : value).trim();
  if (required && !s) throw new UserError_('missing_field');
  if (s.length > MAX_TEXT) throw new UserError_('too_long');
  // กันสูตรใน Google Sheets (=, +, -, @) ถูกเรียกใช้เมื่อเปิดชีต
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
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

function isoDate_(value) {
  const s = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new UserError_('bad_date');
  return s;
}

function validate_(type, p) {
  if (type === 'item') {
    return [isoDate_(p.date), text_(p.name, true), text_(p.details || '-'), number_(p.cost || 0, 0, 10000000, true)];
  }
  if (type === 'vehicle') {
    return [isoDate_(p.date), text_(p.vehicle, true), text_(p.shop), text_(p.details, true), number_(p.cost, 0, 10000000, true)];
  }
  // meter
  const meterValue = Math.round(number_(p.meterValue, 0, 9999999, true));
  const date = p.date ? isoDate_(p.date) : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return [date, text_(p.dateStr), meterValue, number_(p.amount, 0, 1000000, false)];
}

function sheet_(type) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEETS[type]);
  if (!sh) {
    sh = ss.insertSheet(SHEETS[type]);
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS[type]);
    sh.getRange(1, 1, 1, HEADERS[type].length).setFontWeight('bold');
  }
  return sh;
}

function append_(type, row) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = sheet_(type);
    if (sh.getLastRow() >= MAX_ROWS_PER_SHEET) throw new UserError_('sheet_full');
    const r = sh.getLastRow() + 1;
    // ช่องข้อความ (รวมวันที่แบบ yyyy-MM-dd ซึ่งเรียงลำดับได้ถูกต้อง) ตั้งเป็นข้อความล้วน
    // ไม่ให้ชีตตีความเป็นสูตร ส่วนช่องตัวเลขเก็บเป็นตัวเลขจริง ใช้ SUM และกราฟได้ตามปกติ
    row.forEach(function (v, i) {
      if (typeof v !== 'number') sh.getRange(r, i + 1).setNumberFormat('@');
    });
    sh.getRange(r, 1, 1, row.length).setValues([row]);
  } finally {
    lock.releaseLock();
  }
}

function list_(type) {
  const sh = sheet_(type);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const keys = HEADERS[type];
  const tz = Session.getScriptTimeZone();
  const values = sh.getRange(2, 1, last - 1, keys.length).getValues();
  return values
    .filter(function (r) { return r.some(function (c) { return c !== ''; }); })
    .map(function (r) {
      const o = {};
      keys.forEach(function (k, i) {
        let v = r[i];
        if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
        if (typeof v === 'string' && v.charAt(0) === "'") v = v.slice(1);
        o[k] = v;
      });
      return o;
    })
    .reverse(); // ล่าสุดก่อน
}
