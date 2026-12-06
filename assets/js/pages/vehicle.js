// ยานพาหนะ: บันทึก/แสดงประวัติซ่อมบำรุงจาก Google Sheets
(function () {
  'use strict';
  const { $, setText, el, icon, money, thaiDate, api, records, toast, setBusy } = BD;
  const CACHE = 'vehicleHistoryCache';

  function row(item) {
    const isBike = typeof item.vehicle === 'string' && item.vehicle.includes('มอเตอร์');
    const div = el('div', 'bg-white p-3.5 rounded-2xl border border-surface-container shadow-sm flex justify-between items-center gap-3');
    const left = el('div', 'flex items-center gap-3 min-w-0');
    const badge = el('div', 'w-10 h-10 rounded-xl bg-secondary-fixed/40 text-primary flex items-center justify-center shrink-0');
    badge.appendChild(icon(isBike ? 'two_wheeler' : 'directions_car', 'text-[20px]'));
    const text = el('div', 'min-w-0');
    text.appendChild(el('div', 'text-sm font-bold text-on-surface truncate', item.details || '-'));
    text.appendChild(el('div', 'text-[11px] text-on-surface-variant mt-0.5', `${thaiDate(item.date)} • ${item.vehicle || 'รถยนต์'}`));
    left.append(badge, text);
    const right = el('div', 'text-right shrink-0');
    right.appendChild(el('div', 'text-sm font-bold text-on-surface', '฿' + money(item.cost)));
    right.appendChild(el('div', 'text-[10px] text-primary font-medium bg-emerald-50 px-2 py-0.5 rounded-md mt-0.5 inline-block', item.shop || 'ทั่วไป'));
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
      historyList.replaceChildren(message('ยังไม่มีประวัติการซ่อมบำรุง'));
      return;
    }
    const latest = list[0];
    card.classList.remove('hidden');
    setText('show-date', thaiDate(latest.date) || '-');
    setText('show-details', latest.details || '-');
    setText('show-shop', latest.shop ? `ร้าน: ${latest.shop}` : 'ร้าน/ศูนย์: ไม่ระบุ');
    setText('show-cost', '฿' + money(latest.cost));
    historyList.replaceChildren(...list.map(row));
  }

  async function load() {
    const cached = records.read(CACHE);
    if (cached.length) render(cached);
    try {
      const data = await api.list('vehicle');
      records.write(CACHE, data);
      render(records.read(CACHE));
    } catch (err) {
      if (!cached.length) {
        setText('show-details', 'ไม่สามารถโหลดข้อมูลได้');
        setText('show-date', '-');
        $('history-list').replaceChildren(message(api.message(err), true));
      } else {
        toast('แสดงข้อมูลที่เก็บในเครื่อง: ' + api.message(err), 'warn');
      }
    }
  }

  async function save() {
    const date = $('service-date').value;
    const vehicle = $('vehicle-type').value;
    const shop = $('service-shop').value.trim();
    const details = $('service-details').value.trim();
    const costRaw = $('service-cost').value.trim();
    const cost = Number(costRaw);

    if (!date || !details || costRaw === '') return toast('กรุณากรอก วันที่, รายการซ่อม และ ค่าใช้จ่าย ให้ครบถ้วนครับ', 'error');
    if (!Number.isFinite(cost) || cost < 0 || cost > 10000000) return toast('ค่าใช้จ่ายต้องเป็นตัวเลข 0 ถึง 10,000,000 บาท', 'error');

    const btn = $('save-btn');
    setBusy(btn, true);
    try {
      await api.post({ type: 'vehicle', date, vehicle, shop, details, cost });
      const list = records.read(CACHE);
      list.unshift({ date, vehicle, shop, details, cost });
      records.write(CACHE, list);
      render(list);
      toast('บันทึกประวัติยานพาหนะเรียบร้อยแล้วครับ');
      ['service-shop', 'service-details', 'service-cost'].forEach((id) => { $(id).value = ''; });
      setTimeout(load, 1200);
    } catch (err) {
      toast('บันทึกไม่สำเร็จ: ' + api.message(err), 'error', 5000);
    } finally {
      setBusy(btn, false);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('service-date').value = BD.isoDate();
    $('save-btn').addEventListener('click', save);
    load();
  });
})();
