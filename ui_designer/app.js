{
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KEY = 'nicfw-designer', VFOS = ['a', 'b', 'c'];

/* ------------------------------------------------------------------ the pretend radio */
// S0 is -147 dBm from 30 MHz up and -127 dBm below it, and an S unit is 6 dB
const floorDbm = hz => hz < 30e6 ? -127 : -147, minus = n => String(n).replace('-', '−');
const sUnit = db => Math.min(9, Math.floor(db / 6)), sText = db => `S${sUnit(db)}` + (db > 54 ? ` +${db - 54} dB` : '');
const vfo = (name, hz, tone, state, level, mode, number, group) => ({ channel_name: name, rx_frequency: hz, tx_frequency: hz, rx_tone: tone, tx_tone: tone, heard_tone: 0, state, smeter: sUnit(level), signal_level: level, dbm: level + floorDbm(hz), mode,
  channel_number: number, modulation: 0, bandwidth: 0, tx_power: 5, busy_lock: 0, reversed: 0, scramble: 0, pttid: 0, pttid_type: 0, group_name: group, group_number: number });
const freshRadio = () => ({ time: '21:47', voltage: 138, tx_time: 12, 'radio.squelch': 1, 'radio.step': 12500, enabled: 'abc', active: 'a',
  vfos: { a: vfo('Calling', 145500000, 885, 2, 42, 1, 1, 'Repeaters'), b: vfo('Repeater', 433125000, 0x8000 + 0o23, 1, 0, 0, 2, 'Group-02'), c: vfo('PMR 1', 446006250, 0, 1, 0, 1, 3, 'Group-03') } });

let store = { v: 1, layouts: { 'My main radio': SAMPLES['Main radio'] }, current: 'My main radio', radio: freshRadio(), sets: {} };
let editing = 'a', built = null, screen = null, index = 0, saved = true, startTime = performance.now();
const now = () => performance.now() - startTime;
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); saved = true; } catch { saved = false; } };

/* Earlier samples that were stored and never edited are replaced by the present ones. By a number made from their text */
const EARLIER = { '-1304418498': 'Main radio', '-1039812274': 'Three fixed VFOs', '-763440375': 'Main radio', '-1386814313': 'Three fixed VFOs', '-1546053715': 'Main radio', '1803348137': 'Three fixed VFOs', '-1869578137': 'Main radio', '-943861873': 'Main radio', '654121295': 'Three fixed VFOs', '-559366140': 'Main radio' };
const mark = s => { let n = 0; for (const c of s) n = (n * 31 + c.charCodeAt(0)) | 0; return n; };

/* What was stored, checked field by field so that an old or damaged copy still loads */
function adopt(d) {
  if (!d || typeof d !== 'object') return;
  const own = d.layouts && Object.entries(d.layouts).filter(([, s]) => typeof s === 'string');
  if (own && own.length) { store.layouts = Object.fromEntries(own.map(([k, t]) => [k, SAMPLES[EARLIER[mark(t)]] || t])); store.current = d.current in store.layouts ? d.current : own[0][0]; }
  if (d.sets && typeof d.sets === 'object') store.sets = d.sets;
  const R = store.radio, Q = d.radio || {};
  for (const k in R) if (k !== 'vfos' && typeof Q[k] === typeof R[k]) R[k] = Q[k];
  for (const v of VFOS) for (const k in R.vfos[v]) if (Q.vfos && Q.vfos[v] && typeof Q.vfos[v][k] === typeof R.vfos[v][k]) R.vfos[v][k] = Q.vfos[v][k];
  for (const v of VFOS) {                        // the S units always follow the signal level, which older copies don't have
    const V = R.vfos[v], P = Q.vfos && Q.vfos[v];
    if (P && P.signal_level === undefined && P.smeter >= 0) V.signal_level = P.smeter * 6;
    V.signal_level = Math.max(0, Math.min(94, Math.round(V.signal_level) || 0)); V.smeter = sUnit(V.signal_level); V.dbm = V.signal_level + floorDbm(V.rx_frequency);
  }
  for (const v of VFOS) for (const k in UI.LABELS) if (UI.LABELS[k][R.vfos[v][k]] === undefined) R.vfos[v][k] = freshRadio().vfos[v][k];      // a value that no longer exists
  if (!/^a?b?c?$/.test(R.enabled) || !R.enabled) R.enabled = 'abc';
  if (!R.enabled.includes(R.active)) R.active = R.enabled[0];
}

/* ------------------------------------------------------------------ preview */
const ctx = $('lcd').getContext('2d'), image = ctx.createImageData(320, 240), pixels = new Uint32Array(image.data.buffer);
const wide = Uint32Array.from({ length: 65536 }, (_, c) => 0xff000000 | Math.round((c & 31) * 255 / 31) << 16 | Math.round((c >> 5 & 63) * 255 / 63) << 8 | Math.round((c >> 11) * 255 / 31));
function show() { const f = UI.fb; for (let i = 0; i < 76800; i++) pixels[i] = wide[f[i]]; ctx.putImageData(image, 0, 0); }

