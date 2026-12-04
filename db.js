// ===== ISI 2 BARIS INI (Supabase > Project Settings > API) =====
const SUPABASE_URL = 'https://ohvffbmtesxuttvluvzn.supabase.co/rest/v1/';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9odmZmYm10ZXN4dXR0dmx1dnpuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMjc4MjgsImV4cCI6MjExMTkwMzgyOH0.vUnMEM5ilBL0XJ_HnM-Kkobs9qRsJYSBWiV2BcXLFlM';
// ================================================================
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
window.REMOTE_TIMES = {};
const REMOTE = { logo: {}, background: {}, setting: {}, cargo: [] };
const tmEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function logoUrl(k) { return REMOTE.logo[k] || `assets/logo/${k}.png`; }
function bgUrl(k)   { return REMOTE.background[k] || `assets/background/${k}.png`; }

/* ---------- LOAD DATA ---------- */
async function loadRemote() {
  try {
    const [f, a] = await Promise.all([sb.from('flights').select('*'), sb.from('assets').select('*')]);
    if (f.error) throw f.error;
    if (a.error) throw a.error;
    if (f.data.length > 0) {            // database = sumber utama (data lama di script ditimpa)
      Object.keys(dbFlight).forEach(k => delete dbFlight[k]);
      Object.keys(flightPairs).forEach(k => delete flightPairs[k]);
      Object.keys(REMOTE_TIMES).forEach(k => delete REMOTE_TIMES[k]);
    }
    f.data.forEach(r => {
      dbFlight[r.code] = { logo: r.logo, tujuan: r.tujuan };
      if (r.pair_code) flightPairs[r.code] = r.pair_code;
      if (r.default_time) REMOTE_TIMES[r.code] = r.default_time;
    });
    ['logo', 'background', 'setting'].forEach(k => REMOTE[k] = {});
    a.data.forEach(r => { REMOTE[r.kind][r.name] = r.url; });
    const c = await sb.from('cargo_presets').select('*').order('name');
    REMOTE.cargo = c.error ? [] : c.data;
    applySettings();
    renderCargoButtons();
  } catch (e) { console.warn('Database tidak terjangkau, memakai data bawaan:', e); }
}

function applySettings() {
  const s = REMOTE.setting;
  if (s.base_bg) document.getElementById('layer-base-bg').style.backgroundImage = `url('${s.base_bg}')`;
  if (s.header_logo) {
    const img = document.querySelector('#layer-top-logo img'); if (img) img.src = s.header_logo;
    const b = document.querySelector('.social-banner'); if (b) b.style.backgroundImage = `url('${s.header_logo}')`;
  }
  if (s.favicon) document.querySelectorAll('link[rel="shortcut icon"],link[rel="apple-touch-icon"]').forEach(l => l.href = s.favicon);
}

// Jika database berisi background, daftar di dropdown = isi database (full database)
function addRemoteBackgrounds() {
  const sel = document.getElementById('bg-selector');
  const names = Object.keys(REMOTE.background);
  if (!sel || !names.length) return;
  names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const cur = sel.value;
  sel.innerHTML = names.map(n => `<option value="${tmEsc(n)}">${tmEsc(n)}</option>`).join('');
  sel.value = names.includes(cur) ? cur : names[0];
}

// Tombol cepat Cargo dibuat dari tabel cargo_presets
function renderCargoButtons() {
  const box = document.getElementById('cargo-inputs-container');
  if (!box || !REMOTE.cargo.length) return;
  const wrap = box.nextElementSibling; if (!wrap) return;
  wrap.innerHTML = '';
  REMOTE.cargo.forEach(p => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn-add'; b.style.cssText = 'margin:0;flex:1;font-size:.8rem';
    b.textContent = '+ ' + p.name;
    b.onclick = () => addCargoRow(p.logo, p.flight, p.route, p.ktg || '', p.bkt || '');
    wrap.appendChild(b);
  });
  const e = document.createElement('button');
  e.type = 'button'; e.className = 'btn-add'; e.style.cssText = 'margin:0;flex:1;font-size:.8rem;background:#e2e8f0;color:#0f172a';
  e.textContent = '+ Kosong'; e.onclick = () => addCargoRow();
  wrap.appendChild(e);
}

