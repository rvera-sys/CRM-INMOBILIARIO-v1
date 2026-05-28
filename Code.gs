// ═══════════════════════════════════════════════════════════════════
//  RE/MAX CRM — Google Apps Script
//  Todo via doGet() para evitar CORS. Los datos van en query string.
// ═══════════════════════════════════════════════════════════════════

var SPREADSHEET_ID = 'TU_SPREADSHEET_ID_AQUI'; // ← Tu ID de Google Sheet
var ALLOWED_DOMAIN = '';                         // ← 'remax.com.ar' o '' para cualquier Gmail

var SHEETS = {
  users:           ['id','email','name','role','avatar_url','settings','created_at','last_login'],
  contacts:        ['id','user_id','name','phone','email','contact_type','status','birthday','next_action_date','last_action','notes','created_at','updated_at','deleted_at'],
  captures:        ['id','user_id','property_name','client','capture_date','operation_type','sale_value','commission_percentage','agent_percentage','iva_percentage','commission_remax','commission_agent','status','notes','created_at','updated_at','deleted_at'],
  properties:      ['id','user_id','address','property_type','operation_type','price','area','owner','status','description','portal_link','created_at','updated_at','deleted_at'],
  referrals:       ['id','user_id','origin_agent','dest_agent','client_name','referral_date','operation_type','commission','status','notes','created_at','updated_at','deleted_at'],
  transactions:    ['id','user_id','type','date','amount','description','category','created_at','deleted_at'],
  invoices:        ['id','user_id','date','property_name','operation_value','commission_total','amount_to_invoice','iva_amount','total','agent_amount','status','settings','created_at','deleted_at'],
  acms:            ['id','user_id','interested_name','interested_phone','address','appraisal_date','operation_type','area','rooms','estimated_value','suggested_price','status','notes','created_at','updated_at','deleted_at'],
  weekly_tracking: ['id','user_id','year','week_number','month','days','weekly_totals','created_at','updated_at'],
};