function refresh() {                             // after any change of a value
  for (const v of VFOS) { const V = store.radio.vfos[v]; V.dbm = V.signal_level + floorDbm(V.rx_frequency); }
  if ($('o-dbm')) $('o-dbm').textContent = minus(store.radio.vfos[editing].dbm);
  if (!screen) return;
  const full = screen.first, d = screen.draw(store.radio, now());
  show();
  if (d.items || full) $('cost').textContent = `${full ? 'Whole screen' : 'Last change'}: ${d.items} element${d.items === 1 ? '' : 's'}, about ${d.ms < 10 ? d.ms.toFixed(1) : Math.round(d.ms)} ms on the radio`;
  else $('cost').textContent = 'Last change: nothing to redraw';
  warnings(); marks();
}
setInterval(() => { if (screen && screen.items.some(i => i.sc && i.sc.due <= now())) { screen.draw(store.radio, now()); show(); } }, 40);

function warnings() {
  const src = built.sources[index], line = i => src[i][0][0], list = [];
  for (const [it, t] of screen.warn) list.push([line(screen.items.indexOf(it)), t === null ? 'the icon runs off the screen, so it is not drawn' : `"${t}" runs off the screen, so some characters are not drawn`]);
  for (const [i, j] of screen.overlaps()) list.push([line(j), `overlaps the element on line ${line(i)}, which can leave marks when one of them changes`]);
  $('warnings').innerHTML = [...new Map(list.map(w => [w.join(), w])).values()].slice(0, 8).map(([n, t]) => `<li><button data-line="${n}">Line ${n}</button>${esc(t)}</li>`).join('');
}

/* ------------------------------------------------------------------ outlines, and finding the code of an element */
let hover = -1;
const visible = () => screen ? screen.items.map((it, i) => [it, i]).filter(([it]) => it.on && it.last) : [];
function marks() {
  if (!screen) { $('marks').innerHTML = ''; return; }
  const at = editor.getCursor().line + 1, src = built.sources[index], size = i => Math.min(...src[i].filter(([a, b]) => a <= at && at <= b).map(([a, b]) => b - a));
  const near = visible().map(([, i]) => [i, size(i)]), best = Math.min(...near.map(n => n[1])), whole = built.whole;
  const now = editor.hasFocus() && best < whole ? near.filter(n => n[1] === best).map(n => n[0]) : [];
  const box = (i, c) => { const [x, y, w, h] = screen.rect(screen.items[i]); return `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}"/>`; };
  $('marks').innerHTML = now.map(i => box(i, 'now')).join('') + (hover >= 0 && screen.items[hover] && screen.items[hover].last ? box(hover, '') : '');
}
const spot = e => { const r = $('lcd').getBoundingClientRect(); return [Math.floor((e.clientX - r.left) * 320 / r.width), Math.floor((e.clientY - r.top) * 240 / r.height)]; };
const itemAt = ([x, y]) => { const hit = visible().filter(([it]) => { const [a, b, w, h] = screen.rect(it); return a <= x && x < a + w && b <= y && y < b + h; }); return hit.length ? hit[hit.length - 1][1] : -1; };
$('lcd').addEventListener('pointermove', e => {
  const p = spot(e); hover = itemAt(p);
  $('at').textContent = `x ${p[0]}, y ${p[1]}` + (hover >= 0 ? `, line ${built.sources[index][hover][0][0]}` : '');
  marks();
});
$('lcd').addEventListener('pointerleave', () => { hover = -1; $('at').textContent = 'Click an element to find its code'; marks(); });
$('lcd').addEventListener('click', e => { const i = itemAt(spot(e)); if (i >= 0) goTo(built.sources[index][i][0][0]); });
function goTo(line) {
  tab('code');
  const text = editor.getLine(line - 1) || '';
  editor.focus(); editor.setCursor(line - 1, text.search(/\S|$/)); editor.scrollIntoView(null, 120);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-line]'); if (b) goTo(+b.dataset.line); });