async function refreshUI() {
  await loadRemote();
  document.querySelectorAll('.inp-d-code,.inp-a-code').forEach(s => { const v = s.value; s.innerHTML = buildOptions(v); s.value = v; });
  document.querySelectorAll('.manual-flight-logo').forEach(s => { const v = s.value; s.innerHTML = buildExistingLogoOptions(v); });
  addRemoteBackgrounds();
  renderPreview();
}

/* ---------- MENU TAMBAH ---------- */
const $t = id => document.getElementById(id);
function tmMsg(t, bad) { const m = $t('tm-msg'); m.textContent = t; m.style.background = bad ? '#ef4444' : '#16a34a'; m.style.display = 'block'; setTimeout(() => m.style.display = 'none', 3000); }

function injectTambahUI() {
  const panel = document.querySelector('.control-panel'); if (!panel) return;
  const style = document.createElement('style');
  style.textContent = `
  #tm-bg{display:none;position:fixed;inset:0;background:rgba(15,23,42,.6);z-index:2000000;align-items:center;justify-content:center;padding:12px}
  #tm-box{background:#fff;border-radius:20px;width:100%;max-width:560px;max-height:92vh;overflow:auto;padding:18px;font-family:'Poppins',sans-serif;font-size:.85rem}
  #tm-box h3{margin:0 0 12px}#tm-box label{display:block;font-weight:700;font-size:.75rem;color:#64748b;margin:8px 0 4px}
  #tm-box input,#tm-box select{width:100%;padding:10px;border:1px solid #e2e8f0;border-radius:10px;font:inherit;box-sizing:border-box}
  #tm-box button{width:auto;padding:10px 14px;border-radius:10px}.tm-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
  .tm-tabs button{flex:1;background:#e2e8f0;color:#0f172a}.tm-tabs button.on{background:#042759;color:#fff}
  .tm-save{background:#00aef1;color:#fff;width:100%!important;margin-top:12px}.tm-sm{padding:5px 9px!important;font-size:.75rem}
  #tm-msg{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);color:#fff;padding:10px 18px;border-radius:12px;display:none;z-index:2000001}
  #tm-list{margin-top:10px;max-height:200px;overflow:auto}#tm-list div{display:flex;gap:6px;align-items:center;border-bottom:1px solid #e2e8f0;padding:5px 0}
  #tm-list span{flex:1;font-size:.75rem}.tm-pane{display:none}.tm-pane.on{display:block}`;
  document.head.appendChild(style);

  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'btn-add no-print'; btn.textContent = '+ Tambah / Pengaturan';
  btn.onclick = openTambah;
  panel.querySelector('h3').insertAdjacentElement('afterend', btn);

  document.body.insertAdjacentHTML('beforeend', `
  <div id="tm-bg" class="no-print"><div id="tm-box">
    <div style="display:flex;justify-content:space-between;align-items:center"><h3>Tambah / Pengaturan</h3><button class="tm-sm" style="background:#fee2e2;color:#ef4444" onclick="closeTambah()">Tutup</button></div>
    <div id="tm-login" style="display:none">
      <small>Login sekali saja (akan diingat di perangkat ini).</small>
      <label>Email</label><input id="tm-em" type="email"><label>Password</label><input id="tm-pw" type="password">
      <button class="tm-save" onclick="tmLogin()">Masuk</button>
    </div>
    <div id="tm-main" style="display:none">
      <div class="tm-tabs"><button class="on" onclick="tmTab('p-j',this)">Jadwal</button><button onclick="tmTab('p-b',this)">Background</button><button onclick="tmTab('p-l',this)">Logo</button><button onclick="tmTab('p-c',this)">Cargo</button><button onclick="tmTab('p-m',this)">Migrasi</button></div>

      <div class="tm-pane on" id="p-j">
        <label>Kode penerbangan</label><input id="tj-code" placeholder="Contoh: IU 693">
        <label>Tujuan / asal</label><input id="tj-tujuan" placeholder="Contoh: BALIKPAPAN (BPN)">
        <label>Logo maskapai (pilih / ketik nama baru)</label><input id="tj-logo" list="tm-logos" placeholder="Contoh: 6"><datalist id="tm-logos"></datalist>
        <label>Upload gambar logo (hanya jika logo baru / ingin diganti)</label><input id="tj-file" type="file" accept="image/*">
        <label>Pasangan penerbangan (opsional)</label><input id="tj-pair" placeholder="Contoh: IU 694">
        <label>Jam default (opsional)</label><input id="tj-time" placeholder="Contoh: 10:50 WITA">
        <button class="tm-save" onclick="tmSaveFlight()">Simpan Jadwal</button>
        <label style="margin-top:16px">Import CSV (code,logo,tujuan,pair_code,default_time)</label>
        <input id="tj-csv" type="file" accept=".csv,.txt"><button class="tm-save" style="background:#042759" onclick="tmImportCsv()">Import CSV</button>
        <label style="margin-top:16px">Daftar jadwal tersimpan</label><div id="tm-list"></div>
      </div>

      <div class="tm-pane" id="p-b">
        <label>Nama background</label><input id="tb-name" placeholder="Contoh: bunga 5">
        <label>Gambar</label><input id="tb-file" type="file" accept="image/*">
        <button class="tm-save" onclick="tmUploadBg()">Tambah Background</button>
        <label style="margin-top:16px">Background tersimpan</label><div id="tb-list"></div>
      </div>

      <div class="tm-pane" id="p-l">
        <label>Yang diganti</label>
        <select id="tl-target">
          <option value="setting:header_logo">Logo header / banner</option>
          <option value="setting:base_bg">Latar dasar (juwata.png)</option>
          <option value="setting:favicon">Ikon aplikasi / favicon</option>
          <option value="logo:">Logo maskapai (isi nama di bawah)</option>
        </select>
        <label>Nama logo maskapai (hanya jika memilih logo maskapai)</label><input id="tl-name" list="tm-logos" placeholder="Contoh: 6">
        <label>Gambar baru</label><input id="tl-file" type="file" accept="image/*">
        <button class="tm-save" onclick="tmUploadLogo()">Simpan Logo</button>
      </div>

      <div class="tm-pane" id="p-c">
        <label>Nama tombol</label><input id="tc-name" placeholder="Contoh: MyIndo">
        <label>Logo cargo</label><select id="tc-logo"><option value="myindo">MyIndo</option><option value="ECA">ECA</option></select>
        <label>Nomor penerbangan</label><input id="tc-flight" placeholder="Contoh: 3Y 4021 - 3Y 4022">
        <label>Rute (pisahkan kota dengan tanda -)</label><input id="tc-route" placeholder="Contoh: FILIPINA-TARAKAN-TIONGKOK">
        <label>Jam kedatangan</label><input id="tc-ktg" placeholder="08:40 WITA">
        <label>Jam berangkat</label><input id="tc-bkt" placeholder="22:30 WITA">
        <button class="tm-save" onclick="tmSaveCargo()">Simpan Cargo</button>
        <label style="margin-top:16px">Cargo tersimpan</label><div id="tc-list"></div>
      </div>

      <div class="tm-pane" id="p-m">
        <small>Pindahkan gambar lama ke database (cukup sekali). Pilih SEMUA file sekaligus (Ctrl+A di jendela pilih file).</small>
        <label>Semua file di folder assets/background</label><input id="tm-mbg" type="file" accept="image/*" multiple>
        <button class="tm-save" onclick="tmMigrate('background','tm-mbg')">Upload Background</button>
        <label style="margin-top:12px">Semua file di folder assets/logo (termasuk juwata, logo social, MyIndo, Eca)</label><input id="tm-mlg" type="file" accept="image/*" multiple>
        <button class="tm-save" onclick="tmMigrate('logo','tm-mlg')">Upload Logo</button>
        <div id="tm-prog" style="margin-top:10px;font-weight:700"></div>
      </div>
    </div>
  </div></div><div id="tm-msg"></div>`);
}