// ── Punto de entrada — GET con soporte JSONP ─────────────────────────
function doGet(e) {
  var p = e.parameter;
  var cb = p.callback; // JSONP callback name
  var result;

  try {
    ensureSheets();
    var action = p.action;

    if (action === 'login')       result = handleLogin(p);
    else if (action === 'query')       result = handleQuery(p);
    else if (action === 'insert')      result = handleInsert(p);
    else if (action === 'update')      result = handleUpdate(p);
    else if (action === 'softDelete')  result = handleDelete(p);
    else if (action === 'updateGoals') result = handleGoals(p);
    else result = { error: 'Accion no reconocida: ' + action };
  } catch(e2) {
    result = { error: e2.message };
  }

  var json = JSON.stringify(result);

  // Si viene callback = JSONP, si no = JSON plano
  if (cb) {
    return ContentService
      .createTextOutput(cb + '(' + json + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  return doGet(e);
}

// ── Login ─────────────────────────────────────────────────────────────
function handleLogin(p) {
  var email = p.email, name = p.name, avatar = p.avatar || '';
  if (!email) return { error: 'Email requerido' };
  if (ALLOWED_DOMAIN && !email.endsWith('@' + ALLOWED_DOMAIN))
    return { error: 'Dominio no autorizado. Contactá al broker.' };

  var ss  = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sh  = ss.getSheetByName('users');
  var raw = sh.getDataRange().getValues();
  var hdr = raw[0];
  var eIdx  = hdr.indexOf('email');
  var lIdx  = hdr.indexOf('last_login');
  var aIdx  = hdr.indexOf('avatar_url');

  // Buscar usuario existente
  for (var i = 1; i < raw.length; i++) {
    if (raw[i][eIdx] === email) {
      sh.getRange(i+1, lIdx+1).setValue(new Date().toISOString());
      if (avatar) sh.getRange(i+1, aIdx+1).setValue(avatar);
      var row = toObj(raw[i], hdr);
      row.settings = safeJson(row.settings);
      return { success: true, user: row };
    }
  }

  // Primer usuario = broker, resto = agent
  var isFirst = (raw.length <= 1);
  var newUser = {
    id:         Utilities.getUuid(),
    email:      email,
    name:       name || email.split('@')[0],
    role:       isFirst ? 'broker' : 'agent',
    avatar_url: avatar,
    settings:   '{}',
    created_at: new Date().toISOString(),
    last_login: new Date().toISOString()
  };
  appendRow(sh, hdr, newUser);
  newUser.settings = {};
  return { success: true, user: newUser, isNew: true };
}

// ── Query ─────────────────────────────────────────────────────────────
function handleQuery(p) {
  var shName = p.sheet;
  if (!SHEETS[shName]) return { error: 'Hoja no válida: ' + shName };
  var sh  = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(shName);
  if (!sh || sh.getLastRow() < 2) return { data: [] };

  var raw = sh.getDataRange().getValues();
  var hdr = raw[0];
  var JSON_FIELDS = ['client','owner','last_action','days','weekly_totals','settings'];

  var result = [];
  for (var i = 1; i < raw.length; i++) {
    var obj = toObj(raw[i], hdr);

    // Filtros
    if (p.noDeleted  && obj.deleted_at)                      continue;
    if (p.user_id    && obj.user_id    !== p.user_id)        continue;
    if (p.role       && obj.role       !== p.role)           continue;
    if (p.status     && obj.status     !== p.status)         continue;
    if (p.type       && obj.type       !== p.type)           continue;
    if (p.year       && String(obj.year)        !== String(p.year))        continue;
    if (p.month      && String(obj.month)       !== String(p.month))       continue;
    if (p.week_number && String(obj.week_number) !== String(p.week_number)) continue;
    if (p.dateGte    && obj.date && obj.date < p.dateGte)   continue;
    if (p.dateLte    && obj.date && obj.date > p.dateLte)   continue;

    // Deserializar JSON
    JSON_FIELDS.forEach(function(f) {
      if (typeof obj[f] === 'string' && obj[f])
        obj[f] = safeJson(obj[f]);
    });
    result.push(obj);
  }

  // Ordenar
  if (p.orderBy) {
    var asc = p.order !== 'desc';
    result.sort(function(a,b) {
      var va = a[p.orderBy]||'', vb = b[p.orderBy]||'';
      return va < vb ? (asc?-1:1) : va > vb ? (asc?1:-1) : 0;
    });
  }
  if (p.limit) result = result.slice(0, parseInt(p.limit));
  return { data: result };
}

// ── Insert ────────────────────────────────────────────────────────────
function handleInsert(p) {
  var shName = p.sheet;
  if (!SHEETS[shName]) return { error: 'Hoja no válida' };
  var data = safeJson(p.data);
  if (!data) return { error: 'data inválido' };

  var sh  = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(shName);
  var hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];

  if (!data.id)         data.id         = Utilities.getUuid();
  if (!data.created_at) data.created_at = new Date().toISOString();

  serializeJsonFields(data);
  appendRow(sh, hdr, data);
  return { success: true, id: data.id };
}

// ── Update ────────────────────────────────────────────────────────────
function handleUpdate(p) {
  var shName = p.sheet;
  if (!SHEETS[shName]) return { error: 'Hoja no válida' };
  var data = safeJson(p.data);
  if (!data) return { error: 'data inválido' };
  data.updated_at = new Date().toISOString();

  var sh  = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(shName);
  var raw = sh.getDataRange().getValues();
  var hdr = raw[0];
  var iIdx = hdr.indexOf('id');

  serializeJsonFields(data);
  for (var i = 1; i < raw.length; i++) {
    if (raw[i][iIdx] === p.id) {
      updateRow(sh, i+1, hdr, data);
      return { success: true };
    }
  }
  return { error: 'Registro no encontrado' };
}

// ── Soft delete ───────────────────────────────────────────────────────
function handleDelete(p) {
  return handleUpdate({ sheet: p.sheet, id: p.id, data: JSON.stringify({ deleted_at: new Date().toISOString() }) });
}

// ── Goals ─────────────────────────────────────────────────────────────
function handleGoals(p) {
  var goals  = safeJson(p.goals);
  var sh     = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('users');
  var raw    = sh.getDataRange().getValues();
  var hdr    = raw[0];
  var iIdx   = hdr.indexOf('id');
  var sIdx   = hdr.indexOf('settings');

  for (var i = 1; i < raw.length; i++) {
    if (raw[i][iIdx] === p.userId) {
      var cur = safeJson(raw[i][sIdx]) || {};
      cur.monthly_goals = goals;
      sh.getRange(i+1, sIdx+1).setValue(JSON.stringify(cur));
      return { success: true };
    }
  }
  return { error: 'Usuario no encontrado' };
}

// ── Helpers ───────────────────────────────────────────────────────────
function ensureSheets() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  Object.keys(SHEETS).forEach(function(name) {
    if (!ss.getSheetByName(name)) {
      var sh = ss.insertSheet(name);
      sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]])
        .setFontWeight('bold').setBackground('#cc0000').setFontColor('#ffffff');
      sh.setFrozenRows(1);
    }
  });
}

function toObj(row, hdr) {
  var o = {};
  hdr.forEach(function(h,i){ o[h] = row[i] === undefined ? '' : row[i]; });
  return o;
}

function appendRow(sh, hdr, data) {
  sh.appendRow(hdr.map(function(h){ return data[h] !== undefined ? data[h] : ''; }));
}

function updateRow(sh, rowNum, hdr, data) {
  hdr.forEach(function(h,i){
    if (data[h] !== undefined) sh.getRange(rowNum, i+1).setValue(data[h]);
  });
}

function safeJson(str) {
  if (!str) return null;
  if (typeof str === 'object') return str;
  try { return JSON.parse(str); } catch(e){ return null; }
}

function serializeJsonFields(data) {
  ['client','owner','last_action','days','weekly_totals','settings'].forEach(function(f){
    if (data[f] && typeof data[f] === 'object') data[f] = JSON.stringify(data[f]);
  });
}