/* ------------------------------------------------------------------ editor */
CodeMirror.defineSimpleMode('nicfw', {
  start: [
    { regex: /\/\/.*/, token: 'comment' }, { regex: /\/\*/, token: 'comment', next: 'comment' }, { regex: /"[^"]*"?/, token: 'string' },
    { regex: /#[0-9A-Fa-f]{6}\b|\d+(?:\.\d+)?/, token: 'number' },
    { regex: /(?:if|else|screen|area|view|row|text|box|circle|bar|meter|icon|font|setting)\b(?!\s*:)/, token: 'keyword' }, { regex: /color\b(?!\s*:)/, token: 'keyword' },
    { regex: /[A-Za-z_]\w*(?=\s*:(?!\s*[A-Z]+\s*;?\s*$))/, token: 'property' },
    { regex: /[A-Z][A-Z0-9_]+\b/, token: 'atom' },
    { regex: /(?:setting|active|inactive1|inactive2|vfo|a|b|c|radio)\.\w+/, token: 'variable-2' },
    { regex: /[A-Za-z_]\w*(?=\s*\()/, token: 'variable-3' }, { regex: /[A-Za-z_]\w*/, token: null },
    { regex: /[{(]/, indent: true }, { regex: /[})]/, dedent: true }],
  comment: [{ regex: /.*?\*\//, token: 'comment', next: 'start' }, { regex: /.*/, token: 'comment' }],
  meta: { lineComment: '//', electricChars: '}' }
});
const editor = CodeMirror.fromTextArea($('src'), { mode: 'nicfw', lineNumbers: true, matchBrackets: true, autoCloseBrackets: true, styleActiveLine: true, indentUnit: 2, tabSize: 2, inputStyle: 'contenteditable',
  extraKeys: { 'Ctrl-Space': cm => cm.showHint({ hint, completeSingle: false }), 'Ctrl-/': 'toggleComment', 'Cmd-/': 'toggleComment', Tab: cm => cm.somethingSelected() ? cm.indentSelection('add') : cm.replaceSelection('  '), 'Shift-Tab': 'indentLess', Esc: () => $('copy').focus() } });
editor.getInputField().setAttribute('aria-label', 'Layout code');

/* What can go at the cursor */
const ELEMENTS = ['text', 'icon', 'box', 'circle', 'bar', 'meter', 'row', 'area', 'if'];
const roles = UI.ROLES.slice(1);
function hint(cm) {
  const cur = cm.getCursor(), left = cm.getRange({ line: 0, ch: 0 }, cur), word = /[\w.#]*$/.exec(left)[0];
  const code = left.slice(0, left.length - word.length).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"[^"\n]*"/g, ' ');
  const all = cm.getValue(), named = k => [...all.matchAll(new RegExp(`\\b${k}\\s+([A-Za-z_]\\w*)`, 'g'))].map(m => m[1]);
  const stack = [];
  for (const m of code.matchAll(/([^{};]*)([{};])/g)) if (m[2] === '{') stack.push(m[1].trim()); else if (m[2] === '}') stack.pop();
  const kinds = stack.map(s => s.split(/[\s(]/)[0]), kind = kinds[kinds.length - 1], tail = /[^{};]*$/.exec(code)[0], prop = /^\s*(\w+)\s*:/.exec(tail);
  const inVfo = stack.some(s => /^(area|view)\b/.test(s)), settings = [...new Set([...named('setting'), ...Object.keys(UI.BUILTIN_SETTINGS)])], views = named('view'), fonts = named('font');
  const funcs = [...all.matchAll(/\bcolor\s+(\w+)\s*\(/g)].map(m => m[1]), colors = [...UI.BUILTIN.map(c => c[0]), ...[...all.matchAll(/\bcolor\s+(\w+)\s*=/g)].map(m => m[1])];
  const who = [...(inVfo ? ['vfo'] : []), ...roles];
  const values = () => [...UI.GLOBALS, ...settings.map(s => 'setting.' + s), ...who.flatMap(r => [...UI.FIELDS, 'rx_frequency_part', 'tx_frequency_part'].map(f => `${r}.${f}`))];
  const paint = () => [...colors, ...funcs.map(f => `${f}(${inVfo ? 'vfo' : 'active'})`), ...settings.map(s => 'setting.' + s)];
  let list;
  if (/\b(if)\s*\([^{]*$/.test(tail) || (prop && /\?/.test(tail) === false && /[=<>!]=?\s*$/.test(tail))) {
    const m = /([\w.]+)\s*[=!<>]=?\s*$/.exec(tail), f = m && m[1].split('.').pop(), E = m && UI.ENUMS[f];
    const own = m && m[1].startsWith('setting.') && new RegExp(`setting\\s+${f}\\s*{[^}]*values\\s*:([^;]*);`).exec(all);
    list = own ? own[1].split(',').map(s => s.trim()) : E || values();
  } else if (kind === 'color') list = prop ? colors : [...UI.STATES, 'default'].map(s => s + ': ');
  else if (kind === 'icon' && prop && prop[1] === 'value') list = [...UI.ICONS, ...who.flatMap(r => Object.keys(UI.ICON_OF).map(f => `${r}.${f}`))];
  else if (prop) list = ({ align: ['left', 'center', 'right'], narrow: ['on', 'off'], scroll: ['on', 'off'], type: ['switch', 'choice', 'number', 'color'], font: fonts, value: values(), color: paint(), fill: paint(), outline: paint(), background: paint() })[prop[1]] || [];
  else if (!stack.length) list = /^\s*$/.test(tail) ? ['color ', 'font ', 'setting ', 'view ', 'screen '] : [];
  else {
    const props = (kinds.length > 1 || kind === 'font' || kind === 'setting') && UI.PROPS[kind] || [];
    list = [...(kind === 'if' || kind === 'else' || ['view', 'screen', 'area'].includes(kind) ? [...ELEMENTS, ...views.map(v => v + '(vfo);')] : kind === 'row' ? ['text', 'icon'] : []), ...(kind === 'view' ? [] : props.map(p => p + ': '))];
    if (views.includes(kind)) list = ['x: ', 'y: '];
  }
  const w = word.toLowerCase(), starts = list.filter(s => s.toLowerCase().startsWith(w)), within = w ? list.filter(s => !starts.includes(s) && s.toLowerCase().includes(w)) : [];
  return { list: [...new Set([...starts, ...within])].filter(s => s !== word), from: CodeMirror.Pos(cur.line, cur.ch - word.length), to: cur };
}
editor.on('inputRead', (cm, c) => { if (!cm.state.completionActive && c.origin === '+input' && /[\w.]$/.test(c.text[0]) && !/string|comment/.test(cm.getTokenTypeAt(cm.getCursor()) || '')) cm.showHint({ hint, completeSingle: false }); });

let wrong = null, timer;
editor.on('change', (cm, c) => { if (c.origin === 'setValue') return; store.layouts[store.current] = cm.getValue(); clearTimeout(timer); timer = setTimeout(() => { persist(); build(); }, 120); });
editor.on('cursorActivity', marks); editor.on('focus', marks); editor.on('blur', marks);

function build() {
  if (wrong !== null) { editor.removeLineClass(wrong, 'background', 'wrong'); wrong = null; }
  const src = editor.getValue();
  let b;
  try { b = UI.compile(src); } catch (e) {
    const n = Math.max(1, Math.min(e.line || 1, editor.lineCount()));
    wrong = editor.addLineClass(n - 1, 'background', 'wrong');
    $('message').className = 'bad';
    $('message').innerHTML = `<button data-line="${n}">Line ${n}</button>${esc(e instanceof UI.LayoutError ? e.message : 'cannot read this')}`;
    $('warnings').innerHTML = '';
    $('view').classList.add('stale'); $('stale').hidden = !screen;
    return;
  }
  built = b; built.whole = editor.lineCount();
  index = Math.max(0, b.screens.indexOf(wanted));
  $('view').classList.remove('stale'); $('stale').hidden = true;
  $('message').className = '';
  $('message').textContent = `No mistakes. Compiled size ${b.bytes.length.toLocaleString('en-GB')} bytes of 16,384.${saved ? ' Saved in this browser.' : ' This browser is not saving: use Copy or Download to keep it.'}`;
  if (b.bytes.length > 16384) { $('message').className = 'bad'; $('message').textContent = `The compiled layout is ${b.bytes.length.toLocaleString('en-GB')} bytes, more than the 16,384 set aside for it.`; }
  $('screens').hidden = b.screens.length < 2;
  $('screens').innerHTML = b.screens.map((s, i) => `<button data-screen="${i}" aria-pressed="${i === index}">${esc(s)}</button>`).join('');
  load();
}
let wanted = '';
function load() {
  screen = new UI.Screen(built.bytes, index);
  const own = store.sets[store.current] || {};
  store.radio.set = screen.settings.map(S => { const v = own[S.id]; return Number.isInteger(v) && fits(S, v) ? v : S.default; });
  startTime = performance.now(); hover = -1;
  menu(); refresh();
}
const fits = (S, v) => S.kind === 3 ? v === S.default || screen.pal.includes(v) : S.kind === 2 ? v >= S.lo && v <= S.hi : v >= 0 && v < S.choices.length;
$('screens').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; index = +b.dataset.screen; wanted = built.screens[index]; for (const q of $('screens').children) q.setAttribute('aria-pressed', q === b); load(); });

/* ------------------------------------------------------------------ controls */
const changed = () => { persist(); refresh(); };
const setter = new Map();                         // control id -> function called with its value
const opts = (list, v) => list.map((t, i) => `<option value="${i}"${i === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
const field = (id, label, inner, c = '') => `<label class="f ${c}" for="${id}"><span class="l">${label}</span>${inner}</label>`;
const mhz = hz => hz ? (hz / 1e6).toFixed(5) : '';
const readTone = t => {
  t = t.trim().toUpperCase();
  if (!t || t === 'NONE') return 0;
  const d = /^D([0-7]{3})([NI]?)$/.exec(t);
  if (d) return 0x8000 + parseInt(d[1], 8) + (d[2] === 'I' ? 0x4000 : 0);
  const c = /^\d+(\.\d)?$/.test(t) ? Math.round(t * 10) : 0;
  return c >= 600 && c <= 2600 ? c : NaN;
};
const readMhz = t => { const v = /^\d+(\.\d*)?$/.test(t.trim()) ? Math.round(t * 1e5) * 10 : NaN; return v >= 0 && v < 4e9 ? v : NaN; };
const NAMES = { none: 'No state', squelch_closed: 'Squelch closed', squelch_open: 'Squelch open', scanning: 'Scanning', scan_monitor: 'Scan monitor', transmit: 'Transmit' };

function vfoCards() {
  const R = store.radio;
  $('vfos').innerHTML = VFOS.map(v => { const on = R.enabled.includes(v), V = v.toUpperCase(); return `<div class="v${v === editing ? ' sel' : ''}"><button data-edit="${v}" aria-pressed="${v === editing}">VFO ${V}</button>
    <label><input type="checkbox" id="on-${v}" ${on ? 'checked' : ''} ${on && R.enabled.length === 1 ? 'disabled' : ''}>On</label><label><input type="radio" name="active" id="act-${v}" ${R.active === v ? 'checked' : ''} ${on ? '' : 'disabled'}>Active</label></div>`; }).join('');
}
$('vfos').addEventListener('click', e => { const b = e.target.closest('[data-edit]'); if (!b) return; editing = b.dataset.edit; vfoCards(); vfoFields(); $('vfos').querySelector(`[data-edit=${editing}]`).focus(); });
$('vfos').addEventListener('change', e => {
  const R = store.radio, [k, v] = e.target.id.split('-');
  if (k === 'act') R.active = v;
  else { R.enabled = VFOS.filter(q => q === v ? e.target.checked : R.enabled.includes(q)).join(''); if (!R.enabled.includes(R.active)) R.active = R.enabled[0]; }
  if (k === 'act' && editing !== v) { editing = v; vfoFields(); }
  vfoCards(); $(e.target.id).focus(); changed();
});

const seg = (k, names, v, label) => `<div class="f wide" role="group" aria-label="${label}"><span class="l">${label}</span><div class="seg">${names.map((t, i) => `<button data-set="${k}" data-v="${i}" aria-pressed="${i === v}">${t}</button>`).join('')}</div></div>`;
const freq = (k, v, label) => field('v-' + k, label, `<span class="step"><button type="button" data-step="${k}" data-by="-1" aria-label="${label}: one step down">−</button><input id="v-${k}" type="text" inputmode="decimal" value="${mhz(v)}" autocomplete="off"><button type="button" data-step="${k}" data-by="1" aria-label="${label}: one step up">+</button></span>`);
const pick = (k, V, label) => field('v-' + k, label, `<select id="v-${k}">${opts(UI.LABELS[k], V[k])}</select>`);
const tick = (k, V, label) => `<label class="f tick" for="v-${k}"><input type="checkbox" id="v-${k}" ${V[k] ? 'checked' : ''}><span>${label}</span></label>`;
function vfoFields() {
  const V = store.radio.vfos[editing];
  $('fields').innerHTML = `<div class="grid">${seg('mode', UI.LABELS.mode, V.mode, `VFO ${editing.toUpperCase()} mode`)}${seg('state', UI.STATES.map(s => NAMES[s]), V.state, 'State')}
    ${freq('rx_frequency', V.rx_frequency, 'Receive, MHz')}${freq('tx_frequency', V.tx_frequency, 'Transmit, MHz')}
    ${field('v-channel_name', 'Channel name', `<input id="v-channel_name" type="text" maxlength="64" value="${esc(V.channel_name)}" autocomplete="off">`, 'wide')}
    ${field('v-channel_number', 'Channel number', `<input id="v-channel_number" type="number" min="1" max="999" value="${V.channel_number}">`)}
    ${field('v-group_name', 'Group name', `<input id="v-group_name" type="text" maxlength="64" value="${esc(V.group_name)}" autocomplete="off">`, 'wide')}
    ${field('v-group_number', 'Group number', `<input id="v-group_number" type="number" min="1" max="255" value="${V.group_number}">`)}
    ${field('v-signal_level', `Signal, <output id="o-signal">${sText(V.signal_level)}</output>, <output id="o-dbm">${minus(V.dbm)}</output> dBm`, `<input id="v-signal_level" type="range" min="0" max="94" value="${V.signal_level}">`)}
    ${field('v-rx_tone', 'Receive tone', `<input id="v-rx_tone" type="text" value="${UI.tone(V.rx_tone)}" placeholder="88.5 or D023" autocomplete="off">`)}${field('v-tx_tone', 'Transmit tone', `<input id="v-tx_tone" type="text" value="${UI.tone(V.tx_tone)}" placeholder="88.5 or D023" autocomplete="off">`)}${field('v-heard_tone', 'Tone heard', `<input id="v-heard_tone" type="text" value="${UI.tone(V.heard_tone)}" placeholder="None" autocomplete="off">`)}
    ${pick('modulation', V, 'Modulation')}${pick('bandwidth', V, 'Bandwidth')}${pick('tx_power', V, 'Transmit power')}
    ${pick('pttid', V, 'PTT ID')}${pick('pttid_type', V, 'PTT ID type')}${tick('busy_lock', V, 'Busy lock')}${tick('reversed', V, 'Reversed')}${tick('scramble', V, 'Scramble')}</div>`;
}
const whole = (e, lo, hi) => { const v = e.value.trim() === '' ? NaN : Number(e.value); return Number.isInteger(v) && v >= lo && v <= hi ? v : NaN; };
$('fields').addEventListener('input', e => {
  const k = e.target.id.slice(2), V = store.radio.vfos[editing];
  const v = k.endsWith('_frequency') ? (e.target.value.trim() === '' && k[0] === 't' ? 0 : readMhz(e.target.value)) : k.endsWith('_tone') ? readTone(e.target.value) : k.endsWith('_name') ? e.target.value
    : e.target.type === 'checkbox' ? +e.target.checked : k === 'channel_number' ? whole(e.target, 1, 999) : k === 'group_number' ? whole(e.target, 1, 255) : +e.target.value;
  const bad = Number.isNaN(v);
  e.target.setAttribute('aria-invalid', bad);
  if (bad) return;
  V[k] = v;
  if (k === 'signal_level') { V.smeter = sUnit(v); $('o-signal').textContent = sText(v); }
  changed();
});
function stepBy(k, by) {
  const V = store.radio.vfos[editing], s = store.radio['radio.step'], f = V[k];
  V[k] = Math.max(0, by > 0 ? (Math.floor(f / s) + 1) * s : (Math.ceil(f / s) - 1) * s);
  const e = $('v-' + k); e.value = mhz(V[k]); e.setAttribute('aria-invalid', false); changed();
}
$('fields').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.step) return stepBy(b.dataset.step, +b.dataset.by);
  store.radio.vfos[editing][b.dataset.set] = +b.dataset.v;
  for (const q of b.parentNode.children) q.setAttribute('aria-pressed', q === b);
  changed();
});
$('fields').addEventListener('keydown', e => { if (/_frequency$/.test(e.target.id) && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); stepBy(e.target.id.slice(2), e.key === 'ArrowUp' ? 1 : -1); } });

const STEPS = [2500, 5000, 6250, 8330, 10000, 12500, 25000, 50000, 100000];
function globals() {
  const R = store.radio;
  $('globals').innerHTML = field('g-time', 'Time', `<input id="g-time" type="text" maxlength="20" value="${esc(R.time)}" autocomplete="off">`)
    + field('g-voltage', `Supply voltage, <output id="o-voltage">${(R.voltage / 10).toFixed(1)}</output> V`, `<input id="g-voltage" type="range" min="80" max="160" value="${R.voltage}">`)
    + field('g-tx_time', 'Transmit time, seconds', `<input id="g-tx_time" type="number" min="0" max="999" value="${R.tx_time}">`)
    + field('g-squelch', 'Squelch level', `<input id="g-squelch" type="number" min="1" max="9" value="${R['radio.squelch']}">`)
    + field('g-step', 'Tuning step', `<select id="g-step">${STEPS.map(s => `<option value="${s}"${s === R['radio.step'] ? ' selected' : ''}>${s / 1000} kHz</option>`).join('')}</select>`);
}
$('globals').addEventListener('input', e => {
  const k = e.target.id.slice(2), R = store.radio, v = k === 'time' ? e.target.value : k === 'tx_time' ? whole(e.target, 0, 999) : k === 'squelch' ? whole(e.target, 1, 9) : +e.target.value;
  e.target.setAttribute('aria-invalid', Number.isNaN(v));
  if (Number.isNaN(v)) return;
  R[k === 'squelch' || k === 'step' ? 'radio.' + k : k] = v;
  if (k === 'voltage') $('o-voltage').textContent = (v / 10).toFixed(1);
  changed();
});

/* The settings this layout defines, as the radio's Layout menu will list them */
function menu() {
  const set = store.radio.set, list = screen.settings;
  $('nomenu').hidden = list.length > 0; $('defaults').hidden = !list.length;
  $('menu').innerHTML = list.map((S, i) => {
    const id = 's-' + S.id, L = esc(S.label), v = set[i];
    if (S.kind === 0) return `<label class="f tick" for="${id}"><input type="checkbox" id="${id}" data-i="${i}" ${v ? 'checked' : ''}><span>${L}</span></label>`;
    if (S.kind === 1) return field(id, L, `<select id="${id}" data-i="${i}">${opts(S.choices, v)}</select>`);
    if (S.kind === 2) return field(id, `${L}, <output>${(v / S.scale).toFixed(S.scale > 1 ? 1 : 0)}</output>`, `<input id="${id}" data-i="${i}" type="range" min="${S.lo}" max="${S.hi}" step="${S.step || 1}" value="${v}">`);
    return field(id, L, `<select id="${id}" data-i="${i}">${screen.pal.includes(S.default) ? '' : `<option value="${S.default}"${v === S.default ? ' selected' : ''}>Default</option>`}${screen.pal.map((c, j) => `<option value="${c}"${c === v ? ' selected' : ''}>${esc(screen.colorNames[j] || c)}</option>`).join('')}</select>`);
  }).join('');
}
$('menu').addEventListener('input', e => {
  const i = +e.target.dataset.i, S = screen.settings[i], v = e.target.type === 'checkbox' ? +e.target.checked : +e.target.value;
  store.radio.set[i] = v; (store.sets[store.current] ||= {})[S.id] = v;
  if (S.kind === 2) e.target.closest('.f').querySelector('output').textContent = (v / S.scale).toFixed(S.scale > 1 ? 1 : 0);
  changed();
});
$('defaults').addEventListener('click', () => { delete store.sets[store.current]; store.radio.set = screen.settings.map(S => S.default); menu(); changed(); });
$('reset').addEventListener('click', () => { const old = store.radio; store.radio = { ...freshRadio(), set: old.set }; controls(); changed(); toast('The radio values are back to the start.', () => { store.radio = { ...old, set: store.radio.set }; controls(); changed(); }); });
const controls = () => { vfoCards(); vfoFields(); globals(); };

/* ------------------------------------------------------------------ layouts */
let toastTimer;
function toast(text, undo) {
  const t = $('toast'); t.textContent = text; t.hidden = false;
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.addEventListener('click', () => { undo(); t.hidden = true; }); t.append(b); }
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 8000);
}
function openLayout(name) {
  clearTimeout(timer);
  store.current = name; wanted = '';
  $('layout').innerHTML = Object.keys(store.layouts).map(k => `<option${k === name ? ' selected' : ''}>${esc(k)}</option>`).join('');
  editor.setValue(store.layouts[name]); editor.clearHistory();
  screen = null; built = null; $('marks').innerHTML = ''; $('cost').textContent = '';
  ctx.clearRect(0, 0, 320, 240);
  persist(); build();
}
const unused = name => { let n = name.trim() || 'Layout', i = 2; while (n in store.layouts) n = `${name.trim()} ${i++}`; return n; };
const panel = id => { for (const [b, p] of [['new', 'newbox'], ['rename', 'renamebox']]) { const on = p === id && $(p).hidden; $(p).hidden = !on; $(b).setAttribute('aria-expanded', on); if (on) $(p).querySelector('input').select(); } };
$('template').innerHTML = [...Object.keys(SAMPLES), 'A copy of this layout'].map(k => `<option>${esc(k)}</option>`).join('');
$('layout').addEventListener('change', e => openLayout(e.target.value));
$('new').addEventListener('click', () => { $('newname').value = unused('My layout'); panel('newbox'); });
$('rename').addEventListener('click', () => { $('rename-to').value = store.current; panel('renamebox'); });
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => panel('')));
$('newbox').addEventListener('submit', e => { e.preventDefault(); const n = unused($('newname').value); store.layouts[n] = SAMPLES[$('template').value] || editor.getValue(); panel(''); openLayout(n); });
$('renamebox').addEventListener('submit', e => {
  e.preventDefault();
  const old = store.current, to = $('rename-to').value.trim();
  panel('');
  if (!to || to === old) return;
  const n = unused(to);
  store.layouts = Object.fromEntries(Object.entries(store.layouts).map(([k, v]) => [k === old ? n : k, v]));
  if (store.sets[old]) { store.sets[n] = store.sets[old]; delete store.sets[old]; }
  store.current = n; persist();
  $('layout').innerHTML = Object.keys(store.layouts).map(k => `<option${k === n ? ' selected' : ''}>${esc(k)}</option>`).join('');
});
$('delete').addEventListener('click', () => {
  const name = store.current, src = store.layouts[name], set = store.sets[name];
  delete store.layouts[name]; delete store.sets[name];
  if (!Object.keys(store.layouts).length) store.layouts['My main radio'] = SAMPLES['Main radio'];
  openLayout(Object.keys(store.layouts)[0]);
  toast(`Deleted "${name}".`, () => { const n = unused(name); store.layouts[n] = src; if (set) store.sets[n] = set; openLayout(n); });
});
$('open').addEventListener('click', () => $('file').click());
async function take(file) { if (!file) return; const text = (await file.text()).replace(/\r\n?/g, '\n'); const n = unused(file.name.replace(/\.\w+$/, '')); store.layouts[n] = text; openLayout(n); }
$('file').addEventListener('change', async e => { await take(e.target.files[0]); e.target.value = ''; });
document.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
document.addEventListener('drop', e => { if (e.dataTransfer.files.length) { e.preventDefault(); e.stopPropagation(); take(e.dataTransfer.files[0]); } }, true);
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(editor.getValue()); toast('Copied the layout.'); } catch { goTo(1); editor.execCommand('selectAll'); toast('Press Ctrl+C to copy the selected text.'); } });
const fileName = () => (store.current.replace(/[^\w\- ]+/g, '').trim() || 'layout') + '.ui';
let downloads = null;
$('download').addEventListener('click', async () => {
  const data = new Blob([editor.getValue()], { type: 'text/plain' });
  if (downloads) { try { await downloads.save({ filename: fileName(), data }); } catch { toast('The file was not saved.'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = fileName(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
if (window.claude && claude.use) claude.use('downloads').then(d => { downloads = d; $('download').hidden = !d; }, () => {});
else $('download').hidden = false;

/* ------------------------------------------------------------------ panels and reference */
function tab(t) { const m = document.querySelector('main'); if (t === 'code' && innerWidth >= 1000) return; m.dataset.tab = t; for (const b of document.querySelectorAll('[data-show]')) b.setAttribute('aria-pressed', b.dataset.show === t); if (t === 'code') editor.refresh(); }
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) tab(b.dataset.show); });
const across = matchMedia('(min-width:1000px)'), settle = () => { const t = document.querySelector('main').dataset.tab; if (across.matches) { if (t === 'code') { document.querySelector('main').dataset.tab = 'radio'; document.querySelector('[data-show=radio]').setAttribute('aria-pressed', true); } } editor.refresh(); };
across.addEventListener('change', settle);

const code = list => list.map(s => `<code>${esc(s)}</code>`).join(', ');
const table = rows => `<table>${rows.map(([a, b]) => `<tr><th scope="row"><code>${a}</code></th><td>${b}</td></tr>`).join('')}</table>`;
$('help').innerHTML = `<h2>Keys</h2>${table([['Ctrl+Space', 'List what can go at the cursor'], ['Ctrl+Z', 'Undo'], ['Ctrl+F', 'Search'], ['Ctrl+/', 'Turn lines into comments and back']])}
<h2>Elements and their properties</h2>${table(['text', 'icon', 'row', 'box', 'circle', 'bar', 'meter', 'area'].map(k => [k, code(UI.PROPS[k])]))}
<h2>Parts of a layout</h2>${table([['screen main { }', 'What is shown in one mode'], ['area top(active) { }', `Part of the screen for one VFO: ${code(roles)}`], ['view name(vfo) { }', 'A block to use again: <code>name(vfo) { y: 20; }</code>'], ['if (…) { } else { }', 'Tests with <code>==</code> <code>!=</code> <code>&lt;</code> <code>&gt;</code> <code>&amp;&amp;</code> <code>||</code> <code>!</code>'],
  ['font name { }', code(UI.PROPS.font)], ['color NAME = #40A0FF;', 'A colour of your own'], ['color name(vfo) { }', 'A colour for each state, then <code>default</code>'], ['setting name { }', `${code(UI.PROPS.setting)}. The type is ${code(['switch', 'choice', 'number', 'color'])}`]])}
<h2>Values</h2>${table([['VFO', 'After <code>vfo.</code>, <code>active.</code>, <code>a.</code> and so on: ' + code([...UI.FIELDS, 'rx_frequency_part', 'tx_frequency_part'])], ['Radio', code(UI.GLOBALS)], ['Your settings', '<code>setting.name</code>']])}
<p><code>smeter</code> is whole S units, 0 to 9, for text. <code>signal_level</code> is dB above S0 for a <code>meter</code>: S9 is 54 and S9 +40 dB is 94. <code>dbm</code> is the strength in dBm: S9 is −93, or −73 below 30 MHz.</p>
<p><code>heard_tone</code> is the tone the Tone Monitor detects, such as 88.5 or D023. It is <code>none</code> when no tone is heard or the Tone Monitor is off.</p>
<h2>Settings in every layout</h2>${table(Object.entries(UI.BUILTIN_SETTINGS).map(([k, S]) => [k, `${S.kind === 2 ? `${S.lo} to ${S.hi} pixels, ` : 'A colour, '}default <code>${S.default}</code>`]))}<p>They shape every <code>meter</code>. To change a default: <code>setting segment_gap { default: 1; }</code></p>
<h2>Icons</h2>${table([['value: scan;', 'Always the same icon: ' + code(UI.ICONS)], ['value: vfo.mode;', 'The icon follows the field: ' + code(Object.keys(UI.ICON_OF))]])}
<h2>Words to compare with</h2>${table(Object.entries(UI.ENUMS).filter(([k]) => k !== 'tx_tone').map(([k, v]) => [k, code(v)]))}
<h2>Built-in colours</h2>${code(UI.BUILTIN.map(c => c[0]))}`;

/* ------------------------------------------------------------------ start */
UI.start(DRAWING);
const hot = window.claude && claude.hot;
const boot = d => {
  try { adopt(JSON.parse(localStorage.getItem(KEY))); } catch { saved = false; }
  if (d && d.layouts) adopt(d);
  controls(); settle(); openLayout(store.current);
  if (hot && hot.snapshot) hot.snapshot(() => store);
};
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
