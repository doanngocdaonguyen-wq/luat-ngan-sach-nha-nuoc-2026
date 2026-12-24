// Google Apps Script for the feedback form of the Luật Ngân sách nhà nước 2026 site.
// Paste into the Apps Script of the Google Sheet, save, then Deploy -> Manage deployments -> pencil -> Version: New version -> Deploy.
// Every submission becomes one row in the sheet and one email to NOTIFY_EMAIL.

var HEADERS = ['ID', 'Time', 'Type', 'Message', 'Sender name', 'Contact email', 'Language', 'Page', 'Browser', 'Solved?'];
var TYPES = { gopy: 'Suggestion', loi: 'Bug report', khieunai: 'Complaint', khac: 'Other' };
var NOTIFY_EMAIL = 'doanngocdaonguyen@gmail.com'; // where the notification goes
var SENDER_NAME = 'Luật NSNN 2026 website';        // display name shown in the inbox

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

  // ID = COM1, COM2, ... (one more than the number of data rows already in the sheet)
  var id = 'COM' + sheet.getLastRow();
  sheet.appendRow([id, new Date(), type, message, name, email, lang, page, ua, false]);
  var row = sheet.getLastRow();
  sheet.getRange(row, HEADERS.length).insertCheckboxes(); // "Solved?" tick box, unticked

  try {
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      name: SENDER_NAME,
      replyTo: email || NOTIFY_EMAIL,
      subject: '[' + id + '] Website feedback: ' + type + (name ? ' from ' + name : ''),
      body: 'ID: ' + id + '\n' +
        'Type: ' + type + '\n' +
        'From: ' + (name || '(no name)') + '\n' +
        'Contact email: ' + (email || '(none)') + '\n' +
        'Page: ' + page + ' (' + lang + ')\n' +
        'Time: ' + new Date().toString() + '\n\n' +
        message + '\n\n' +
        'Sheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl()
    });
  } catch (err) {
    console.error('Mail failed: ' + err);
  }

  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput('Feedback endpoint is running.');
}

// Run once by hand (choose testMail next to "Chạy", click Chạy) to grant the email permission and get a test email.
function testMail() {
  MailApp.sendEmail({ to: NOTIFY_EMAIL, name: SENDER_NAME, subject: 'Test from feedback script', body: 'If you can read this, email works. Remaining daily quota: ' + MailApp.getRemainingDailyQuota() });
  console.log('Sent test email to ' + NOTIFY_EMAIL);
}
