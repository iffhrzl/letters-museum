/**
 * The Museum of Love Letters: letters wall.
 *
 * Paste this into Extensions > Apps Script in the "letters wall" sheet, then
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * After any later change, use Deploy > Manage deployments > Edit > New version.
 *
 * The sheet has one tab named "letters" with these columns:
 * A id | B created | C letter | D paper | E font | F ink | G spacing | H reports | I hidden | J orientation
 */

var TAB = "letters";
var MAX_LENGTH = 49000;       // characters in one letter (a Google Sheets cell holds at most 50,000)
var MAX_ROWS = 5000;          // stop accepting letters past this many rows
var MAX_POSTS_PER_MINUTE = 10; // for the whole site, not per visitor
var REPORTS_TO_HIDE = 3;      // a letter with this many reports leaves the wall
var WALL_SIZE = 60;           // newest letters sent to the page
var CACHE_SECONDS = 60;

var PAPERS = ["cream", "white", "blush", "aged", "lined"];
var FONTS = ["typer", "syne", "space", "hand", "script", "sans", "pica", "typerzh", "marker", "lubri", "mashan", "playpen", "cprime"];
var INKS = ["ink", "rose", "blue", "sepia", "green"];
var ORIENTATIONS = ["portrait", "landscape"];

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB);
  if (!s) throw new Error('No tab named "' + TAB + '"');
  return s;
}

/** Reading the wall: GET .../exec  (or ?action=list) */
function doGet(e) {
  try {
    var cache = CacheService.getScriptCache();
    var hit = cache.get("wall");
    if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);

    var s = sheet_();
    var last = s.getLastRow();
    var letters = [];
    if (last >= 2) {
      var rows = s.getRange(2, 1, last - 1, 10).getValues();
      for (var i = rows.length - 1; i >= 0 && letters.length < WALL_SIZE; i--) {
        var r = rows[i];
        if (!r[0] || !r[2]) continue;
        if (String(r[8]).toLowerCase() === "yes") continue;
        if (Number(r[7]) >= REPORTS_TO_HIDE) continue;
        letters.push({
          id: String(r[0]), created: String(r[1]), text: String(r[2]),
          paper: String(r[3]), font: String(r[4]), ink: String(r[5]), spacing: Number(r[6]) || 0,
          orientation: String(r[9]) === "landscape" ? "landscape" : "portrait"
        });
      }
    }
    var out = JSON.stringify({ ok: true, letters: letters });
    if (out.length < 90000) cache.put("wall", out, CACHE_SECONDS);
    return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return json_({ ok: false, error: "Could not read the wall." });
  }
}

/** Posting and reporting: POST with a JSON body sent as text/plain. */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = JSON.parse(e.postData.contents);
    if (!lock.tryLock(10000)) return json_({ ok: false, error: "Busy. Please try again." });
    if (body.action === "report") return report_(body);
    return post_(body);
  } catch (err) {
    return json_({ ok: false, error: "That did not work. Please try again." });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function clean_(text) {
  var t = String(text == null ? "" : text)
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{4,}/g, "\n\n\n")
    .replace(/\s+$/, "");
  // A letter starting with = + - @ could be read as a formula by the sheet. A leading space prevents that.
  if (/^[=+\-@\t]/.test(t)) t = " " + t;
  return t;
}

function pick_(value, allowed) {
  value = String(value);
  return allowed.indexOf(value) === -1 ? allowed[0] : value;
}

function post_(body) {
  var text = clean_(body.text);
  if (!text.trim()) return json_({ ok: false, error: "Write something first." });
  if (text.length > MAX_LENGTH) return json_({ ok: false, error: "That letter is too long." });

  var cache = CacheService.getScriptCache();
  var now = Date.now();
  var recent = JSON.parse(cache.get("recent") || "[]").filter(function (t) { return now - t < 60000; });
  if (recent.length >= MAX_POSTS_PER_MINUTE) return json_({ ok: false, error: "The wall is busy. Please try again in a minute." });

  var s = sheet_();
  if (s.getLastRow() > MAX_ROWS) return json_({ ok: false, error: "The wall is full for now." });

  var spacing = Number(body.spacing);
  if (spacing !== 0 && spacing !== 1 && spacing !== 2) spacing = 0;
  var id = Utilities.getUuid().replace(/-/g, "").slice(0, 8);
  var row = s.getLastRow() + 1;
  var range = s.getRange(row, 1, 1, 10);
  range.setNumberFormat("@");                 // keep everything as plain text
  range.setValues([[id, new Date(now).toISOString(), text, pick_(body.paper, PAPERS), pick_(body.font, FONTS), pick_(body.ink, INKS), String(spacing), 0, "", pick_(body.orientation, ORIENTATIONS)]]);
  s.getRange(row, 8).setNumberFormat("0");

  recent.push(now);
  cache.put("recent", JSON.stringify(recent), 120);
  cache.remove("wall");
  return json_({ ok: true, id: id });
}

function report_(body) {
  var id = String(body.id || "");
  if (!/^[0-9a-f]{8}$/.test(id)) return json_({ ok: false, error: "Unknown letter." });
  var s = sheet_();
  var last = s.getLastRow();
  if (last < 2) return json_({ ok: false, error: "Unknown letter." });
  var ids = s.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) {
      var cell = s.getRange(i + 2, 8);
      cell.setValue((Number(cell.getValue()) || 0) + 1);
      CacheService.getScriptCache().remove("wall");
      return json_({ ok: true });
    }
  }
  return json_({ ok: false, error: "Unknown letter." });
}
