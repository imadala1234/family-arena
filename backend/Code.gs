/**
 * Family Arena — family sync server (Google Apps Script + Google Sheets)
 *
 * Stores every piece of game data as one row: key | JSON value | updated (ms).
 * The app polls for rows changed since its last sync and sends its own changes.
 * Only people who know the FAMILY_CODE can read or write.
 *
 * Setup (see README.md):
 *  1. Create a Google Sheet, open Extensions > Apps Script, paste this file.
 *  2. Project Settings > Script properties > add FAMILY_CODE (e.g. MADALA-2026).
 *  3. Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
 */
const SHEET = 'kv';

function sheet_() {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET);
    s.getRange('A:B').setNumberFormat('@'); // keep keys and JSON as plain text
    s.appendRow(['key', 'value', 'updated']);
    s.setFrozenRows(1);
  }
  return s;
}

function codeOk_(code) {
  const want = PropertiesService.getScriptProperties().getProperty('FAMILY_CODE');
  return !!want && String(code || '').trim().toUpperCase() === String(want).trim().toUpperCase();
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function readAll_(s) {
  const n = s.getLastRow();
  return n > 1 ? s.getRange(2, 1, n - 1, 3).getValues() : [];
}

/** GET ?a=since&t=<ms>&code=<family code>  → rows changed after t */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!codeOk_(p.code)) return out_({ err: 'code' });
  if (p.a !== 'since') return out_({ ok: 1 });
  const t = Number(p.t) || 0;
  const cache = CacheService.getScriptCache();
  const max = Number(cache.get('max')) || 0;
  if (t > 0 && max && t >= max) return out_({ rows: [], max: t }); // nothing new: skip reading the sheet
  const rows = [];
  let top = t;
  readAll_(sheet_()).forEach(function (r) {
    const u = Number(r[2]) || 0;
    if (u > t) {
      let v = null;
      if (r[1] !== '') { try { v = JSON.parse(r[1]); } catch (x) { v = null; } }
      rows.push([String(r[0]), v, u]);
      if (u > top) top = u;
    }
  });
  if (top > max) cache.put('max', String(top), 21600);
  return out_({ rows: rows, max: top });
}

/** POST {code, ops:[{k, v, ifT?}]}  (sent as text/plain to avoid CORS preflight) */
function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (x) { return out_({ err: 'bad' }); }
  if (!codeOk_(b.code)) return out_({ err: 'code' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const s = sheet_();
    const data = readAll_(s);
    const idx = {};
    data.forEach(function (r, i) { idx[r[0]] = i; });
    let now = Date.now();
    const cache = CacheService.getScriptCache();
    now = Math.max(now, (Number(cache.get('max')) || 0) + 1);
    const ok = [], rej = [], added = [], addedIdx = {};
    let changed = false;
    (b.ops || []).slice(0, 200).forEach(function (op) {
      if (typeof op.k !== 'string' || !op.k || op.k.length > 200) return;
      const val = op.v == null ? '' : JSON.stringify(op.v);
      if (val.length > 45000) { rej.push(op.k); return; }
      const i = idx[op.k], j = addedIdx[op.k];
      const cur = j != null ? added[j][2] : i == null ? 0 : (Number(data[i][2]) || 0);
      if (op.ifT != null && cur !== (Number(op.ifT) || 0)) { rej.push(op.k); return; } // someone changed it first
      const t = now++;
      if (j != null) { added[j][1] = val; added[j][2] = t; }
      else if (i == null) { addedIdx[op.k] = added.push([op.k, val, t]) - 1; }
      else { data[i][1] = val; data[i][2] = t; changed = true; }
      ok.push([op.k, t]);
    });
    if (changed && data.length) s.getRange(2, 1, data.length, 3).setValues(data);
    if (added.length) s.getRange(s.getLastRow() + 1, 1, added.length, 3).setValues(added);
    if (ok.length) cache.put('max', String(now - 1), 21600);
    return out_({ ok: ok, rej: rej });
  } finally {
    lock.releaseLock();
  }
}