function tmTab(id, b) {
  document.querySelectorAll('.tm-pane').forEach(p => p.classList.toggle('on', p.id === id));
  document.querySelectorAll('.tm-tabs button').forEach(x => x.classList.remove('on')); b.classList.add('on');
}
async function openTambah() {
  $t('tm-bg').style.display = 'flex';
  const { data } = await sb.auth.getSession();
  $t('tm-login').style.display = data.session ? 'none' : 'block';
  $t('tm-main').style.display = data.session ? 'block' : 'none';
  if (data.session) tmFillLists();
}
function closeTambah() { $t('tm-bg').style.display = 'none'; }
async function tmLogin() {
  const { error } = await sb.auth.signInWithPassword({ email: $t('tm-em').value, password: $t('tm-pw').value });
  if (error) return tmMsg('Login gagal: ' + error.message, true);
  openTambah();
}
function tmFillLists() {
  tmRenderLists2();
  const keys = new Set([...Object.values(dbFlight).map(f => f.logo), ...Object.keys(REMOTE.logo)]);
  $t('tm-logos').innerHTML = [...keys].sort().map(k => `<option value="${tmEsc(k)}">`).join('');
  $t('tm-list').innerHTML = Object.keys(dbFlight).sort().map(c =>
    `<div><span><b>${tmEsc(c)}</b> · ${tmEsc(dbFlight[c].tujuan)} · logo ${tmEsc(dbFlight[c].logo)}${REMOTE_TIMES[c] ? ' · ' + tmEsc(REMOTE_TIMES[c]) : ''}</span>
     <button class="tm-sm" style="background:#e2e8f0;color:#0f172a" data-c="${tmEsc(c)}" onclick="tmEdit(this.dataset.c)">Edit</button>
     <button class="tm-sm" style="background:#fee2e2;color:#ef4444" data-c="${tmEsc(c)}" onclick="tmDelete(this.dataset.c)">Hapus</button></div>`).join('');
}
function tmRenderLists2() {
  $t('tb-list').innerHTML = Object.keys(REMOTE.background).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(n =>
    `<div><span>${tmEsc(n)}</span><button class="tm-sm" style="background:#fee2e2;color:#ef4444" data-n="${tmEsc(n)}" onclick="tmDelAsset('background',this.dataset.n)">Hapus</button></div>`).join('') || '<small>Belum ada.</small>';
  $t('tc-list').innerHTML = REMOTE.cargo.map(p =>
    `<div><span><b>${tmEsc(p.name)}</b> · ${tmEsc(p.flight)}</span><button class="tm-sm" style="background:#fee2e2;color:#ef4444" data-n="${tmEsc(p.name)}" onclick="tmDelCargo(this.dataset.n)">Hapus</button></div>`).join('') || '<small>Belum ada.</small>';
}
async function tmDelAsset(kind, name) {
  if (!confirm('Hapus ' + name + '?')) return;
  const { error } = await sb.from('assets').delete().eq('kind', kind).eq('name', name);
  if (error) return tmMsg(error.message, true);
  await refreshUI(); tmFillLists(); tmMsg('Dihapus');
}
async function tmSaveCargo() {
  const row = { name: $t('tc-name').value.trim(), logo: $t('tc-logo').value, flight: $t('tc-flight').value.trim(),
    route: $t('tc-route').value.trim().toUpperCase(), ktg: $t('tc-ktg').value.trim() || null, bkt: $t('tc-bkt').value.trim() || null };
  if (!row.name || !row.flight) return tmMsg('Nama tombol dan nomor penerbangan wajib diisi', true);
  const { error } = await sb.from('cargo_presets').upsert(row);
  if (error) return tmMsg(error.message, true);
  ['tc-name', 'tc-flight', 'tc-route', 'tc-ktg', 'tc-bkt'].forEach(i => $t(i).value = '');
  await refreshUI(); tmFillLists(); tmMsg('Cargo tersimpan');
}
async function tmDelCargo(name) {
  if (!confirm('Hapus ' + name + '?')) return;
  const { error } = await sb.from('cargo_presets').delete().eq('name', name);
  if (error) return tmMsg(error.message, true);
  await refreshUI(); tmFillLists(); tmMsg('Dihapus');
}
async function tmMigrate(kind, inputId) {
  const files = [...$t(inputId).files]; if (!files.length) return tmMsg('Pilih file dulu', true);
  let ok = 0;
  for (let i = 0; i < files.length; i++) {
    const name = files[i].name.replace(/\.[^.]+$/, ''); let k = kind, n = name;
    if (kind === 'logo') {
      const l = name.toLowerCase();
      if (l === 'juwata') { k = 'setting'; n = 'base_bg'; } else if (l === 'logo social') { k = 'setting'; n = 'header_logo'; }
    }
    $t('tm-prog').textContent = `Mengupload ${i + 1}/${files.length}: ${files[i].name}`;
    try { await tmUpload(k, n, files[i]); ok++; } catch (e) { tmMsg(files[i].name + ': ' + e.message, true); }
  }
  $t('tm-prog').textContent = `Selesai: ${ok}/${files.length} file berhasil.`;
  $t(inputId).value = ''; await refreshUI(); tmFillLists();
}
function tmEdit(c) {
  $t('tj-code').value = c; $t('tj-tujuan').value = dbFlight[c].tujuan; $t('tj-logo').value = dbFlight[c].logo;
  $t('tj-pair').value = flightPairs[c] || ''; $t('tj-time').value = REMOTE_TIMES[c] || ''; $t('tm-box').scrollTop = 0;
}
async function tmDelete(c) {
  if (!confirm('Hapus ' + c + '?')) return;
  const { error } = await sb.from('flights').delete().eq('code', c);
  if (error) return tmMsg(error.message, true);
  await refreshUI(); tmFillLists(); tmMsg('Dihapus');
}

