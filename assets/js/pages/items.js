// ของใช้ในบ้าน: บันทึก/แสดงประวัติจาก Google Sheets
(function () {
  'use strict';
  const { $, setText, el, icon, money, thaiDate, api, records, toast, setBusy } = BD;
  const CACHE = 'itemHistoryCache';

  function row(item) {
    const div = el('div', 'bg-white p-3.5 rounded-2xl border border-surface-container shadow-sm flex justify-between items-center gap-3');
    const left = el('div', 'flex items-center gap-3 min-w-0');
    const badge = el('div', 'w-10 h-10 rounded-xl bg-secondary-fixed/40 text-primary flex items-center justify-center shrink-0');
    badge.appendChild(icon('inventory_2', 'text-[20px]'));
    const text = el('div', 'min-w-0');
    text.appendChild(el('div', 'text-sm font-bold text-on-surface truncate', item.name || '-'));
    text.appendChild(el('div', 'text-[11px] text-on-surface-variant mt-0.5', `${thaiDate(item.date)} • ${item.details || '-'}`));
    left.append(badge, text);
    const right = el('div', 'text-right shrink-0');
    right.appendChild(el('div', 'text-sm font-bold text-on-surface', '฿' + money(item.cost)));
    div.append(left, right);
    return div;
  }

  function message(text, isError) {
    return el('div', 'text-center text-xs py-6 bg-white rounded-2xl border ' + (isError ? 'text-red-600 border-red-100' : 'text-on-surface-variant border-surface-container'), text);
  }

  function render(list) {
    const card = $('latest-record-card');
    const historyList = $('history-list');
    setText('history-count', `${list.length} รายการ`);
    if (!list.length) {
      card.classList.add('hidden');
      historyList.replaceChildren(message('ยังไม่มีประวัติของใช้ในบ้าน'));
      return;
    }
    const latest = list[0];
    card.classList.remove('hidden');
    setText('show-date', thaiDate(latest.date) || '-');
    setText('show-name', latest.name || '-');
    setText('show-details', `สถานะ: ${latest.details || '-'}`);
    setText('show-cost', '฿' + money(latest.cost));
    historyList.replaceChildren(...list.map(row));
  }

  async function load() {
    const cached = records.read(CACHE);
    if (cached.length) render(cached);
    try {
      const data = await api.list('item');
      records.write(CACHE, data);
      render(records.read(CACHE));
    } catch (err) {
      if (!cached.length) $('history-list').replaceChildren(message(api.message(err), true));
      else toast('แสดงข้อมูลที่เก็บในเครื่อง: ' + api.message(err), 'warn');
    }
  }

  async function save() {
    const date = $('item-date').value;
    const name = $('item-name').value.trim();
    const details = $('item-details').value.trim();
    const costRaw = $('item-cost').value.trim();
    const cost = costRaw === '' ? 0 : Number(costRaw);

    if (!date || !name) return toast('กรุณากรอก วันที่ และ ชื่อของใช้ ให้ครบถ้วนครับ', 'error');
    if (!Number.isFinite(cost) || cost < 0 || cost > 10000000) return toast('ค่าใช้จ่ายต้องเป็นตัวเลข 0 ถึง 10,000,000 บาท', 'error');

    const btn = $('save-btn');
    setBusy(btn, true);
    try {
      await api.post({ type: 'item', date, name, details: details || '-', cost });
      // อัปเดตแคชหลังเซิร์ฟเวอร์ยืนยันแล้วเท่านั้น
      const list = records.read(CACHE);
      list.unshift({ date, name, details: details || '-', cost });
      records.write(CACHE, list);
      render(list);
      toast('บันทึกของใช้เรียบร้อยแล้วครับ');
      ['item-name', 'item-details', 'item-cost'].forEach((id) => { $(id).value = ''; });
      setTimeout(load, 1200);
    } catch (err) {
      toast('บันทึกไม่สำเร็จ: ' + api.message(err), 'error', 5000);
    } finally {
      setBusy(btn, false);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('item-date').value = BD.isoDate();
    document.querySelectorAll('[data-quick]').forEach((b) => {
      b.addEventListener('click', () => { $('item-details').value = b.dataset.quick; });
    });
    $('save-btn').addEventListener('click', save);
    load();
  });
})();
