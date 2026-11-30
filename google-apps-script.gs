/**
 * Google Apps Script — WARLORD Early Access -> Google Sheets Receiver
 *
 * SETUP INSTRUCTIONS:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Delete any default code and paste this entire file.
 * 3. (Optional) To force a specific Google Sheet, paste its ID from the URL
 *    https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit into SPREADSHEET_ID below.
 * 4. Click "Deploy" -> "New deployment" (or "Manage deployments" -> Edit -> "New version")
 *    -> Type: "Web app" | Execute as: "Me" | Who has access: "Anyone".
 * 5. Paste the /exec URL into CONFIG.googleSheetWebAppUrl inside app.js.
 */

const SPREADSHEET_ID = "";
// Leave empty ("") to write directly into the first tab (e.g. Sheet1), or set a tab name like "EarlyAccess".
const TARGET_SHEET_NAME = "";

const HEADERS = [
  "Submitted At (UTC)",
  "Pilot ID",
  "X Handle",
  "Contact (Discord / Email)",
  "Follow X",
  "Retweet X",
  "Like X",
  "Quote Tweet URL",
  "EVM Wallet",
];

function getSpreadsheet_() {
  if (SPREADSHEET_ID && SPREADSHEET_ID.trim()) {
    return SpreadsheetApp.openById(SPREADSHEET_ID.trim());
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error("No active spreadsheet found. Set SPREADSHEET_ID in Code.gs.");
  }
  return active;
}

function getTargetSheet_() {
  const ss = getSpreadsheet_();
  let sheet = null;
  if (TARGET_SHEET_NAME && TARGET_SHEET_NAME.trim()) {
    sheet = ss.getSheetByName(TARGET_SHEET_NAME.trim());
    if (!sheet) {
      sheet = ss.insertSheet(TARGET_SHEET_NAME.trim());
    }
  } else {
    sheet = ss.getSheets()[0];
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet() {
  const ss = getSpreadsheet_();
  const sheet = getTargetSheet_();
  return jsonResponse_({
    ok: true,
    service: "WARLORD Early Access Google Sheets Endpoint",
    spreadsheetUrl: ss.getUrl(),
    sheetTab: sheet.getName(),
    rowCount: sheet.getLastRow(),
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(rawBody);

    const ticketId = String(data.ticketId || "").trim();
    const xHandle = String(data.xHandle || "").trim();
    const contact = String(data.contact || "").trim();
    const quoteUrl = String(data.quoteUrl || "").trim();
    const evmWallet = String(data.evmWallet || "").trim();
    const submittedAt = String(data.submittedAt || new Date().toISOString()).trim();

    if (!xHandle || !contact || !quoteUrl || !/^0x[a-fA-F0-9]{40}$/.test(evmWallet)) {
      return jsonResponse_({
        ok: false,
        error: "Invalid submission fields or EVM wallet format.",
      });
    }

    const sheet = getTargetSheet_();
    const lastRow = sheet.getLastRow();

    // Prevent duplicate EVM wallet submissions (column 9 = EVM Wallet)
    if (lastRow > 1) {
      const existingWallets = sheet.getRange(2, 9, lastRow - 1, 1).getValues();
      const targetLower = evmWallet.toLowerCase();
      const duplicate = existingWallets.some(
        (row) => String(row[0] || "").trim().toLowerCase() === targetLower
      );
      if (duplicate) {
        return jsonResponse_({
          ok: false,
          error: "This EVM wallet is already registered for Early Access.",
        });
      }
    }

    sheet.appendRow([
      submittedAt,
      ticketId,
      xHandle,
      contact,
      data.followVerified ? "VERIFIED" : "PENDING",
      data.retweetVerified ? "VERIFIED" : "PENDING",
      data.likeVerified ? "VERIFIED" : "PENDING",
      quoteUrl,
      evmWallet,
    ]);

    SpreadsheetApp.flush();

    return jsonResponse_({
      ok: true,
      ticketId: ticketId,
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : "Failed to write row to Google Sheet.",
    });
  } finally {
    lock.releaseLock();
  }
}
