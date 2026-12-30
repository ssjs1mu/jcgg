/* JCGG Attendance - the Google part (script.google.com, in the owner's Google account).
   Keeps the attendance files in Google Drive > "JCGG Attendance": one small file a day, the selfies beside it, the staff list, the PC's sign of life.
   The restaurant PC may only save its day and read the staff list. Reading, approving and clearing need JCGG Suite's own key.
   Only fingerprints of the two keys are in this code. Drive access is limited to files this script made (drive.file, see appsscript.json). */
var PC_SHA = '__PC_SHA__', SUITE_SHA = '__SUITE_SHA__', ROOT = 'JCGG Attendance';
var P = PropertiesService.getScriptProperties();

/* Run once in the editor and allow it. */
function start() { folder([ROOT]); Logger.log('Ready. Now make the deployment.'); }

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sha(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function doGet() { return ContentService.createTextOutput('JCGG Attendance is working.'); }

function doPost(e) {
  var b;
  try { b = JSON.parse(e.postData.contents); } catch (x) { return out({err: 'bad request'}); }
  var h = sha(String(b.k || '')), who = h === PC_SHA ? 'pc' : h === SUITE_SHA ? 'suite' : '';
  if (!who) return out({err: 'wrong key'});
  if (b.op === 'hello') return out({ok: 1, who: who});
  var L = LockService.getScriptLock();
  try {
    L.waitLock(25000);
    return out((who === 'pc' ? pc : suite)(b));
  } catch (x) { return out({err: String(x.message || x).slice(0, 200)}); } finally { L.releaseLock(); }
}

/* ---- files: ids are remembered, so each call touches only what it needs ---- */
function made(name, parent, mime, text) {
  var m = {name: name, mimeType: mime, parents: parent ? [parent] : undefined};
  return (text === undefined ? Drive.Files.create(m) : Drive.Files.create(m, Utilities.newBlob(text, mime))).id;
}
function folder(path) {
  var k = 'f:' + path.join('/'), id = P.getProperty(k);
  if (id) return id;
  id = made(path[path.length - 1], path.length > 1 ? folder(path.slice(0, -1)) : null, 'application/vnd.google-apps.folder');
  P.setProperty(k, id);
  return id;
}
function save(key, path, o) {
  var t = JSON.stringify(o), id = P.getProperty('d:' + key);
  if (id) { try { Drive.Files.update({}, id, Utilities.newBlob(t, 'application/json')); return; } catch (x) { if (!/not found|404/i.test(String(x))) throw x; } }
  P.setProperty('d:' + key, made(key.replace(/^.*\//, '') + '.json', folder(path), 'application/json', t));
}
function read(key) {
  var id = P.getProperty('d:' + key);
  if (!id) return null;
  var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media', {headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()}, muteHttpExceptions: true});
  if (r.getResponseCode() === 404) return null;
  if (r.getResponseCode() !== 200) throw new Error('Drive ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}
var DAY = /^\d{4}-\d{2}-\d{2}$/;

function pc(b) {
  if (b.op !== 'day' || !DAY.test(b.d) || !b.data) return {err: 'not allowed'};
  var m = b.d.slice(0, 7);
  save('day/' + b.d, [ROOT, m], b.data);
  if (b.photos && Object.keys(b.photos).length) save('ph/' + b.d + ' selfies', [ROOT, m], b.photos);
  var v = JSON.parse(P.getProperty('ver') || '{}');
  v[b.d] = Date.now();
  P.setProperty('ver', JSON.stringify(v));
  if (b.st) P.setProperty('st', JSON.stringify(b.st).slice(0, 8500));
  return P.getProperty('sv') !== String(b.have) && P.getProperty('sv') ? {ok: 1, staff: read('staff')} : {ok: 1};
}

function suite(b) {
  var v = JSON.parse(P.getProperty('ver') || '{}');
  if (b.op === 'get') {                 // days changed since the Suite last read them
    var h = b.have || {}, D = {};
    Object.keys(v).sort().slice(-62).forEach(function (d) { if (h[d] !== v[d]) { var x = read('day/' + d); if (x) D[d] = {v: v[d], x: x}; } });
    return {ok: 1, days: D, all: Object.keys(v), st: JSON.parse(P.getProperty('st') || '{}'), sv: P.getProperty('sv') || '', now: Date.now()};
  }
  if (b.op === 'photos' && DAY.test(b.d)) return {ok: 1, photos: read('ph/' + b.d + ' selfies') || {}};
  if (b.op === 'staff' && b.data && b.data.v) { save('staff', [ROOT], b.data); P.setProperty('sv', String(b.data.v)); return {ok: 1}; }
  if (b.op === 'purge' && /^\d{4}-\d{2}$/.test(b.m)) {      // the month's folder goes to the Drive trash (kept there 30 days)
    var k = 'f:' + ROOT + '/' + b.m, id = P.getProperty(k), n = 0;
    if (id) Drive.Files.update({trashed: true}, id);
    P.deleteProperty(k);
    Object.keys(v).forEach(function (d) { if (d.slice(0, 7) === b.m) { delete v[d]; P.deleteProperty('d:day/' + d); P.deleteProperty('d:ph/' + d + ' selfies'); n++; } });
    P.setProperty('ver', JSON.stringify(v));
    return {ok: 1, n: n};
  }
  return {err: 'not allowed'};
}
