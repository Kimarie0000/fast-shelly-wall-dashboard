/* Fast Shelly Wall Dashboard builder: a sidebar panel for Home Assistant. Plain JS, no build step. */
'use strict';

const TYPES = {
  light:   { label: 'Light',        domains: ['light'],                                             icon: 'lightbulb',     color: 'yellow' },
  switch:  { label: 'Switch',       domains: ['switch', 'input_boolean', 'fan', 'humidifier', 'siren', 'media_player'], icon: 'power-socket-eu', color: 'blue' },
  button:  { label: 'Button (run)', domains: ['script', 'scene', 'button', 'input_button', 'automation'], icon: 'play',  color: 'indigo' },
  climate: { label: 'Thermostat',   domains: ['climate'],                                           icon: 'radiator',      color: 'orange' },
  alarm:   { label: 'Alarm',        domains: ['alarm_control_panel'],                               icon: 'shield-home',   color: 'teal' },
  sensor:  { label: 'Sensor',       domains: ['sensor', 'binary_sensor', 'input_number', 'number'], icon: 'thermometer',   color: 'blue' },
  group:   { label: 'Group (list)', domains: ['light', 'switch', 'binary_sensor', 'cover', 'lock'], icon: 'window-closed-variant', color: 'indigo' },
  camera:  { label: 'Camera',       domains: ['camera'],                                            icon: 'camera',        color: 'gray' },
  cover:   { label: 'Cover / gate', domains: ['cover'],                                             icon: 'gate',          color: 'green' },
  lock:    { label: 'Lock',         domains: ['lock'],                                              icon: 'lock',          color: 'red' },
};
const COLORS = { yellow: '#f5b400', orange: '#ff9f0a', blue: '#0a84ff', teal: '#00b3ab', red: '#ff453a', indigo: '#5e5ce6', green: '#30d158', pink: '#ff375f', purple: '#bf5af2', gray: '#8e8e93' };
const SIZES = [['480x480', 'Shelly Wall Display (480 × 480)'], ['800x480', 'Small tablet landscape (800 × 480)'], ['1024x600', 'Tablet landscape (1024 × 600)'], ['1280x800', 'Large tablet (1280 × 800)'], ['custom', 'Custom']];
const SIZES_T = [['1x1', 'Normal (1 × 1)'], ['2x1', 'Wide (2 columns)'], ['1x2', 'Tall (2 rows)'], ['2x2', 'Big (2 × 2)']];
const THEMES = [['pastel', 'Pastel'], ['shelly', 'Shelly red'], ['dark', 'Dark'], ['light', 'Light'], ['custom', 'Custom background…']];
const newBg = () => ({ type: 'preset', color: '#b9cbd0', color2: '#5e7a85', angle: 160, image: '', text: 'dark' });
const newLayout = () => ({ name: '', slug: '', title: 'Home', width: 480, height: 480, theme: 'pastel', bg: newBg(), columns: 2, rows: 2, clock: true, sleep_after: 300, sleep_clock: 'digital', header: { outside: '', temp: '', humidity: '' }, status: [], actions: [], doorbell: '', chime: true });
const newTile = (type) => ({ id: 't' + Math.random().toString(36).slice(2, 8), type, name: '', sub: '', icon: TYPES[type].icon, color: TYPES[type].color, entity: '', entities: [], slider: type === 'light', arm_mode: 'arm_home', interval: 1, big: false, size: '1x1' });
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `
  :host { display:block; height:100%; --wp-bg: var(--primary-background-color, #fafafa); --wp-card: var(--card-background-color, #fff); --wp-txt: var(--primary-text-color, #212121); --wp-sub: var(--secondary-text-color, #727272); --wp-line: var(--divider-color, #e0e0e0); --wp-pri: var(--primary-color, #03a9f4); --wp-red: #db4437; }
  * { box-sizing:border-box; }
  .top { display:flex; align-items:center; gap:12px; height:56px; padding:0 16px; background: var(--app-header-background-color, var(--wp-pri)); color: var(--app-header-text-color, #fff); font-size:20px; }
  .top ha-menu-button, .top .mb { margin-left:-8px; }
  .top .sp { flex:1; }
  .top .v { font-size:12px; opacity:.7; }
  .wrap { height:calc(100% - 56px); overflow:auto; padding:16px; color:var(--wp-txt); background:var(--wp-bg); }
  .cols { display:grid; grid-template-columns: minmax(380px, 1fr) minmax(300px, 520px); gap:16px; align-items:start; }
  .cols.narrow { grid-template-columns:1fr; }
  .card { background:var(--wp-card); border-radius:12px; box-shadow:0 1px 3px rgba(0,0,0,.15); padding:16px; margin-bottom:16px; }
  .card h2 { font-size:18px; font-weight:500; margin:0 0 10px; display:flex; align-items:center; gap:8px; }
  .card h2 .sp { flex:1; }
  .card h3 { font-size:14px; font-weight:500; color:var(--wp-sub); margin:14px 0 6px; text-transform:uppercase; letter-spacing:.5px; }
  .pages { display:flex; flex-wrap:wrap; gap:10px; }
  .page { border:1px solid var(--wp-line); border-radius:10px; padding:10px 14px; cursor:pointer; min-width:180px; }
  .page:hover, .page.sel { border-color:var(--wp-pri); background: rgba(3,169,244,.06); }
  .page b { display:block; } .page small { color:var(--wp-sub); }
  .page.new { border-style:dashed; display:flex; align-items:center; justify-content:center; color:var(--wp-pri); font-weight:500; }
  .grid { display:grid; grid-template-columns: 1fr 1fr; gap:10px 14px; }
  .grid .full { grid-column: 1 / -1; }
  label.f { display:flex; flex-direction:column; gap:3px; font-size:12px; color:var(--wp-sub); }
  label.f.row { flex-direction:row; align-items:center; gap:8px; font-size:14px; color:var(--wp-txt); padding-top:14px; }
  input[type=text], input[type=number], select { font:inherit; font-size:14px; color:var(--wp-txt); background:var(--wp-card); border:1px solid var(--wp-line); border-radius:6px; padding:7px 9px; width:100%; min-width:0; }
  input:focus, select:focus { outline:none; border-color:var(--wp-pri); }
  input[type=checkbox] { width:18px; height:18px; accent-color:var(--wp-pri); }
  button { font:inherit; font-size:14px; font-weight:500; border:0; border-radius:6px; padding:8px 14px; cursor:pointer; background:var(--wp-pri); color:#fff; text-transform:uppercase; letter-spacing:.3px; }
  button.sec { background:transparent; color:var(--wp-pri); border:1px solid var(--wp-pri); }
  button.txt { background:transparent; color:var(--wp-pri); padding:6px 8px; }
  button.danger { background:transparent; color:var(--wp-red); border:1px solid var(--wp-red); }
  button:disabled { opacity:.45; cursor:default; }
  button.ic { padding:4px; width:28px; height:28px; background:transparent; color:var(--wp-sub); text-transform:none; }
  button.ic:hover { color:var(--wp-txt); background:rgba(128,128,128,.12); }
  button.ic svg { width:20px; height:20px; fill:currentColor; }
  .bar { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:12px; }
  .bar .sp { flex:1; }
  /* tiles */
  .tiles { display:flex; flex-direction:column; gap:8px; }
  .tile { border:1px solid var(--wp-line); border-radius:10px; }
  .tile .hd { display:flex; align-items:center; gap:8px; padding:8px 10px; cursor:pointer; }
  .tile .hd .sw { width:28px; height:28px; border-radius:8px; display:flex; align-items:center; justify-content:center; color:#fff; flex:none; }
  .tile .hd .sw svg { width:18px; height:18px; fill:currentColor; }
  .tile .hd .nm { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .tile .hd .nm small { color:var(--wp-sub); margin-left:6px; }
  .tile .bd { display:none; padding:4px 12px 12px; border-top:1px solid var(--wp-line); }
  .tile.open .bd { display:block; }
  .ents { display:flex; flex-direction:column; gap:6px; margin-top:6px; }
  .ents .e { display:grid; grid-template-columns: 1fr 1fr 28px; gap:6px; align-items:center; }
  /* entity picker */
  .ep { position:relative; }
  .ep .dd { position:absolute; left:0; right:0; top:100%; z-index:20; background:var(--wp-card); border:1px solid var(--wp-line); border-radius:8px; box-shadow:0 4px 14px rgba(0,0,0,.2); max-height:260px; overflow:auto; display:none; }
  .ep .dd.show { display:block; }
  .ep .dd div { padding:6px 10px; cursor:pointer; font-size:13px; }
  .ep .dd div small { display:block; color:var(--wp-sub); font-size:11px; }
  .ep .dd div:hover, .ep .dd div.hl { background:rgba(3,169,244,.12); }
  /* icon picker */
  .ip { position:relative; }
  .ip .cur { display:flex; align-items:center; gap:8px; border:1px solid var(--wp-line); border-radius:6px; padding:5px 9px; cursor:pointer; font-size:14px; color:var(--wp-txt); background:var(--wp-card); }
  .ip .cur svg { width:22px; height:22px; fill:currentColor; }
  .ip .pop { position:absolute; left:0; top:100%; z-index:21; width:320px; background:var(--wp-card); border:1px solid var(--wp-line); border-radius:10px; box-shadow:0 4px 14px rgba(0,0,0,.2); padding:8px; display:none; }
  .ip .pop.show { display:block; }
  .ip .pop .g { display:grid; grid-template-columns: repeat(8, 1fr); gap:4px; max-height:220px; overflow:auto; margin-top:8px; }
  .ip .pop .g div { aspect-ratio:1; display:flex; align-items:center; justify-content:center; border-radius:6px; cursor:pointer; color:var(--wp-txt); }
  .ip .pop .g div:hover { background:rgba(3,169,244,.15); }
  .ip .pop .g div.sel { background:var(--wp-pri); color:#fff; }
  .ip .pop .g svg { width:22px; height:22px; fill:currentColor; }
  .sw-sel { display:flex; gap:6px; flex-wrap:wrap; padding-top:4px; }
  .sw-sel i { width:24px; height:24px; border-radius:12px; cursor:pointer; border:2px solid transparent; }
  .sw-sel i.sel { border-color:var(--wp-txt); }
  /* preview */
  .pv { position:sticky; top:0; }
  .pv .frame { position:relative; overflow:hidden; border-radius:14px; background:#000; box-shadow:0 2px 10px rgba(0,0,0,.3); }
  .pv iframe { border:0; position:absolute; left:0; top:0; transform-origin:0 0; background:#fff; }
  .pv .note { font-size:12px; color:var(--wp-sub); margin-top:8px; }
  code { background:rgba(128,128,128,.15); padding:2px 6px; border-radius:4px; font-size:13px; word-break:break-all; }
  .url { display:flex; gap:8px; align-items:center; margin-top:8px; flex-wrap:wrap; }
  /* dialog */
  .dlg { position:fixed; inset:0; background:rgba(0,0,0,.45); display:flex; align-items:center; justify-content:center; z-index:100; }
  .dlg .box { background:var(--wp-card); color:var(--wp-txt); border-radius:14px; padding:22px; width:440px; max-width:94%; }
  .dlg .box h2 { margin:0 0 8px; font-size:20px; font-weight:500; }
  .dlg .box p { color:var(--wp-sub); font-size:14px; margin:6px 0; }
  .dlg .code { font-size:48px; font-weight:700; letter-spacing:10px; text-align:center; margin:14px 0; font-variant-numeric:tabular-nums; }
  .dlg ol { font-size:14px; padding-left:20px; color:var(--wp-txt); } .dlg ol li { margin:4px 0; }
  .toast { position:fixed; left:50%; bottom:24px; transform:translateX(-50%); background:#323232; color:#fff; padding:10px 18px; border-radius:8px; font-size:14px; z-index:101; opacity:0; transition:opacity .2s; pointer-events:none; }
  .toast.show { opacity:1; }
  .empty { color:var(--wp-sub); font-size:14px; padding:6px 0; }
  .hint { font-size:12px; color:var(--wp-sub); margin:4px 0 0; }
`;

class WallPagePanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.pages = []; this.icons = {}; this.layout = null; this.slug = null; this.dirty = false; this.open = {}; this.loaded = false; this.renderTimer = null; this.previewHtml = '';
    this.openPicker = null;
    this._onDocClick = ev => { const p = ev.composedPath(); if (this.openPicker && !p.includes(this.openPicker)) { this.openPicker.classList.remove('show'); this.openPicker = null; } };
  }
  set hass(h) { this._hass = h; if (!this.loaded && h) { this.loaded = true; this.boot(); } }
  get hass() { return this._hass; }
  set narrow(n) { this._narrow = n; this.$('.cols') && this.$('.cols').classList.toggle('narrow', !!n); }
  set panel(p) { this._panel = p; }
  $(s) { return this.shadowRoot.querySelector(s); }
  $$(s) { return [...this.shadowRoot.querySelectorAll(s)]; }

  connectedCallback() {
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
      <div class="top"><ha-menu-button class="mb"></ha-menu-button><span>Wall dashboard</span><span class="sp"></span><span class="v" id="ver"></span></div>
      <div class="wrap"><div id="pages"></div><div class="cols${this._narrow ? ' narrow' : ''}"><div id="editor"></div><div id="preview"></div></div></div>
      <div class="toast" id="toast"></div><div id="dlg"></div>`;
    const mb = this.$('ha-menu-button'); if (mb) { mb.hass = this._hass; mb.narrow = this._narrow; }
    document.addEventListener('click', this._onDocClick, true);
    window.addEventListener('resize', () => this.fitPreview());
    if (this._hass && !this.loaded) { this.loaded = true; this.boot(); }
  }
  disconnectedCallback() { document.removeEventListener('click', this._onDocClick, true); }

  async boot() {
    try {
      const [list, ic] = await Promise.all([this.hass.callWS({ type: 'wallpage/list' }), this.hass.callWS({ type: 'wallpage/icons' })]);
      this.pages = list.pages; this.icons = ic.icons; this.baseUrl = list.base_url || location.origin;
      const v = this.$('#ver'); if (v) v.textContent = 'v' + list.version;
    } catch (e) { this.toast('Could not load: ' + (e.message || e)); }
    this.renderPages();
    if (this.pages.length === 1 && !this.layout) this.select(this.pages[0].slug);
  }
  async reload() { const list = await this.hass.callWS({ type: 'wallpage/list' }); this.pages = list.pages; this.renderPages(); }
  toast(t) { const el = this.$('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(this._tt); this._tt = setTimeout(() => el.classList.remove('show'), 2600); }
  svg(n) { return `<svg viewBox="0 0 24 24"><path d="${this.icons[n] || this.icons.help || ''}"/></svg>`; }
  entityName(id) { const s = this.hass && this.hass.states[id]; return s && s.attributes.friendly_name || id; }

  // ------------------------------------------------------------------ page list
  renderPages() {
    const el = this.$('#pages'); if (!el) return;
    el.innerHTML = `<div class="card"><h2>Pages <span class="sp"></span></h2><div class="pages">
      ${this.pages.map(p => `<div class="page${p.slug === this.slug ? ' sel' : ''}" data-slug="${esc(p.slug)}"><b>${esc(p.layout.name)}</b><small>${p.layout.width} × ${p.layout.height} · ${p.generated ? 'generated ' + p.generated.replace('T', ' ') : 'not generated yet'}</small></div>`).join('')}
      <div class="page new" id="new">+ New page</div></div>
      ${this.pages.length ? '' : '<p class="hint">A wall page is one small HTML file that talks to Home Assistant directly. It loads instantly on slow displays such as the Shelly Wall Display. Create a page, add tiles, generate it, then pair the display with a 6-digit code.</p>'}</div>`;
    el.querySelectorAll('.page[data-slug]').forEach(d => d.addEventListener('click', () => this.select(d.dataset.slug)));
    el.querySelector('#new').addEventListener('click', () => this.select(null));
  }
  select(slug) {
    if (this.dirty && !confirm('Discard unsaved changes?')) return;
    this.slug = slug; this.dirty = false; this.open = {};
    const p = this.pages.find(x => x.slug === slug);
    this.layout = p ? JSON.parse(JSON.stringify(p.layout)) : newLayout();
    if (!p) { this.layout.name = 'New page'; }
    this.renderPages(); this.renderEditor(); this.renderPreview(true);
  }
  touch() { this.dirty = true; this.schedulePreview(); const b = this.$('#save'); if (b) b.disabled = false; }

  // ------------------------------------------------------------------ editor
  renderEditor() {
    const L = this.layout, ed = this.$('#editor'); if (!L) { ed.innerHTML = ''; return; }
    const sizeKey = SIZES.some(s => s[0] === L.width + 'x' + L.height) ? L.width + 'x' + L.height : 'custom';
    const saved = this.pages.find(x => x.slug === this.slug);
    if (!L.bg) L.bg = newBg(); const B = L.bg, isCustom = B.type !== 'preset';
    ed.innerHTML = `
      <div class="card"><h2>${this.slug ? 'Edit page' : 'New page'}<span class="sp"></span>${this.slug ? `<button class="danger" id="del">Delete</button>` : ''}</h2>
        <div class="grid">
          <label class="f">Name<input type="text" id="name" value="${esc(L.name)}" maxlength="40"></label>
          <label class="f">Title shown on the page<input type="text" id="title" value="${esc(L.title)}" maxlength="40"></label>
          <label class="f">Display size<select id="size">${SIZES.map(s => `<option value="${s[0]}"${s[0] === sizeKey ? ' selected' : ''}>${s[1]}</option>`).join('')}</select></label>
          <div class="grid" style="gap:8px"><label class="f">Width<input type="number" id="width" value="${L.width}" min="200" max="4000"${sizeKey !== 'custom' ? ' disabled' : ''}></label><label class="f">Height<input type="number" id="height" value="${L.height}" min="200" max="4000"${sizeKey !== 'custom' ? ' disabled' : ''}></label></div>
          <label class="f">Theme<select id="theme">${THEMES.map(t => `<option value="${t[0]}"${t[0] === (isCustom ? 'custom' : L.theme) ? ' selected' : ''}>${t[1]}</option>`).join('')}</select></label>
          ${isCustom ? `<div class="full grid" id="bgbox" style="border:1px solid var(--wp-line);border-radius:10px;padding:10px 12px">
            <label class="f">Background<select id="bg_type"><option value="color"${B.type === 'color' ? ' selected' : ''}>Plain colour</option><option value="gradient"${B.type === 'gradient' ? ' selected' : ''}>Gradient</option><option value="image"${B.type === 'image' ? ' selected' : ''}>Image</option></select></label>
            <label class="f">Text<select id="bg_text"><option value="dark"${B.text === 'dark' ? ' selected' : ''}>Dark text (light background)</option><option value="light"${B.text === 'light' ? ' selected' : ''}>Light text (dark background)</option></select></label>
            <label class="f">${B.type === 'image' ? 'Colour behind the image' : 'Colour'}<input type="color" id="bg_color" value="${B.color}" style="height:36px;padding:2px"></label>
            ${B.type === 'gradient' ? `<label class="f">Second colour<input type="color" id="bg_color2" value="${B.color2}" style="height:36px;padding:2px"></label><label class="f">Angle (degrees)<input type="number" id="bg_angle" value="${B.angle}" min="0" max="360"></label>` : ''}
            ${B.type === 'image' ? `<label class="f full">Image address<input type="text" id="bg_image" value="${esc(B.image)}" placeholder="/local/wall.jpg  (put the file in config/www)" maxlength="300"></label>` : ''}
          </div>` : ''}
          <div class="grid" style="gap:8px"><label class="f">Tile columns<select id="columns">${[1, 2, 3, 4].map(n => `<option value="${n}"${n === L.columns ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="f">Tile rows<select id="rows">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}"${n === (L.rows || 2) ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>
          <label class="f">Sleep after (seconds, 0 = never)<input type="number" id="sleep_after" value="${L.sleep_after}" min="0" max="3600"></label>
          <label class="f">Sleep screen<select id="sleep_clock"><option value="digital"${L.sleep_clock === 'digital' ? ' selected' : ''}>Big digital clock</option><option value="analog"${L.sleep_clock === 'analog' ? ' selected' : ''}>Analog clock</option></select></label>
          <label class="f row"><input type="checkbox" id="clock"${L.clock ? ' checked' : ''}> Show the clock in the header</label>
        </div>
        <h3>Header</h3>
        <div class="grid">
          ${this.picker('h_outside', 'Outside temperature (weather or sensor)', L.header.outside, ['weather', 'sensor'])}
          ${this.picker('h_temp', 'Room temperature', L.header.temp, ['sensor', 'climate'])}
          ${this.picker('h_humidity', 'Humidity', L.header.humidity, ['sensor'])}
        </div>
        <h3>Doorbell</h3>
        <div class="grid">
          ${this.picker('doorbell', 'Doorbell sensor (opens the first camera tile)', L.doorbell, ['binary_sensor', 'event', 'input_boolean'])}
          <label class="f row"><input type="checkbox" id="chime"${L.chime ? ' checked' : ''}> Play a chime</label>
        </div>
      </div>
      <div class="card"><h2>Status row <span class="sp"></span><small style="font-weight:400;color:var(--wp-sub)">${L.status.length}/6 small tiles</small></h2>
        <div class="tiles" id="status"></div>
        <div class="bar"><button class="sec" id="add-status"${L.status.length >= 6 ? ' disabled' : ''}>+ Add status tile</button></div></div>
      <div class="card"><h2>Action tiles <span class="sp"></span><small style="font-weight:400;color:var(--wp-sub)" id="cellcount"></small></h2>
        <div class="tiles" id="actions"></div>
        <div class="bar"><button class="sec" id="add-action"${L.actions.length >= 12 ? ' disabled' : ''}>+ Add tile</button></div></div>
      <div class="card"><h2>Publish</h2>
        <div class="bar"><button id="save"${this.dirty ? '' : ' disabled'}>Save</button><button class="sec" id="gen"${this.slug ? '' : ' disabled'}>Generate page</button><button class="sec" id="pair"${saved && saved.generated ? '' : ' disabled'}>Pairing code</button><span class="sp"></span><button class="txt" id="revoke"${saved && saved.has_token ? '' : ' disabled'}>Revoke token</button></div>
        ${saved && saved.generated ? `<div class="url">Page: <code id="pageurl">${esc((this.baseUrl || location.origin) + saved.url)}</code><button class="txt" id="openpage">Open</button><button class="txt" id="copyurl">Copy</button></div>
          <p class="hint">Enter this address on the display, then pair it with a code. Each page has its own non-admin Home Assistant user, so a display can only see the entities you put on the page. Revoke the token if a display is lost.</p>` : '<p class="hint">Save, then press Generate to write the HTML file. After that you get the address and a pairing code for the display.</p>'}
      </div>`;
    this.renderTiles('status'); this.renderTiles('actions'); this.renderCount();
    // simple fields
    const bind = (id, fn) => { const el = ed.querySelector('#' + id); el.addEventListener('input', () => { fn(el); this.touch(); }); el.addEventListener('change', () => { fn(el); this.touch(); }); };
    bind('name', el => { L.name = el.value; });
    bind('title', el => { L.title = el.value; });
    ed.querySelector('#theme').addEventListener('change', ev => { const v = ev.target.value; if (v === 'custom') { if (L.bg.type === 'preset') L.bg.type = 'color'; } else { L.theme = v; L.bg.type = 'preset'; } this.renderEditor(); this.touch(); });
    if (isCustom) {
      ed.querySelector('#bg_type').addEventListener('change', ev => { B.type = ev.target.value; this.renderEditor(); this.touch(); });
      bind('bg_text', el => { B.text = el.value; });
      bind('bg_color', el => { B.color = el.value; });
      if (ed.querySelector('#bg_color2')) bind('bg_color2', el => { B.color2 = el.value; });
      if (ed.querySelector('#bg_angle')) bind('bg_angle', el => { B.angle = +el.value || 0; });
      if (ed.querySelector('#bg_image')) bind('bg_image', el => { B.image = el.value.trim(); });
    }
    bind('columns', el => { L.columns = +el.value; this.renderCount(); });
    bind('rows', el => { L.rows = +el.value; this.renderCount(); });
    bind('sleep_after', el => { L.sleep_after = +el.value || 0; });
    bind('sleep_clock', el => { L.sleep_clock = el.value; });
    bind('clock', el => { L.clock = el.checked; });
    bind('chime', el => { L.chime = el.checked; });
    bind('width', el => { L.width = +el.value || 480; this.fitPreview(); });
    bind('height', el => { L.height = +el.value || 480; this.fitPreview(); });
    ed.querySelector('#size').addEventListener('change', ev => { const v = ev.target.value; const w = ed.querySelector('#width'), h = ed.querySelector('#height');
      if (v === 'custom') { w.disabled = h.disabled = false; } else { const [x, y] = v.split('x').map(Number); L.width = x; L.height = y; w.value = x; h.value = y; w.disabled = h.disabled = true; } this.touch(); this.fitPreview(); });
    this.bindPicker('h_outside', v => L.header.outside = v); this.bindPicker('h_temp', v => L.header.temp = v); this.bindPicker('h_humidity', v => L.header.humidity = v); this.bindPicker('doorbell', v => L.doorbell = v);
    ed.querySelector('#add-status').addEventListener('click', () => { const t = newTile('sensor'); t.big = true; L.status.push(t); this.open[t.id] = true; this.renderEditor(); this.touch(); });
    ed.querySelector('#add-action').addEventListener('click', () => { const t = newTile('light'); L.actions.push(t); this.open[t.id] = true; this.renderEditor(); this.touch(); });
    ed.querySelector('#save').addEventListener('click', () => this.save());
    ed.querySelector('#gen').addEventListener('click', () => this.generate());
    ed.querySelector('#pair').addEventListener('click', () => this.pair());
    ed.querySelector('#revoke').addEventListener('click', () => this.revoke());
    const del = ed.querySelector('#del'); if (del) del.addEventListener('click', () => this.remove());
    const op = ed.querySelector('#openpage'); if (op) op.addEventListener('click', () => window.open(location.origin + saved.url, '_blank'));
    const cp = ed.querySelector('#copyurl'); if (cp) cp.addEventListener('click', () => { navigator.clipboard.writeText(ed.querySelector('#pageurl').textContent).then(() => this.toast('Copied')); });
  }

  renderCount() {
    const L = this.layout, el = this.$('#cellcount'); if (!el || !L) return;
    const cells = L.actions.reduce((n, t) => n + ((t.size || '1x1')[0] === '2' ? 2 : 1) * ((t.size || '1x1')[2] === '2' ? 2 : 1), 0), fit = L.columns * (L.rows || 2);
    el.textContent = `${L.actions.length}/12 tiles · ${cells} of ${fit} cells used (${L.columns} × ${L.rows || 2})`; el.style.color = cells > fit ? 'var(--wp-red)' : '';
  }
  renderTiles(kind) {
    const L = this.layout, list = L[kind], box = this.$('#' + kind);
    box.innerHTML = list.length ? '' : `<div class="empty">${kind === 'status' ? 'Small tiles across the top: temperatures, open windows, the alarm state…' : 'Big tiles the user taps: lights, switches, scenes, the thermostat, cameras…'}</div>`;
    list.forEach((t, i) => {
      const d = document.createElement('div'); d.className = 'tile' + (this.open[t.id] ? ' open' : ''); d.dataset.id = t.id;
      const T = TYPES[t.type] || TYPES.switch;
      d.innerHTML = `<div class="hd"><div class="sw" style="background:${COLORS[t.color] || COLORS.yellow}">${this.svg(t.icon)}</div><div class="nm">${esc(t.name || '(no name)')}<small>${T.label}${t.entity ? ' · ' + esc(t.entity) : ''}${kind === 'actions' && t.size && t.size !== '1x1' ? ' · ' + t.size.replace('x', ' × ') : ''}</small></div>
          <button class="ic" data-act="up" title="Move up"${i === 0 ? ' disabled' : ''}>${this.svg('chevron-up')}</button><button class="ic" data-act="down" title="Move down"${i === list.length - 1 ? ' disabled' : ''}>${this.svg('chevron-down')}</button><button class="ic" data-act="rm" title="Remove">${this.svg('close')}</button></div>
        <div class="bd">${this.tileForm(t, kind)}</div>`;
      d.querySelector('.hd').addEventListener('click', ev => { if (ev.target.closest('button')) return; this.open[t.id] = !this.open[t.id]; d.classList.toggle('open', this.open[t.id]); });
      d.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); const a = b.dataset.act;
        if (a === 'rm') list.splice(i, 1); else if (a === 'up') { [list[i - 1], list[i]] = [list[i], list[i - 1]]; } else if (a === 'down') { [list[i + 1], list[i]] = [list[i], list[i + 1]]; }
        this.renderEditor(); this.touch(); }));
      this.bindTileForm(d, t, kind);
      box.appendChild(d);
    });
  }
  tileForm(t, kind) {
    const T = TYPES[t.type] || TYPES.switch, k = t.id;
    let opts = '';
    if (t.type === 'light') opts = `<label class="f row"><input type="checkbox" id="${k}_slider"${t.slider ? ' checked' : ''}> Brightness slider on the tile (hold for a big slider)</label>`;
    if (t.type === 'alarm') opts = `<label class="f">Arm button<select id="${k}_arm"><option value="arm_home"${t.arm_mode === 'arm_home' ? ' selected' : ''}>Arm home</option><option value="arm_away"${t.arm_mode === 'arm_away' ? ' selected' : ''}>Arm away</option><option value="arm_night"${t.arm_mode === 'arm_night' ? ' selected' : ''}>Arm night</option></select></label>`;
    if (t.type === 'camera') opts = `<label class="f">Snapshot every (seconds)<input type="number" id="${k}_interval" value="${t.interval}" min="0.3" max="30" step="0.1"></label>`;
    if (t.type === 'sensor') opts = `<label class="f row"><input type="checkbox" id="${k}_big"${t.big ? ' checked' : ''}> Show the value big instead of the icon</label>`;
    const ents = t.type === 'group' ? `<div class="full"><div class="hint">Entities in the list (tap a row to toggle lights, switches, locks and covers)</div><div class="ents" id="${k}_ents">
        ${(t.entities || []).map((e, i) => `<div class="e">${this.picker(`${k}_e${i}`, '', e.entity, T.domains, true)}<input type="text" id="${k}_n${i}" placeholder="Name" value="${esc(e.name)}" maxlength="40"><button class="ic" data-rme="${i}">${this.svg('close')}</button></div>`).join('')}
        </div><div class="bar" style="margin-top:6px"><button class="txt" id="${k}_adde">+ Add entity</button></div></div>`
      : this.picker(`${k}_entity`, 'Entity', t.entity, T.domains);
    return `<div class="grid">
      <label class="f">Type<select id="${k}_type">${Object.entries(TYPES).map(([v, x]) => `<option value="${v}"${v === t.type ? ' selected' : ''}>${x.label}</option>`).join('')}</select></label>
      ${ents}
      <label class="f">Name<input type="text" id="${k}_name" value="${esc(t.name)}" maxlength="40"></label>
      ${t.type === 'button' || t.type === 'camera' || (t.type === 'sensor' && t.big) ? `<label class="f">Subtitle<input type="text" id="${k}_sub" value="${esc(t.sub)}" maxlength="60"></label>` : '<div></div>'}
      ${t.type === 'climate' || (t.type === 'sensor' && t.big) ? '<div></div>' : `<label class="f">Icon<div class="ip" id="${k}_ip"><div class="cur">${this.svg(t.icon)}<span>${esc(t.icon)}</span></div><div class="pop"><input type="text" placeholder="Search icons…"><div class="g"></div></div></div></label>`}
      <label class="f">Colour<div class="sw-sel" id="${k}_col">${Object.entries(COLORS).map(([n, c]) => `<i style="background:${c}" data-c="${n}" title="${n}" class="${n === t.color ? 'sel' : ''}"></i>`).join('')}</div></label>
      ${kind === 'actions' ? `<label class="f">Tile size<select id="${k}_size">${SIZES_T.map(x => `<option value="${x[0]}"${x[0] === (t.size || '1x1') ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></label>` : ''}
      ${opts ? `<div class="full">${opts}</div>` : ''}
    </div>`;
  }
  bindTileForm(d, t, kind) {
    const k = t.id, q = s => d.querySelector('#' + s);
    q(k + '_type').addEventListener('change', ev => { const nt = ev.target.value; const T = TYPES[nt]; t.type = nt; t.icon = T.icon; t.color = T.color; if (nt !== 'group') t.entities = []; if (!T.domains.includes((t.entity || '').split('.')[0])) t.entity = ''; t.slider = nt === 'light'; t.big = kind === 'status' && nt === 'sensor'; this.renderEditor(); this.touch(); });
    q(k + '_name').addEventListener('input', ev => { t.name = ev.target.value; d.querySelector('.hd .nm').firstChild.textContent = t.name || '(no name)'; this.touch(); });
    const sub = q(k + '_sub'); if (sub) sub.addEventListener('input', ev => { t.sub = ev.target.value; this.touch(); });
    const sl = q(k + '_slider'); if (sl) sl.addEventListener('change', ev => { t.slider = ev.target.checked; this.touch(); });
    const arm = q(k + '_arm'); if (arm) arm.addEventListener('change', ev => { t.arm_mode = ev.target.value; this.touch(); });
    const iv = q(k + '_interval'); if (iv) iv.addEventListener('input', ev => { t.interval = +ev.target.value || 1; this.touch(); });
    const sz = q(k + '_size'); if (sz) sz.addEventListener('change', ev => { t.size = ev.target.value; this.renderCount(); this.touch(); });
    const big = q(k + '_big'); if (big) big.addEventListener('change', ev => { t.big = ev.target.checked; this.renderEditor(); this.touch(); });
    q(k + '_col').querySelectorAll('i').forEach(i => i.addEventListener('click', () => { t.color = i.dataset.c; q(k + '_col').querySelectorAll('i').forEach(x => x.classList.toggle('sel', x === i)); d.querySelector('.hd .sw').style.background = COLORS[t.color]; this.touch(); }));
    if (t.type === 'group') {
      (t.entities || []).forEach((e, i) => {
        this.bindPicker(`${k}_e${i}`, v => { e.entity = v; if (!e.name) { e.name = this.entityName(v); const n = q(`${k}_n${i}`); if (n) n.value = e.name; } }, d);
        q(`${k}_n${i}`).addEventListener('input', ev => { e.name = ev.target.value; this.touch(); });
      });
      d.querySelectorAll('[data-rme]').forEach(b => b.addEventListener('click', () => { t.entities.splice(+b.dataset.rme, 1); this.renderEditor(); this.touch(); }));
      q(k + '_adde').addEventListener('click', () => { t.entities.push({ entity: '', name: '' }); this.renderEditor(); this.touch(); });
    } else {
      this.bindPicker(`${k}_entity`, v => { t.entity = v; if (!t.name && v) { t.name = this.entityName(v); q(k + '_name').value = t.name; } d.querySelector('.hd .nm small').textContent = TYPES[t.type].label + (v ? ' · ' + v : ''); }, d);
    }
    const ip = q(k + '_ip'); if (ip) this.bindIconPicker(ip, t.icon, n => { t.icon = n; ip.querySelector('.cur').innerHTML = this.svg(n) + `<span>${esc(n)}</span>`; d.querySelector('.hd .sw').innerHTML = this.svg(n); this.touch(); });
  }

  // entity picker: text input + filtered dropdown of hass.states
  picker(id, label, value, domains, bare) {
    const inp = `<div class="ep" id="${id}" data-domains="${domains.join(',')}"><input type="text" placeholder="${bare ? 'entity' : 'Type to search… (leave empty for none)'}" value="${esc(value)}" autocomplete="off"><div class="dd"></div></div>`;
    return bare ? inp : `<label class="f">${label}${inp}</label>`;
  }
  bindPicker(id, onPick, root) {
    const ep = (root || this.shadowRoot).querySelector('#' + id); if (!ep) return;
    const inp = ep.querySelector('input'), dd = ep.querySelector('.dd'), domains = ep.dataset.domains.split(',');
    const fill = () => {
      const q = inp.value.toLowerCase().trim(), all = Object.values(this.hass.states).filter(s => domains.includes(s.entity_id.split('.')[0]));
      const hits = all.filter(s => !q || s.entity_id.includes(q) || (s.attributes.friendly_name || '').toLowerCase().includes(q)).slice(0, 40);
      dd.innerHTML = hits.map(s => `<div data-e="${esc(s.entity_id)}">${esc(s.attributes.friendly_name || s.entity_id)}<small>${esc(s.entity_id)}</small></div>`).join('') || '<div><small>No match</small></div>';
      dd.querySelectorAll('[data-e]').forEach(x => x.addEventListener('mousedown', ev => { ev.preventDefault(); inp.value = x.dataset.e; onPick(x.dataset.e); dd.classList.remove('show'); this.touch(); }));
      dd.classList.add('show');
    };
    inp.addEventListener('focus', fill); inp.addEventListener('input', () => { fill(); onPick(inp.value.trim()); this.touch(); });
    inp.addEventListener('blur', () => setTimeout(() => dd.classList.remove('show'), 150));
  }
  bindIconPicker(ip, current, onPick) {
    const cur = ip.querySelector('.cur'), pop = ip.querySelector('.pop'), q = pop.querySelector('input'), g = pop.querySelector('.g');
    const names = Object.keys(this.icons).sort();
    const fill = () => { const s = q.value.toLowerCase().trim(); const hits = names.filter(n => !s || n.includes(s)).slice(0, 160);
      g.innerHTML = hits.map(n => `<div data-n="${n}" title="${n}" class="${n === current ? 'sel' : ''}">${this.svg(n)}</div>`).join('');
      g.querySelectorAll('[data-n]').forEach(x => x.addEventListener('click', () => { current = x.dataset.n; onPick(current); pop.classList.remove('show'); this.openPicker = null; })); };
    cur.addEventListener('click', () => { if (this.openPicker && this.openPicker !== pop) this.openPicker.classList.remove('show'); pop.classList.toggle('show'); this.openPicker = pop.classList.contains('show') ? pop : null; if (this.openPicker) { q.value = ''; fill(); q.focus(); } });
    q.addEventListener('input', fill);
  }

  // ------------------------------------------------------------------ preview
  renderPreview(reset) {
    const pv = this.$('#preview'); if (!this.layout) { pv.innerHTML = ''; return; }
    if (reset || !pv.querySelector('iframe')) {
      pv.innerHTML = `<div class="card pv"><h2>Preview</h2><div class="frame"><iframe id="frame" sandbox="allow-scripts allow-same-origin"></iframe></div>
        <p class="note">Live: this preview talks to Home Assistant with your own session. Tiles really switch things. The generated page uses its own restricted user instead.</p></div>`;
      this.$('#frame').addEventListener('load', () => this.sendToken());
    }
    this.schedulePreview(0);
  }
  schedulePreview(ms = 500) { clearTimeout(this.renderTimer); this.renderTimer = setTimeout(() => this.updatePreview(), ms); }
  async updatePreview() {
    if (!this.layout) return;
    try { const r = await this.hass.callWS({ type: 'wallpage/render', layout: this.layout }); const f = this.$('#frame'); if (!f) return; if (r.html !== this.previewHtml) { this.previewHtml = r.html; f.srcdoc = r.html; } this.fitPreview(); }
    catch (e) { this.toast('Preview failed: ' + (e.message || e)); }
  }
  sendToken() { const f = this.$('#frame'); if (f && f.contentWindow && this.hass.auth && this.hass.auth.data) f.contentWindow.postMessage({ type: 'wallpage-token', token: this.hass.auth.data.access_token, url: location.origin }, '*'); }
  fitPreview() {
    const f = this.$('#frame'), fr = this.$('.pv .frame'); if (!f || !fr || !this.layout) return;
    const W = this.layout.width || 480, H = this.layout.height || 480, avail = fr.clientWidth || 400, s = Math.min(1, avail / W);
    f.style.width = W + 'px'; f.style.height = H + 'px'; f.style.transform = `scale(${s})`; fr.style.height = Math.round(H * s) + 'px';
  }

  // ------------------------------------------------------------------ actions
  async save() {
    const L = this.layout; if (!L.name.trim()) { this.toast('Give the page a name'); return; }
    try {
      const r = await this.hass.callWS({ type: 'wallpage/save', layout: L, slug: this.slug || undefined });
      this.slug = r.slug; this.layout = JSON.parse(JSON.stringify(r.layout)); this.dirty = false;
      await this.reload(); this.renderEditor(); this.toast('Saved');
    } catch (e) { this.toast('Save failed: ' + (e.message || e)); }
  }
  async generate() {
    if (this.dirty) await this.save(); if (!this.slug) return;
    try { const r = await this.hass.callWS({ type: 'wallpage/generate', slug: this.slug }); await this.reload(); this.renderEditor(); this.toast('Page written: ' + r.path); }
    catch (e) { this.toast('Generate failed: ' + (e.message || e)); }
  }
  async pair() {
    try {
      const r = await this.hass.callWS({ type: 'wallpage/pair_code', slug: this.slug });
      const saved = this.pages.find(x => x.slug === this.slug);
      this.dialog(`<h2>Pair a display</h2>
        <ol><li>On the display open this address:<br><code>${esc(r.url)}</code></li>
        <li>The page asks for a code. Type:</li></ol>
        <div class="code">${r.code.slice(0, 3)} ${r.code.slice(3)}</div>
        <p>The code works once and expires in ${Math.round(r.expires_in / 60)} minutes. The display then keeps a token for the restricted user "Wall page: ${esc(saved ? saved.layout.name : '')}".</p>
        <p><b>Shelly Wall Display:</b> Settings → Screen → <i>Web page</i> (or <i>Kiosk</i> depending on firmware), enter the address, enable it. If your Home Assistant uses HTTPS with a self-signed certificate, use the plain http address on the LAN instead.</p>
        <div class="bar"><span class="sp"></span><button id="dlg-close">Done</button></div>`);
      await this.reload(); this.renderEditor();
    } catch (e) { this.toast('Could not create a code: ' + (e.message || e)); }
  }
  async revoke() {
    if (!confirm('Revoke the token of this page? Every display showing it must be paired again.')) return;
    try { await this.hass.callWS({ type: 'wallpage/revoke', slug: this.slug }); await this.reload(); this.renderEditor(); this.toast('Token revoked'); }
    catch (e) { this.toast('Revoke failed: ' + (e.message || e)); }
  }
  async remove() {
    if (!confirm('Delete this page, its file, its user and token?')) return;
    try { await this.hass.callWS({ type: 'wallpage/delete', slug: this.slug }); this.slug = null; this.layout = null; this.dirty = false; await this.reload(); this.renderEditor(); this.renderPreview(true); this.toast('Deleted'); }
    catch (e) { this.toast('Delete failed: ' + (e.message || e)); }
  }
  dialog(html) {
    const d = this.$('#dlg'); d.innerHTML = `<div class="dlg"><div class="box">${html}</div></div>`;
    const close = () => { d.innerHTML = ''; };
    d.querySelector('.dlg').addEventListener('click', ev => { if (ev.target === ev.currentTarget) close(); });
    const b = d.querySelector('#dlg-close'); if (b) b.addEventListener('click', close);
  }
}
customElements.define('wallpage-panel', WallPagePanel);
