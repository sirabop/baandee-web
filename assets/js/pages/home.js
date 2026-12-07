// หน้าหลัก: สรุปรายจ่ายเดือนนี้ + สถานะการจดมิเตอร์
(function () {
  'use strict';
  const { $, setText, money, settings, meter, monthKey, monthShort } = BD;

  function render(history) {
    const s = settings();
    setText('owner-name', s.ownerName || 'ยินดีต้อนรับ');
    setText('house-name', s.houseName ? `(${s.houseName})` : '');
    setText('avatar-letter', (s.ownerName || 'B').replace(/^คุณ/, '').trim().charAt(0) || 'B');

    const now = new Date();
    const thisMonth = monthKey(now);
    const bill = meter.latestBill(history);
    const billAmount = bill ? bill.amount : 0;

    // 1. การ์ดสรุปรายจ่าย = ส่วนกลาง + งวดบ้าน + ค่าไฟล่าสุด
    const total = s.commonFee + s.mortgage + billAmount;
    const [intPart, decPart] = total.toFixed(2).split('.');
    setText('summary-total-int', '฿' + Number(intPart).toLocaleString('en-US'));
    setText('summary-total-dec', '.' + decPart);
    setText('summary-common-badge', '฿' + money(s.commonFee, 0));
    setText('summary-mortgage-badge', '฿' + money(s.mortgage, 0));
    const billText = bill ? '฿' + billAmount.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '฿—';
    setText('summary-elec-badge', billText);
    setText('card-elec-text', 'บิลไฟ ' + billText);

    // 2. จดมิเตอร์ของ "เดือนนี้" แล้วหรือยัง (เดิมเช็กแค่ว่าเคยจดหรือไม่)
    const current = meter.entryForMonth(history, thisMonth);
    let pendingCount = 1; // รายการต่อภาษีรถ (ยังเป็นข้อมูลตัวอย่าง)
    if (current) {
      setText('urgent-meter-title', current.meterValue !== null ? `จดมิเตอร์แล้ว (${current.meterValue.toLocaleString('en-US')} kWh)` : 'บันทึกค่าไฟเดือนนี้แล้ว');
      setText('urgent-meter-sub', current.pending
        ? 'บันทึกในเครื่องแล้ว รอส่งขึ้น Google Sheets'
        : `อัปเดตล่าสุดเมื่อ ${current.dateStr}`);
      const iconEl = $('urgent-meter-icon');
      iconEl.className = 'w-10 h-10 rounded-xl bg-secondary-fixed/60 text-primary flex items-center justify-center shrink-0';
      iconEl.replaceChildren(BD.icon(current.pending ? 'cloud_upload' : 'check_circle', 'text-[20px]'));
      const btn = $('urgent-meter-btn');
      btn.textContent = 'แก้ไข';
      btn.className = 'px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container transition-colors shrink-0 border border-surface-container-high';
    } else {
      pendingCount += 1;
      setText('urgent-meter-title', 'ยังไม่ได้จดมิเตอร์ค่าไฟ');
      setText('urgent-meter-sub', `รอบเดือนนี้ส่งตัวเลขก่อน ${s.meterDueDay} ${monthShort(now)}`);
    }
    setText('urgent-count', `${pendingCount} รายการค้าง`);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    render(meter.history());
    const { history } = await meter.sync();
    render(history);
  });
})();
