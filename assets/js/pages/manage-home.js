// จัดการบ้าน: ยอดรวมเดือนนี้, แจ้งเตือนงานบ้าน, กราฟค่าไฟ และประวัติมิเตอร์ (คำนวณจากข้อมูลจริง)
(function () {
  'use strict';
  const { $, setText, el, icon, money, settings, meter, monthKey, monthLong, monthShort, monthLabel, thaiDate, readJSON, writeJSON, toast } = BD;
  const REMINDERS = 'customHomeReminders';
  const STATIC_REMINDERS = 3;

  // ---------- ยอดรวม ----------
  function renderBanner(history) {
    const s = settings();
    const bill = meter.latestBill(history);
    const total = s.commonFee + (bill ? bill.amount : 0);
    const [intPart, decPart] = total.toFixed(2).split('.');
    setText('banner-month-label', `ค่าใช้จ่ายบ้านประจำเดือน ${monthLabel(new Date())}`);
    setText('banner-total-int', '฿' + Number(intPart).toLocaleString('en-US'));
    setText('banner-total-dec', '.' + decPart);
    setText('reminder-common-fee', '฿' + money(s.commonFee, 0));
    setText('house-subtitle', `${s.houseName ? s.houseName + ' • ' : ''}กฟภ. / กฟน.`);
  }

  // ---------- กราฟค่าไฟ 6 เดือนล่าสุด ----------
  function renderChart(history) {
    const points = history.filter((e) => e.amount !== null && e.amount > 0).slice(-6);
    const bars = $('chart-bars');
    const trend = $('chart-trend');
    setText('chart-subtitle', `แนวโน้มย้อนหลัง ${points.length} เดือน (บาท)`);
    if (!points.length) {
      bars.replaceChildren(el('div', 'w-full self-center text-center text-[11px] text-slate-400', 'ยังไม่มีข้อมูลยอดค่าไฟ'));
      trend.classList.add('hidden');
      setText('chart-caption', '');
      return;
    }
    const max = Math.max(...points.map((p) => p.amount));
    bars.replaceChildren(...points.map((p, i) => {
      const last = i === points.length - 1;
      const col = el('div', 'flex-1 flex flex-col items-center gap-1');
      col.appendChild(el('span', last ? 'text-[9px] font-bold text-brand-900' : 'text-[9px] text-slate-400', Math.round(p.amount).toLocaleString('en-US')));
      const bar = el('div', last ? 'w-full bg-brand-900 rounded-t-md ring-2 ring-emerald-300' : 'w-full bg-emerald-700/60 rounded-t-md');
      bar.style.height = Math.max(6, Math.round((p.amount / max) * 96)) + 'px';
      col.appendChild(bar);
      col.appendChild(el('span', last ? 'text-[10px] font-bold text-brand-900' : 'text-[10px] text-slate-500 font-medium', last ? monthLabel(p.date) : monthShort(p.date)));
      return col;
    }));

    const latest = points[points.length - 1];
    const before = points[points.length - 2];
    if (!before) {
      trend.classList.add('hidden');
      setText('chart-caption', '');
      return;
    }
    const change = ((latest.amount - before.amount) / before.amount) * 100;
    trend.classList.remove('hidden');
    trend.className = 'text-[11px] font-semibold px-2 py-0.5 rounded-md ' + (change <= 0 ? 'text-emerald-700 bg-emerald-50' : 'text-amber-700 bg-amber-50');
    trend.textContent = change <= 0 ? `ประหยัดลง ${Math.abs(Math.round(change))}%` : `เพิ่มขึ้น ${Math.round(change)}%`;
    const sign = change > 0 ? '+' : '';
    const isLowest = latest.amount === Math.min(...points.map((p) => p.amount));
    setText('chart-caption', isLowest
      ? `เดือน ${monthShort(latest.date)} ใช้ไฟฟ้าต่ำสุดในรอบ ${points.length} เดือน (${sign}${change.toFixed(2)}%)`
      : `เดือน ${monthShort(latest.date)} เทียบกับเดือนก่อน ${sign}${change.toFixed(2)}%`);
  }

  // ---------- ประวัติมิเตอร์ 2 รายการล่าสุด ----------
  function renderMeterLog(history) {
    const list = $('meter-log-list');
    const recent = history.filter((e) => e.meterValue !== null).slice(-2).reverse();
    if (!recent.length) {
      list.replaceChildren(el('div', 'bg-white rounded-xl p-3 border border-slate-200/80 text-center text-[11px] text-slate-500', 'ยังไม่มีการจดมิเตอร์'));
      return;
    }
    const thisMonth = monthKey(new Date());
    list.replaceChildren(...recent.map((e, i) => {
      const units = meter.unitsFor(history, e);
      const card = el('div', 'bg-white rounded-xl p-3 border border-slate-200/80 flex items-center justify-between');
      const left = el('div', 'flex items-center gap-3');
      left.appendChild(el('div', (i === 0 ? 'bg-emerald-50 text-brand-900' : 'bg-slate-50 text-slate-600') + ' w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs', monthShort(e.date)));
      const text = el('div');
      const line = el('div', 'text-xs font-bold text-slate-900', units !== null ? `${units.toLocaleString('en-US')} หน่วย ` : '');
      line.appendChild(el('span', 'text-[11px] font-normal text-slate-500', `(มิเตอร์ ${e.meterValue.toLocaleString('en-US')})`));
      text.appendChild(line);
      let status = `จดเมื่อ • ${thaiDate(e.date)}`;
      if (e.pending) status = 'รอส่งขึ้น Google Sheets';
      else if (monthKey(e.date) === thisMonth) status = `จดล่าสุด • ${thaiDate(e.date)}`;
      text.appendChild(el('div', (e.pending ? 'text-amber-600' : 'text-emerald-600') + ' text-[10px] font-medium', status));
      left.appendChild(text);
      card.append(left, el('div', 'text-xs font-bold text-slate-900', e.amount !== null ? '฿' + money(e.amount) : '—'));
      return card;
    }));
  }

  // ---------- แจ้งเตือนที่เพิ่มเอง (เก็บในเครื่อง) ----------
  const readReminders = () => readJSON(REMINDERS, [], Array.isArray)
    .filter((r) => r && typeof r === 'object' && typeof r.title === 'string');

  function renderReminders() {
    const items = readReminders();
    setText('reminder-count', `${STATIC_REMINDERS + items.length} รายการ`);
    $('custom-reminder-list').replaceChildren(...items.map((item, index) => {
      const card = el('div', 'bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-sm flex items-center justify-between gap-2');
      const left = el('div', 'flex items-center gap-3 min-w-0');
      const badge = el('div', 'w-10 h-10 rounded-xl bg-emerald-50 text-brand-900 flex items-center justify-center shrink-0');
      badge.appendChild(icon('notifications', 'text-[20px]'));
      const text = el('div', 'min-w-0');
      text.appendChild(el('div', 'text-xs font-bold text-slate-900 truncate', item.title));
      const due = el('div', 'text-[11px] text-slate-500 flex items-center gap-1 mt-0.5');
      due.append(icon('calendar_today', 'text-[12px]'), document.createTextNode(` กำหนด: ${item.date ? thaiDate(item.date) : 'ยังไม่ระบุ'}`));
      text.appendChild(due);
      left.append(badge, text);
      const right = el('div', 'flex items-center gap-2 shrink-0');
      const amountBox = el('div', 'text-right');
      amountBox.appendChild(el('div', 'text-xs font-bold text-slate-900', '฿' + money(item.amount, 0)));
      amountBox.appendChild(el('span', 'text-[10px] font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md', 'รอชำระ'));
      const del = el('button', 'w-7 h-7 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center');
      del.type = 'button';
      del.setAttribute('aria-label', `ลบ ${item.title}`);
      del.appendChild(icon('close', 'text-[16px]'));
      del.addEventListener('click', () => {
        if (!confirm(`ลบแจ้งเตือน "${item.title}"?`)) return;
        const all = readReminders();
        all.splice(index, 1);
        writeJSON(REMINDERS, all);
        renderReminders();
      });
      right.append(amountBox, del);
      card.append(left, right);
      return card;
    }));
  }

  function setupModal() {
    const modal = $('reminder-modal');
    const close = () => { modal.classList.add('hidden'); $('reminder-form').reset(); };
    $('open-reminder-modal').addEventListener('click', () => { modal.classList.remove('hidden'); $('new-rem-title').focus(); });
    $('cancel-rem-btn').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.classList.contains('hidden')) close(); });
    $('reminder-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = $('new-rem-title').value.trim();
      const date = $('new-rem-date').value;
      const amountRaw = $('new-rem-amount').value.trim();
      const amount = amountRaw === '' ? 0 : Number(amountRaw);
      if (!title) return toast('กรุณาใส่ชื่องานครับ', 'error');
      if (!Number.isFinite(amount) || amount < 0 || amount > 10000000) return toast('ยอดเงินไม่ถูกต้อง', 'error');
      const all = readReminders();
      all.push({ title: title.slice(0, 100), date, amount });
      if (!writeJSON(REMINDERS, all)) return toast('บันทึกในเครื่องไม่สำเร็จ', 'error');
      close();
      renderReminders();
      toast('เพิ่มแจ้งเตือนแล้ว');
    });
  }

  function renderAll(history) {
    renderBanner(history);
    renderChart(history);
    renderMeterLog(history);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    setupModal();
    renderReminders();
    renderAll(meter.history());
    const { history } = await meter.sync();
    renderAll(history);
  });
})();
