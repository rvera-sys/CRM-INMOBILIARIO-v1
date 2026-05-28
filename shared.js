// ═══════════════════════════════════════════════════════════════════
//  RE/MAX CRM — shared.js
//  Google OAuth + Google Sheets via Apps Script Web App
// ═══════════════════════════════════════════════════════════════════

var GOOGLE_CLIENT_ID = '196760392472-2o522dfb6aj38fito4uqga3d51sktpi4.apps.googleusercontent.com';
var API_URL = 'https://script.google.com/macros/s/AKfycbyL54iQ5l2EyGIkpKt0nNbdDMlwHPA63Xx1ke2AEyCrVGFmLLcfk4e6Mi7KKqnmMYwmzA/exec';

// ── USUARIO ACTUAL ───────────────────────────────────────────────────
var CRM = { user: null };

// ── UTILS ─────────────────────────────────────────────────────────────
function hoy()  { return new Date().toISOString().slice(0,10); }
function ini(n) { if(!n)return'?'; var p=n.trim().split(' '); return(p[0][0]+(p[1]?p[1][0]:'')).toUpperCase(); }
function fd(d)  { if(!d)return'--'; var p=d.split('-'); return p[2]+'/'+p[1]+'/'+p[0]; }
function fd2(d) { if(!d)return'--'; var p=d.split('-'); return p[2]+'/'+p[1]; }
function fmt$(n){ return '$'+Number(n||0).toLocaleString('es-AR',{minimumFractionDigits:0}); }
function fmtU(n){ return 'USD '+Number(n||0).toLocaleString('es-AR'); }
function pct(v,g){ return g>0?Math.min(Math.round(v/g*100),100):0; }

var MN  = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
var MNS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

// ── TOAST ─────────────────────────────────────────────────────────────
function toast(msg, type) {
  var tc = document.getElementById('tc');
  if(!tc){ tc=document.createElement('div'); tc.id='tc'; document.body.appendChild(tc); }
  var t = document.createElement('div');
  t.className = 'toast '+(type==='error'?'t-err':'t-ok');
  t.textContent = msg;
  tc.appendChild(t);
  setTimeout(function(){ t.remove(); }, 3500);
}

// ── KPI ───────────────────────────────────────────────────────────────
function kpi(id, val, goal) {
  var el = document.getElementById('kpi-'+id); if(!el) return;
  var p = pct(val, goal);
  el.className = 'kpi '+(p>=80?'good':p>=50?'warn':'bad');
  el.querySelector('.kpi-val').textContent = val;
  el.querySelector('.kpi-sub').textContent = p+'% de meta ('+goal+')';
  el.querySelector('.kpi-fill').style.width = p+'%';
}

