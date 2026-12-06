// จดมิเตอร์ค่าไฟ: ตรวจค่า → ส่งขึ้นชีตให้สำเร็จก่อน → แล้วค่อยแจ้งว่าบันทึกแล้ว
(function () {
  'use strict';
  const { $, setText, settings, meter, monthKey, monthLabel, monthLong, thaiDate, isoDate, api, toast, setBusy } = BD;

  const MAX_UNITS_WITHOUT_CONFIRM = 3000;
  let prev = null; // รายการมิเตอร์ครั้งก่อน

  function refreshContext(history) {
    const now = new Date();
    const key = monthKey(now);
    prev = meter.previousReading(history, key);
    const current = meter.entryForMonth(history, key);

    setText('billing-month', monthLong(now));
    setText('billing-status', current ? 'จดแล้ว (แก้ไขได้)' : 'ปัจจุบัน');
    setText('prev-label', prev ? `เลขมิเตอร์ครั้งก่อน (${monthLabel(prev.date)})` : 'เลขมิเตอร์ครั้งก่อน');
    setText('prev-value', prev ? prev.meterValue.toLocaleString('en-US') : '—');

    const input = $('meter-value');
    input.placeholder = prev ? String(prev.meterValue) : '0';
    if (current && !input.value) {
      input.value = current.meterValue;
      if (current.amount !== null && !$('bill-amount').value) $('bill-amount').value = current.amount;
    }
    calculate();
  }

  function calculate() {
    const value = Number($('meter-value').value);
    if (!$('meter-value').value || !Number.isFinite(value) || !prev) {
      setText('calc-units', '—');
      return;
    }
    const units = Math.round(value) - prev.meterValue;
    setText('calc-units', units < 0 ? 'น้อยกว่าครั้งก่อน' : `+${units.toLocaleString('en-US')} หน่วย`);
  }

  function readForm() {
    const raw = $('meter-value').value.trim();
    const value = Number(raw);
    if (!raw || !Number.isFinite(value) || value < 0 || value > 9999999) {
      return { error: 'กรุณากรอกเลขมิเตอร์ให้ถูกต้องครับ' };
    }
    const meterValue = Math.round(value);
    if (prev && meterValue < prev.meterValue) {
      return { error: `เลขมิเตอร์ต้องไม่น้อยกว่าครั้งก่อน (${prev.meterValue.toLocaleString('en-US')})` };
    }
    const amountRaw = $('bill-amount').value.trim();
    const amount = amountRaw === '' ? null : Number(amountRaw);
    if (amount !== null && (!Number.isFinite(amount) || amount < 0 || amount > 1000000)) {
      return { error: 'ยอดเงินค่าไฟต้องเป็นตัวเลข 0 ถึง 1,000,000 บาท' };
    }
    const units = prev ? meterValue - prev.meterValue : 0;
    return { meterValue, amount, units };
  }

  function showPopup(title, text) {
    setText('popup-title', title);
    setText('popup-message', text);
    $('success-popup').classList.remove('hidden');
    $('close-popup-btn').focus();
  }

  async function save() {
    const form = readForm();
    if (form.error) return toast(form.error, 'error', 4500);
    if (form.units > MAX_UNITS_WITHOUT_CONFIRM && !confirm(`รอบนี้ใช้ไฟ ${form.units.toLocaleString('en-US')} หน่วย ซึ่งสูงผิดปกติ ยืนยันว่าเลขถูกต้อง?`)) return;

    const today = new Date();
    const entry = { date: isoDate(today), dateStr: thaiDate(today), meterValue: form.meterValue, amount: form.amount };
    const btn = $('save-btn');
    setBusy(btn, true);
    try {
      await api.post({ type: 'meter', date: entry.date, dateStr: entry.dateStr, meterValue: entry.meterValue, amount: entry.amount === null ? '' : entry.amount });
      meter.save(Object.assign({}, entry, { pending: false }));
      showPopup('บันทึกสำเร็จ!', 'ข้อมูลมิเตอร์และยอดเงินถูกบันทึกลง Google Sheets เรียบร้อยแล้ว');
    } catch (err) {
      if (err.code === 'network') {
        // ออฟไลน์: เก็บไว้ในเครื่องก่อน แล้วส่งอัตโนมัติเมื่อเปิดแอปตอนออนไลน์
        meter.save(Object.assign({}, entry, { pending: true }));
        showPopup('บันทึกไว้ในเครื่องแล้ว', 'ตอนนี้ส่งขึ้น Google Sheets ไม่ได้ แอปจะส่งให้อัตโนมัติเมื่อกลับมาออนไลน์');
      } else {
        toast('บันทึกไม่สำเร็จ: ' + api.message(err), 'error', 6000);
      }
    } finally {
      setBusy(btn, false);
    }
  }

  // ---------- สแกน QR / บาร์โค้ดบิล กฟภ. ----------
  // ถอดยอดเงินจาก Thai QR Payment (Tag 54) หรือบาร์โค้ดมาตรฐาน ธปท. (|TaxID\rRef1\rRef2\rสตางค์)
  function parsePEABillAmount(text) {
    const clean = String(text).trim();
    if (clean.startsWith('000201')) {
      let i = 0;
      while (i < clean.length - 4) {
        const tag = clean.substring(i, i + 2);
        const len = parseInt(clean.substring(i + 2, i + 4), 10);
        if (Number.isNaN(len)) break;
        const val = clean.substring(i + 4, i + 4 + len);
        if (tag === '54') {
          const amount = parseFloat(val);
          if (Number.isFinite(amount) && amount > 0 && amount <= 1000000) return amount.toFixed(2);
        }
        i += 4 + len;
      }
    }
    if (clean.startsWith('|')) {
      const parts = clean.split(/[\r\n]+/).filter((p) => p.length > 0);
      if (parts.length >= 4) {
        const satang = parseInt(parts[3].replace(/[^0-9]/g, ''), 10);
        if (Number.isFinite(satang) && satang > 0 && satang <= 100000000) return (satang / 100).toFixed(2);
      }
    }
    return null;
  }

  let scanner = null;
  let scanning = false;

  async function stopCamera() {
    if (scanner && scanning) {
      try { await scanner.stop(); scanner.clear(); } catch (e) { /* ignore */ }
    }
    scanning = false;
    $('camera-section').classList.add('hidden');
    $('open-cam-btn').classList.remove('hidden');
  }

  async function startCamera() {
    if (typeof window.Html5Qrcode === 'undefined') return toast('โหลดตัวสแกนไม่สำเร็จ', 'error');
    $('open-cam-btn').classList.add('hidden');
    $('camera-section').classList.remove('hidden');
    if (!scanner) {
      scanner = new Html5Qrcode('reader', {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE, Html5QrcodeSupportedFormats.CODE_128],
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
    }
    try {
      scanning = true;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 15, qrbox: { width: 270, height: 150 } },
        async (decodedText) => {
          await stopCamera();
          if (navigator.vibrate) navigator.vibrate(200);
          const amount = parsePEABillAmount(decodedText);
          if (amount) {
            $('bill-amount').value = amount;
            toast(`สแกนบิลสำเร็จ! ยอดชำระ ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2 })} บาท ตรวจยอดกับบิลอีกครั้งนะครับ`, 'ok', 5000);
          } else {
            // ไม่แสดงข้อความดิบจาก QR เพื่อกันข้อความหลอกลวงที่ฝังมากับรหัส
            toast('สแกนติดแล้ว แต่ไม่พบยอดเงินในรหัสนี้ ลองสแกนอีกจุดหรือพิมพ์ยอดเองครับ', 'warn', 5000);
          }
        },
        () => { /* ระหว่างเล็งหากรอบ */ }
      );
    } catch (e) {
      scanning = false;
      $('camera-section').classList.add('hidden');
      $('open-cam-btn').classList.remove('hidden');
      toast('ไม่สามารถเปิดกล้องได้ กรุณาตรวจสอบสิทธิ์การใช้งานกล้องครับ', 'error', 5000);
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const s = settings();
    setText('house-subtitle', `${s.houseName ? s.houseName + ' • ' : ''}กฟภ. / กฟน.`);
    $('meter-value').addEventListener('input', calculate);
    $('save-btn').addEventListener('click', save);
    $('close-popup-btn').addEventListener('click', () => { window.location.href = 'manage-home.html'; });
    $('open-cam-btn').addEventListener('click', startCamera);
    $('close-cam-btn').addEventListener('click', stopCamera);

    refreshContext(meter.history());
    const { history, sent } = await meter.sync();
    if (sent) toast(`ส่งข้อมูลมิเตอร์ที่ค้างไว้ขึ้นชีตแล้ว ${sent} รายการ`);
    refreshContext(history);
  });

  window.BD_parsePEABillAmount = parsePEABillAmount; // ให้ทดสอบได้
})();