async function tmUpload(kind, name, file) {
  const ext = (file.name.split('.').pop() || 'png').toLowerCase();
  const path = `${kind}/${name.replace(/[^\w-]+/g, '_')}-${Date.now()}.${ext}`;
  const u = await sb.storage.from('assets').upload(path, file, { upsert: true, cacheControl: '31536000' });
  if (u.error) throw u.error;
  const url = sb.storage.from('assets').getPublicUrl(path).data.publicUrl;
  const r = await sb.from('assets').upsert({ kind, name, url });
  if (r.error) throw r.error;
}

async function tmSaveFlight() {
  const code = $t('tj-code').value.trim().toUpperCase().replace(/\s+/g, ' ');
  const tujuan = $t('tj-tujuan').value.trim().toUpperCase();
  const logo = $t('tj-logo').value.trim();
  const file = $t('tj-file').files[0];
  if (!code || !tujuan || !logo) return tmMsg('Kode, tujuan, dan logo wajib diisi', true);
  try {
    if (file) await tmUpload('logo', logo, file);
    const { error } = await sb.from('flights').upsert({
      code, tujuan, logo,
      pair_code: $t('tj-pair').value.trim().toUpperCase() || null,
      default_time: $t('tj-time').value.trim() || null
    });
    if (error) throw error;
    ['tj-code', 'tj-tujuan', 'tj-logo', 'tj-pair', 'tj-time', 'tj-file'].forEach(i => $t(i).value = '');
    await refreshUI(); tmFillLists(); tmMsg('Jadwal tersimpan');
  } catch (e) { tmMsg(e.message, true); }
}