// ── API via fetch (GitHub Pages + HTTPS = sin problemas CORS con Apps Script) ──
function apiCall(params) {
  var parts = Object.keys(params).map(function(k) {
    var v = params[k];
    if(typeof v === 'object') v = JSON.stringify(v);
    return encodeURIComponent(k) + '=' + encodeURIComponent(v);
  });
  var url = API_URL + '?' + parts.join('&');
  return fetch(url)
    .then(function(r) {
      if(!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
}

// ── CAPA db.* ─────────────────────────────────────────────────────────
var db = {
  login: function(email, name, avatar) {
    return apiCall({ action:'login', email:email, name:name, avatar:avatar||'' });
  },
  query: function(sheet, filters) {
    return apiCall(Object.assign({ action:'query', sheet:sheet, noDeleted:'1' }, filters||{}));
  },
  queryAll: function(sheet, filters) {
    return apiCall(Object.assign({ action:'query', sheet:sheet }, filters||{}));
  },
  insert: function(sheet, data) {
    return apiCall({ action:'insert', sheet:sheet, data:data });
  },
  update: function(sheet, id, data) {
    return apiCall({ action:'update', sheet:sheet, id:id, data:data });
  },
  delete: function(sheet, id) {
    return apiCall({ action:'softDelete', sheet:sheet, id:id });
  },
  getUsers: function(role) {
    var p = { action:'query', sheet:'users' };
    if(role) p.role = role;
    return apiCall(p);
  },
  updateGoals: function(userId, goals) {
    return apiCall({ action:'updateGoals', userId:userId, goals:goals });
  }
};

// ── SESSION ───────────────────────────────────────────────────────────
function saveSession(user) {
  localStorage.setItem('rmx_user', JSON.stringify(user));
  CRM.user = user;
}
function loadSession() {
  var s = localStorage.getItem('rmx_user');
  if(s) { try { CRM.user = JSON.parse(s); } catch(e){} }
  return CRM.user;
}
function clearSession() {
  localStorage.removeItem('rmx_user');
  CRM.user = null;
}

// ── AUTH ──────────────────────────────────────────────────────────────
function logout() {
  clearSession();
  if(window.google && google.accounts) google.accounts.id.disableAutoSelect();
  window.location.replace('index.html');
}
function esBroker() { return CRM.user && CRM.user.role === 'broker'; }
function getUserId() { return CRM.user ? CRM.user.id : ''; }

// ── NAV ───────────────────────────────────────────────────────────────
var NAV_ITEMS = [
  { href:'dashboard.html',  label:'Dashboard',   sec:'Principal',
    svg:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>' },
  { href:'seguimiento.html',label:'Seguimiento', sec:'Actividad',
    svg:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' },
  { href:'contactos.html',  label:'Contactos',   sec:'Actividad',
    svg:'<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 014-4h4a4 4 0 014 4v2"/>' },
  { href:'captaciones.html',label:'Captaciones', sec:'Actividad',
    svg:'<path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>' },
  { href:'propiedades.html',label:'Propiedades', sec:'Actividad',
    svg:'<path d="M1 22V8l11-6 11 6v14"/><path d="M9 22V12h6v10"/>' },
  { href:'referidos.html',  label:'Referidos',   sec:'Actividad',
    svg:'<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/>' },
  { href:'finanzas.html',   label:'Finanzas',    sec:'Finanzas',
    svg:'<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>' },
  { href:'facturacion.html',label:'Facturación', sec:'Finanzas',
    svg:'<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>' },
  { href:'ingresos.html',   label:'Ingresos',    sec:'Finanzas',
    svg:'<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>' },
  { href:'acm.html',        label:'ACM',         sec:'Herramientas',
    svg:'<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>' },
  { href:'calendario.html', label:'Calendario',  sec:'Herramientas',
    svg:'<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>' },
];
var BROKER_ITEMS = [
  { href:'equipo.html', label:'Mi Equipo', sec:'Broker',
    svg:'<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>' },
  { href:'admin.html',  label:'Usuarios',  sec:'Broker',
    svg:'<circle cx="12" cy="8" r="4"/><path d="M6 20v-2a6 6 0 0112 0v2"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/>' },
];

function navDesktop(p, active) {
  var br = p && p.role === 'broker';
  var items = NAV_ITEMS.concat(br ? BROKER_ITEMS : []);
  var sec = '', links = '';
  items.forEach(function(it) {
    if(it.sec !== sec){ links += '<div class="nav-sec">'+it.sec+'</div>'; sec = it.sec; }
    links += '<a href="'+it.href+'" class="nav-a'+(it.href===active?' on':'')+'"><svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">'+it.svg+'</svg>'+it.label+'</a>';
  });
  var av = p && p.avatar_url
    ? '<img src="'+p.avatar_url+'" style="width:30px;height:30px;border-radius:50%;object-fit:cover;" referrerpolicy="no-referrer">'
    : '<div class="avatar avatar-sm">'+ini(p&&p.name||'')+'</div>';
  return '<div class="sidebar">'
    +'<div class="sidebar-logo"><b>RE/MAX</b><small>Panel de gestión</small></div>'
    +'<div class="sidebar-nav">'+links+'</div>'
    +'<div class="sidebar-foot">'+av
    +'<div class="foot-info"><strong>'+(p&&p.name||'Usuario')+'</strong><small>'+(br?'Broker':'Agente')+'</small></div>'
    +'<button class="btn-out" onclick="logout()" title="Salir"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></button>'
    +'</div></div>';
}

function navMobile(p, active) {
  var br = p && p.role === 'broker';
  var mainTabs = NAV_ITEMS.slice(0,4);
  var btns = mainTabs.map(function(t){
    return '<a href="'+t.href+'" class="mob-nav-btn'+(t.href===active?' on':'')+'"><svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">'+t.svg+'</svg><span>'+t.label.split(' ')[0]+'</span></a>';
  }).join('');
  btns += '<button class="mob-nav-btn" onclick="openMore()"><svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg><span>Más</span></button>';

  var moreAll = NAV_ITEMS.slice(4).concat(br ? BROKER_ITEMS : []);
  var moreItems = moreAll.map(function(it){
    return '<a href="'+it.href+'" class="more-item" onclick="closeMore()">'
      +'<div class="more-icon" style="background:var(--red-light)"><svg width="18" height="18" fill="none" stroke="var(--red)" stroke-width="2" viewBox="0 0 24 24">'+it.svg+'</svg></div>'
      +'<div class="more-item-info"><strong>'+it.label+'</strong><small>'+it.sec+'</small></div></a>';
  }).join('');

  return '<div class="mob-header">'
    +'<div class="mob-logo">RE/MAX</div>'
    +'<div class="mob-user"><strong>'+(p&&p.name||'Usuario')+'</strong><small>'+(br?'Broker':'Agente')+'</small></div>'
    +'</div>'
    +'<div class="mob-nav"><div class="mob-nav-inner">'+btns+'</div></div>'
    +'<div class="more-overlay" id="more-overlay" onclick="closeMore()">'
    +'<div class="more-panel" onclick="event.stopPropagation()">'
    +'<div class="more-handle"></div>'
    +'<div class="more-grid">'+moreItems+'</div>'
    +'<div class="more-foot"><span class="muted">'+(p&&p.name||'')+'</span>'
    +'<button class="btn btn-sm" style="color:var(--red);border-color:var(--red-mid)" onclick="logout()">Cerrar sesión</button>'
    +'</div></div></div>';
}

function openMore()  { document.getElementById('more-overlay').classList.add('open'); }
function closeMore() { var o=document.getElementById('more-overlay'); if(o) o.classList.remove('open'); }

// ── INIT PAGE ─────────────────────────────────────────────────────────
async function initPage(active) {
  var user = loadSession();
  if(!user) { window.location.replace('index.html'); return null; }
  CRM.user = user;
  var sc = document.getElementById('sidebar-container');
  if(sc) sc.innerHTML = navDesktop(user, active) + navMobile(user, active);
  var ld = document.getElementById('loading');
  var ap = document.getElementById('app');
  if(ld) ld.style.display = 'none';
  if(ap) ap.style.display = '';
  return { user: user };
}
