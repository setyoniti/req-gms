// Script Properties: SECRET = nilai APPS_SCRIPT_SECRET
const SHEETS = {
  Soal: ['id','kode','bagian','nomor','teks','a','b','c','d','kunci','mendekati'],
  Sesi: ['id','kode','tanggal','nama','hp','mulai','status','jawaban','skor','benar','total','detail','selesai'],
  Interview: ['id','sourceDate','tanggal','nama','hp','kpPersen','anBenar','anTotal','raBenar','raTotal','gePoin','melamarJabatan','komunikasi','usia','softskill','hardskill','motivasi','pengalaman','referensi','riwayatKesehatan','kesimpulan','catatan','interviewer','updated']
};
function sheet_(n) {
  if (!SHEETS[n]) throw new Error('Sheet tidak diizinkan');
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(n);
  if (!s) { s = ss.insertSheet(n); s.appendRow(SHEETS[n]); }
  return s;
}
function rows_(n) {
  const v = sheet_(n).getDataRange().getDisplayValues(), h = v.shift();
  return v.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
function rowsFiltered_(n, filters) {
  const s = sheet_(n), lastRow = s.getLastRow(), headers = s.getRange(1, 1, 1, SHEETS[n].length).getDisplayValues()[0];
  const criteria = Object.entries(filters || {}).filter(([key, value]) => headers.indexOf(key) >= 0 && value != null && String(value) !== '');
  if (!criteria.length) return rows_(n);
  if (lastRow < 2) return [];
  const preferred = ['id', 'hp', 'tanggal', 'kode'];
  const priority = key => {
    const index = preferred.indexOf(key);
    return index < 0 ? preferred.length : index;
  };
  const selected = criteria.slice().sort((a, b) => priority(a[0]) - priority(b[0]))[0];
  const column = headers.indexOf(selected[0]) + 1;
  const matches = s.getRange(2, column, lastRow - 1, 1)
    .createTextFinder(String(selected[1])).matchEntireCell(true).findAll();
  if (!matches.length) return [];
  const rowNumbers = [...new Set(matches.map(match => match.getRow()))].sort((a, b) => a - b);
  const ranges = [];
  rowNumbers.forEach(row => {
    const previous = ranges[ranges.length - 1];
    if (previous && previous.end + 1 === row) previous.end = row;
    else ranges.push({ start: row, end: row });
  });
  const rows = [];
  ranges.forEach(range => {
    const values = s.getRange(range.start, 1, range.end - range.start + 1, SHEETS[n].length).getDisplayValues();
    values.forEach(value => rows.push(Object.fromEntries(headers.map((key, index) => [key, value[index]]))));
  });
  return rows.filter(row => criteria.every(([key, value]) => row[key] === String(value)));
}
function rowById_(n, id) {
  const s = sheet_(n), lastRow = s.getLastRow();
  if (lastRow < 2) return null;
  const match = s.getRange(2, 1, lastRow - 1, 1)
    .createTextFinder(String(id)).matchEntireCell(true).findNext();
  if (!match) return null;
  const headers = s.getRange(1, 1, 1, SHEETS[n].length).getDisplayValues()[0];
  const values = s.getRange(match.getRow(), 1, 1, SHEETS[n].length).getDisplayValues()[0];
  return {
    rowNumber: match.getRow(),
    row: Object.fromEntries(headers.map((key, index) => [key, values[index]]))
  };
}
const cells_ = (n, o) => SHEETS[n].map(k => {
  const v = String(o[k] == null ? '' : o[k]);
  return v.charAt(0) === '=' ? "'" + v : v;
});
function activeAccessCode_() {
  const p = PropertiesService.getScriptProperties();
  const code = p.getProperty('ACCESS_CODE') || '';
  const expiresAt = Number(p.getProperty('ACCESS_CODE_EXPIRES_AT') || 0);
  return code && Date.now() < expiresAt ? { code, expiresAt } : null;
}
function write_(n, start, list) {
  if (list.length) sheet_(n).getRange(start, 1, list.length, SHEETS[n].length)
    .setNumberFormat('@').setValues(list.map(o => cells_(n, o)));
}
function doPost(e) {
  const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  const lock = LockService.getScriptLock();
  let locked = false;
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.secret !== PropertiesService.getScriptProperties().getProperty('SECRET')) return out({ error: 'Akses ditolak' });
    if (q.action === 'validateAccessCode') {
      const current = activeAccessCode_();
      return out({ data: { valid: !!current && String(q.code || '') === current.code } });
    }
    if (q.action === 'list') {
      if (q.sheet === 'Soal') {
        lock.waitLock(20000);
        locked = true;
      }
      return out({ data: rows_(q.sheet) });
    }
    if (q.action === 'listMany') {
      if ((q.sheets || []).indexOf('Soal') >= 0) {
        lock.waitLock(20000);
        locked = true;
      }
      const data = {};
      (q.sheets || []).forEach(n => {
        if (!SHEETS[n]) throw new Error('Sheet tidak diizinkan');
        data[n] = rowsFiltered_(n, q.filters && q.filters[n]);
      });
      return out({ data });
    }
    lock.waitLock(20000);
    locked = true;
    if (q.action === 'generateAccessCode') {
      const serverNow = Date.now();
      const code = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
      const expiresAt = serverNow + 60000;
      PropertiesService.getScriptProperties().setProperties({
        ACCESS_CODE: code,
        ACCESS_CODE_EXPIRES_AT: String(expiresAt)
      });
      return out({ data: { code, expiresAt, serverNow } });
    }
    let data;
    if (q.action === 'upsert' || q.action === 'answers') {
      if (!SHEETS[q.sheet]) throw new Error('Sheet tidak diizinkan');
      const existing = rowById_(q.sheet, q.row.id);
      let row = Object.assign({}, existing ? existing.row : {}, q.row);
      if (q.action === 'answers') {
        if (!existing || existing.row.status !== 'BERJALAN') return out({ error: 'Sesi sudah selesai' });
        row.jawaban = JSON.stringify(Object.assign(JSON.parse(existing.row.jawaban || '{}'), q.row.jawaban));
      }
      write_(q.sheet, existing ? existing.rowNumber : sheet_(q.sheet).getLastRow() + 1, [row]);
      data = row;
    } else if (q.action === 'replaceTest') {
      if (!SHEETS[q.sheet]) throw new Error('Sheet tidak diizinkan');
      const all = rows_(q.sheet);
      const keep = all.filter(r => r.kode !== q.kode).concat(q.rows);
      const s = sheet_(q.sheet);
      if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, SHEETS[q.sheet].length).clearContent();
      write_(q.sheet, 2, keep);
      data = keep.length;
    } else throw new Error('Action tidak diizinkan');
    return out({ data });
  } catch (err) { return out({ error: String(err) }); }
  finally { if (locked) lock.releaseLock(); }
}
