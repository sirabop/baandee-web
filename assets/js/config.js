/*
 * ค่าเริ่มต้นของแอป: แก้ที่ไฟล์นี้ที่เดียว ทุกหน้าใช้ร่วมกัน
 * ค่าที่ผู้ใช้กรอกในหน้า "ตั้งค่า" จะเก็บไว้ในเครื่องและทับค่าในไฟล์นี้
 *
 * หมายเหตุความเป็นส่วนตัว: repo นี้เป็นสาธารณะ ค่าในไฟล์นี้ใครก็เห็นได้
 * ถ้าไม่อยากให้ชื่อหรือยอดเงินอยู่บน GitHub ให้ลบค่าตรงนี้ออก (ใส่ '' หรือ 0)
 * แล้วกรอกในหน้าตั้งค่าบนเครื่องแทน
 * ห้ามใส่ API token ในไฟล์นี้เด็ดขาด ให้กรอกในหน้าตั้งค่าเท่านั้น
 */
window.BAANDEE_CONFIG = {
  // URL ของ Google Apps Script web app (ใช้งานได้เมื่อมี API token ที่ถูกต้องเท่านั้น)
  scriptUrl: 'https://script.google.com/macros/s/AKfycbxaDqrGGz00iNpS1CMLwNC8mWMEXMybOsO4ryUh0awm1x0bQYwoIZmAqDRo4A7MhkgSMw/exec',

  ownerName: 'คุณสิรภพ',
  houseName: 'บ้านสุขใจ',

  // รายจ่ายคงที่ต่อเดือน (บาท)
  commonFee: 3200,
  mortgage: 16894,

  // ต้องจดมิเตอร์ก่อนวันที่เท่าไรของเดือน
  meterDueDay: 28,

  // ประวัติค่าไฟเริ่มต้น ใช้แสดงกราฟจนกว่าจะมีข้อมูลจริงจาก Google Sheets
  // date = yyyy-mm-dd (ค.ศ.), meterValue = เลขมิเตอร์ (null ถ้าไม่ทราบ), amount = ยอดบิล (บาท)
  meterSeed: [
    { date: '2026-05-15', meterValue: null, amount: 1752 },
    { date: '2026-06-15', meterValue: null, amount: 1780 },
    { date: '2026-07-15', meterValue: null, amount: 1671 },
    { date: '2026-08-15', meterValue: 9793, amount: 1723 },
    { date: '2026-09-14', meterValue: 10152, amount: 1438.17 },
    { date: '2026-10-15', meterValue: 10275, amount: 1236 },
  ],
};
