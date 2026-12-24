// Google Apps Script for the feedback form of the Luật Ngân sách nhà nước 2026 site.
// 1. Open your Google Sheet -> Extensions (Tiện ích) -> Apps Script, delete the sample code, paste this file, save.
// 2. Deploy (Triển khai) -> New deployment -> type "Web app" -> Execute as: Me -> Who has access: Anyone -> Deploy.
//    After any later edit: Deploy -> Manage deployments -> pencil -> Version: New version -> Deploy (the URL stays the same).
// 3. The Web app URL (ends with /exec) goes into FEEDBACK_ENDPOINT in js/app.js.
// Every submission becomes one row and one email to the account that owns this script.

var HEADERS = ['Time', 'Type', 'Message', 'Sender name', 'Contact email', 'Language', 'Page', 'Browser'];
var TYPES = { gopy: 'Suggestion', loi: 'Bug report', khieunai: 'Complaint', khac: 'Other' };
var NOTIFY_EMAIL = 'doanngocdaonguyen@gmail.com'; // where the notification goes

function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  var d = {};
  try { d = JSON.parse(e.postData.contents); } catch (err) { d = { message: e.postData ? e.postData.contents : '' }; }
  var type = TYPES[d.type] || d.type || '';
  var message = String(d.message || '').slice(0, 5000);
  var name = String(d.name || '');
  var email = String(d.email || '');
  var lang = String(d.lang || '');
  var page = String(d.page || '');
  var ua = String(d.ua || '');

  sheet.appendRow([new Date(), type, message, name, email, lang, page, ua]);

  // Email notification
  try {
    MailApp.sendEmail(
      NOTIFY_EMAIL,
      'Website feedback: ' + type + (name ? ' from ' + name : ''),
      'Type: ' + type + '\n' +
      'From: ' + (name || '(no name)') + '\n' +
      'Contact email: ' + (email || '(none)') + '\n' +
      'Page: ' + page + ' (' + lang + ')\n' +
      'Time: ' + new Date().toString() + '\n\n' +
      message + '\n\n' +
      'Sheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl()
    );
  } catch (err) {
    // The row is already saved; the reason shows under "Các lần thực thi" in Apps Script.
    console.error('Mail failed: ' + err);
  }

  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput('Feedback endpoint is running.');
}

// Run this once by hand (choose testMail next to "Chạy", click Chạy) to grant the email permission and get a test email.
function testMail() {
  MailApp.sendEmail(NOTIFY_EMAIL, 'Test from feedback script', 'If you can read this, email works. Remaining daily quota: ' + MailApp.getRemainingDailyQuota());
  console.log('Sent test email to ' + NOTIFY_EMAIL);
}
