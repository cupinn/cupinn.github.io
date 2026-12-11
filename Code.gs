/**
 * Cupinn – nơi lưu kết quả cupping vào Google Sheet.
 * Cách cài: xem README.md, mục "Kết nối Google Sheet".
 */
const SHEET_NAME = 'Data';
const EVENTS_SHEET = 'Events';
const EVENT_COLS = ['createdAt','event','samples','active','passHash'];

/**
 * Mật khẩu quản trị (dùng để tạo sự kiện) KHÔNG ghi trong code.
 * Đặt trong Apps Script: Cài đặt dự án (bánh răng) → Thuộc tính tập lệnh
 * → Thêm thuộc tính: ADMIN_PASSWORD = mật khẩu của bạn.
 */
function adminPass_() {
  return PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD') || '';
}
function hash_(event, pass) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, event + '\u0001' + pass, Utilities.Charset.UTF_8);
  return Utilities.base64Encode(bytes);
}
const COLS = ['updatedAt','event','cupper','deviceId','code','name',
  'fragrance','aroma','flavor','aftertaste','acidity','sweetness','bitterness','body',
  'q_aftertaste','q_acidity','q_bitterness','q_body',
  'notes','defects','tastes','flavorNotes','match','comment'];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    // Lưu mọi ô dạng chữ để tên event như "12/2026" không bị đổi thành ngày.
    sh.getRange(1, 1, sh.getMaxRows(), COLS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function eventsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(EVENTS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(EVENTS_SHEET);
    sh.getRange(1, 1, sh.getMaxRows(), EVENT_COLS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, EVENT_COLS.length).setValues([EVENT_COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  if (sh.getLastColumn() < EVENT_COLS.length) {
    sh.getRange(1, 1, 1, EVENT_COLS.length).setValues([EVENT_COLS]).setFontWeight('bold');
  }
  return sh;
}

function eventRow_(name) {
  const values = eventsSheet_().getDataRange().getValues();
  for (let i = 1; i < values.length; i++) if (String(values[i][1]) === name) return values[i];
  return null;
}

function eventList_() {
  const values = eventsSheet_().getDataRange().getValues();
  values.shift();
  return values
    .filter(r => r[1] && String(r[3]).toUpperCase() !== 'FALSE')
    .map(r => ({ event: String(r[1]), samples: String(r[2] || '').split('|').filter(Boolean), createdAt: String(r[0]) }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function clean_(v, max) {
  return String(v == null ? '' : v).slice(0, max || 500);
}

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const sh = sheet_();
    const values = sh.getDataRange().getValues();
    const head = values.shift();
    const rows = values.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
    if (p.action === 'eventlist') {
      return json_({ ok: true, events: eventList_() });
    }
    if (p.action === 'events') {
      const seen = {};
      rows.forEach(r => {
        if (!r.event) return;
        const t = new Date(r.updatedAt).getTime() || 0;
        seen[r.event] = Math.max(seen[r.event] || 0, t);
      });
      eventList_().forEach(e => { const t = new Date(e.createdAt).getTime() || 0; seen[e.event] = Math.max(seen[e.event] || 0, t); });
      const events = Object.keys(seen).sort((a, b) => seen[b] - seen[a]);
      return json_({ ok: true, events });
    }
    return json_({ ok: true, msg: 'Cupinn API đang chạy' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const body = JSON.parse(e.postData.contents);
    if (body.action === 'results') {
      const name = clean_(body.event, 120).trim();
      const pass = String(body.password || '');
      const ev = eventRow_(name);
      const admin = adminPass_();
      const okPass = (admin && pass === admin) || (ev && ev[4] && hash_(name, pass) === String(ev[4]));
      if (!okPass) return json_({ ok: false, error: 'Sai mật khẩu sự kiện' });
      const values = sheet_().getDataRange().getValues();
      const head = values.shift();
      const rows = values.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])))
        .filter(r => r.event === name).map(r => { delete r.deviceId; return r; });
      return json_({ ok: true, rows });
    }
    if (body.action === 'createEvent') {
      const admin = adminPass_();
      if (!admin) return json_({ ok: false, error: 'Chưa đặt mật khẩu quản trị (ADMIN_PASSWORD) trong Apps Script' });
      if (String(body.adminPassword || '') !== admin) return json_({ ok: false, error: 'Sai mật khẩu quản trị' });
      const evPass = String(body.eventPassword || '').trim();
      if (evPass.length < 4) return json_({ ok: false, error: 'Mật khẩu sự kiện cần ít nhất 4 ký tự' });
      const name = clean_(body.event, 120).trim();
      const samples = (Array.isArray(body.samples) ? body.samples : []).map(x => clean_(x, 80).replace(/\|/g, '/').trim()).filter(Boolean).slice(0, 20);
      if (!name || !samples.length) return json_({ ok: false, error: 'Thiếu tên sự kiện hoặc danh sách mẫu' });
      const esh = eventsSheet_();
      const ev = esh.getDataRange().getValues();
      const rec = [new Date().toISOString(), name, samples.join('|'), 'TRUE', hash_(name, evPass)];
      for (let i = 1; i < ev.length; i++) {
        if (String(ev[i][1]) === name) {
          esh.getRange(i + 1, 1, 1, EVENT_COLS.length).setValues([rec]);
          return json_({ ok: true, updated: true });
        }
      }
      esh.appendRow(rec);
      return json_({ ok: true, created: true });
    }
    if (body.action !== 'submit') return json_({ ok: false, error: 'Sai action' });
    const event = clean_(body.event, 120).trim();
    const cupper = clean_(body.cupper, 80).trim();
    const deviceId = clean_(body.deviceId, 64);
    if (!event || !cupper) return json_({ ok: false, error: 'Thiếu tên sự kiện hoặc người cup' });
    if (!eventList_().some(e => e.event === event)) return json_({ ok: false, error: 'Sự kiện không tồn tại hoặc đã đóng' });
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 30) : [];
    const sh = sheet_();
    const values = sh.getDataRange().getValues();
    const idx = {};
    for (let i = 1; i < values.length; i++) {
      idx[[values[i][1], values[i][2], values[i][4]].join('\u0001')] = i + 1;
    }
    const now = new Date().toISOString();
    let saved = 0;
    rows.forEach(r => {
      const code = clean_(r.code, 10);
      if (!/^M\d{1,2}$/.test(code)) return;
      const rec = COLS.map(c => {
        if (c === 'updatedAt') return now;
        if (c === 'event') return event;
        if (c === 'cupper') return cupper;
        if (c === 'deviceId') return deviceId;
        if (['fragrance','aroma','flavor','aftertaste','acidity','sweetness','bitterness','body'].includes(c)) {
          const n = Number(r[c]); return n >= 1 && n <= 5 ? n : '';
        }
        const max = (c === 'notes' || c === 'flavorNotes') ? 3000 : (c === 'comment' ? 1000 : 300);
        return clean_(r[c], max);
      });
      const key = [event, cupper, code].join('\u0001');
      if (idx[key]) {
        sh.getRange(idx[key], 1, 1, COLS.length).setValues([rec]);
      } else {
        sh.appendRow(rec);
        idx[key] = sh.getLastRow();
      }
      saved++;
    });
    return json_({ ok: true, saved });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