async function tmImportCsv() {
  const f = $t('tj-csv').files[0]; if (!f) return tmMsg('Pilih file CSV dulu', true);
  const lines = (await f.text()).split(/\r?\n/).filter(l => l.trim());
  if (lines.length && /^code/i.test(lines[0].trim())) lines.shift();
  const rows = lines.map(l => {
    const c = l.split(l.includes(';') && !l.includes(',') ? ';' : ',').map(x => x.trim());
    return { code: (c[0] || '').toUpperCase(), logo: c[1] || '', tujuan: (c[2] || '').toUpperCase(), pair_code: (c[3] || '').toUpperCase() || null, default_time: c[4] || null };
  }).filter(r => r.code && r.logo && r.tujuan);
  if (!rows.length) return tmMsg('Tidak ada baris valid', true);
  const { error } = await sb.from('flights').upsert(rows);
  if (error) return tmMsg(error.message, true);
  await refreshUI(); tmFillLists(); tmMsg(rows.length + ' jadwal diimport');
}

async function tmUploadBg() {
  const name = $t('tb-name').value.trim(), file = $t('tb-file').files[0];
  if (!name || !file) return tmMsg('Isi nama dan pilih gambar', true);
  try {
    await tmUpload('background', name, file);
    await refreshUI();
    document.getElementById('bg-selector').value = name; renderPreview();
    $t('tb-name').value = ''; $t('tb-file').value = ''; tmMsg('Background ditambahkan');
  } catch (e) { tmMsg(e.message, true); }
}

