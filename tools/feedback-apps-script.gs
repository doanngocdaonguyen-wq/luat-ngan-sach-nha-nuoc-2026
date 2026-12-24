// Google Apps Script for the feedback form of the Luật Ngân sách nhà nước 2026 site.
// 1. Open your Google Sheet -> Extensions -> Apps Script, delete the sample code, paste this file.
// 2. Deploy -> New deployment -> type "Web app" -> Execute as: Me -> Who has access: Anyone -> Deploy.
// 3. Copy the Web app URL (ends with /exec) and send it to Claude; it goes into FEEDBACK_ENDPOINT in js/app.js.
// Every submission becomes one row: time, type, message, visitor name, contact email, language, page, browser.

var HEADERS = ['Thời gian', 'Loại', 'Nội dung', 'Tên người gửi', 'Email liên hệ', 'Ngôn ngữ', 'Trang', 'Trình duyệt'];

function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  var d = {};
  try { d = JSON.parse(e.postData.contents); } catch (err) { d = { message: e.postData ? e.postData.contents : '' }; }
  var types = { gopy: 'Góp ý', loi: 'Báo lỗi', khieunai: 'Khiếu nại', khac: 'Khác' };
  sheet.appendRow([
    new Date(), types[d.type] || d.type || '', String(d.message || '').slice(0, 5000), String(d.name || ''), String(d.email || ''),
    String(d.lang || ''), String(d.page || ''), String(d.ua || ''),
  ]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput('Feedback endpoint is running.');
}
