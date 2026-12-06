// ตั้งค่า: รหัสเชื่อมต่อ (เก็บในเครื่องเท่านั้น), URL, ข้อมูลบ้าน
(function () {
  'use strict';
  const { $, settings, saveSettings, getToken, setToken, readJSON, api, meter, toast, setBusy } = BD;
  const FIELDS = ['scriptUrl', 'ownerName', 'houseName', 'commonFee', 'mortgage'];

  function fill() {
    const cfg = window.BAANDEE_CONFIG || {};
    const saved = readJSON(BD.KEYS.settings, {}, (v) => v && typeof v === 'object');
    FIELDS.forEach((k) => {
      $(k).value = saved[k] !== undefined ? saved[k] : '';
      $(k).placeholder = cfg[k] !== undefined && cfg[k] !== '' ? String(cfg[k]) : $(k).placeholder;
    });
    $('token').value = getToken();
    renderLocal();
  }

  function renderLocal() {
    const history = meter.history();
    const pending = history.filter((e) => e.pending).length;
    const items = BD.records.read('itemHistoryCache').length;
    const vehicles = BD.records.read('vehicleHistoryCache').length;
    $('local-summary').textContent = `ประวัติมิเตอร์ ${history.length} เดือน${pending ? ` (รอส่งขึ้นชีต ${pending})` : ''} • ของใช้ ${items} รายการ • ยานพาหนะ ${vehicles} รายการ`;
  }

  function collect() {
    const values = {};
    for (const k of FIELDS) values[k] = $(k).value.trim();
    if (values.scriptUrl && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(values.scriptUrl)) {
      return { error: 'URL ต้องเป็นรูปแบบ https://script.google.com/macros/s/.../exec' };
    }
    for (const k of ['commonFee', 'mortgage']) {
      if (values[k] !== '' && !(Number(values[k]) >= 0 && Number(values[k]) <= 10000000)) return { error: 'ยอดเงินไม่ถูกต้อง' };
    }
    return { values };
  }

  function showResult(ok, text) {
    const box = $('test-result');
    box.className = 'text-xs font-medium rounded-xl px-3 py-2 ' + (ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700');
    box.textContent = text;
  }

  function applyForm() {
    const { values, error } = collect();
    if (error) { toast(error, 'error'); return false; }
    saveSettings(values);
    setToken($('token').value);
    return true;
  }

  document.addEventListener('DOMContentLoaded', () => {
    fill();
    $('settings-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (applyForm()) toast('บันทึกการตั้งค่าแล้ว');
    });
    $('toggle-token').addEventListener('click', () => {
      const input = $('token');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      $('toggle-token').replaceChildren(BD.icon(show ? 'visibility_off' : 'visibility', 'text-[20px]'));
    });
    $('test-btn').addEventListener('click', async () => {
      if (!applyForm()) return;
      const btn = $('test-btn');
      setBusy(btn, true, 'กำลังทดสอบ...');
      try {
        const rows = await api.list('item');
        showResult(true, `เชื่อมต่อสำเร็จ อ่านข้อมูลของใช้ได้ ${rows.length} รายการ`);
        if (!getToken()) showResult(true, 'เชื่อมต่อได้โดยไม่ใช้รหัส แปลว่า Apps Script ยังเป็นเวอร์ชันเก่าที่ไม่ป้องกัน ควรอัปเดต Code.gs');
      } catch (err) {
        showResult(false, api.message(err));
      } finally {
        setBusy(btn, false);
      }
    });
    $('clear-cache-btn').addEventListener('click', () => {
      if (!confirm('ล้างแคชประวัติของใช้และยานพาหนะในเครื่องนี้? (ข้อมูลในชีตไม่หาย)')) return;
      try {
        localStorage.removeItem('itemHistoryCache');
        localStorage.removeItem('vehicleHistoryCache');
      } catch (e) { /* ignore */ }
      renderLocal();
      toast('ล้างแคชแล้ว');
    });
    void settings;
  });
})();