async function tmUploadLogo() {
  const [kind, key] = $t('tl-target').value.split(':');
  const name = kind === 'logo' ? $t('tl-name').value.trim() : key;
  const file = $t('tl-file').files[0];
  if (!name || !file) return tmMsg('Lengkapi nama dan pilih gambar', true);
  try {
    await tmUpload(kind, name, file);
    await refreshUI(); $t('tl-file').value = ''; tmMsg('Logo disimpan');
  } catch (e) { tmMsg(e.message, true); }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectTambahUI);
else injectTambahUI();

/* ---------- KOMPATIBILITAS: index.html asli TIDAK perlu diubah ----------
   db.js dipasang di paling bawah <body>, lalu "membungkus" fungsi lama. */
function fixImages() {
  document.querySelectorAll('img.td-logo').forEach(img => {
    const m = (img.getAttribute('src') || '').match(/^assets\/logo\/(.+)\.png$/);
    if (!m) return;
    const url = REMOTE.logo[decodeURIComponent(m[1])];
    if (url) { img.crossOrigin = 'anonymous'; img.src = url; }
  });
  const bg = document.getElementById('bg-selector');
  const layer = document.getElementById('layer-dynamic-bg');
  if (bg && layer && REMOTE.background[bg.value]) layer.style.backgroundImage = `url('${REMOTE.background[bg.value]}')`;
}
(function wrapOriginal() {
  const rp = window.renderPreview;
  window.renderPreview = function () { const r = rp.apply(this, arguments); fixImages(); return r; };

  try {   // jam default dari database untuk fitur "Proses Data Chat"
    const src = window.processWhatsAppChat.toString()
      .replace(/defaultPairTimes\[/g, '(Object.assign({},defaultPairTimes,window.REMOTE_TIMES))[');
    window.processWhatsAppChat = (0, eval)('(' + src + ')');
  } catch (e) { console.warn('processWhatsAppChat tidak dimodifikasi', e); }

  const origOnload = window.onload;
  window.onload = async function () {
    await loadRemote();
    if (origOnload) origOnload.apply(this, arguments);
    addRemoteBackgrounds();
    renderPreview();
  };
})();
