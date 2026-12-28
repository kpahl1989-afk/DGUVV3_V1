(() => {
  'use strict';
  const S = window.Store;
  const adapter = window.Adapters.DemoAdapter;
  const KEY = 'smart-home.v1';
  const $ = (sel, el = document) => el.querySelector(sel);
  const app = $('#app'), sheet = $('#sheet'), toastEl = $('#toast');
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const num = (n, digits = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: digits });

  const ICONS = {
    home: '<path d="M3 11 12 4l9 7M5.5 9.500V20h13V9.500M10 20v-6h4v6"/>',
    rooms: '<path d="M4 4h16v16H4zM12 4v7M4 11h9M16.5 11H20M12 20v-4"/>',
    devices: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    scenes: '<path d="M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.300l1.4 1.400M16.3 16.300l1.4 1.400M6.3 17.700l1.4-1.400M16.3 7.700l1.4-1.4"/><circle cx="12" cy="12" r="3.5"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    light: '<path d="M9 18h6M10 21h4M8.5 15c-1.7-1.2-2.7-3-2.7-5a6.2 6.2 0 0 1 12.4 0c0 2-1 3.8-2.7 5z"/>',
    heat: '<path d="M10 13.500V5.500a2 2 0 0 1 4 0v8a4 4 0 1 1-4 0zM12 9v8"/>',
    plug: '<path d="M9 3v5M15 3v5M6.5 8h11v3.500a5.5 5.5 0 0 1-11 0zM12 17v4"/>',
    blind: '<path d="M4 4h16M5.5 4v16h13V4M5.5 8h13M5.5 12h13M12 12v3"/>',
    sensor: '<path d="M8.5 15.500a5 5 0 0 1 0-7M15.5 8.500a5 5 0 0 1 0 7M5.5 18.500a9.2 9.2 0 0 1 0-13M18.5 5.500a9.2 9.2 0 0 1 0 13"/><circle cx="12" cy="12" r="1.3"/>',
    power: '<path d="M12 4v8M7.5 7a7 7 0 1 0 9 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
    edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
    trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    back: '<path d="M15 5l-7 7 7 7"/>', play: '<path d="M8 5l11 7-11 7z"/>',
  };
  const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

  /* ---------- Zustand und Speicher ---------- */
  let state, undoFn = null, storageOk = true;
  const ui = { query: '', type: '', sheet: null };

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch { storageOk = false; }
    if (raw) {
      try { return S.importJson(raw); } catch {
        try { localStorage.setItem(`${KEY}.defekt`, raw); } catch { /* nur Sicherheitskopie */ }
      }
    }
    return S.demo();
  }
  function persist() {
    try { localStorage.setItem(KEY, S.exportJson(state)); storageOk = true; } catch { storageOk = false; }
  }
  function commit(next) {
    state = next;
    /* Rückgängig gilt nur bis zur nächsten Änderung, sonst ginge diese mit verloren */
    if (undoFn) { undoFn = null; toastEl.classList.remove('show'); }
    persist();
    render();
  }

  const device = (id) => state.devices.find((d) => d.id === id);
  const room = (id) => state.rooms.find((r) => r.id === id);

  function control(id, patch) {
    adapter.send(device(id), patch);
    commit(S.command(state, id, patch));
  }
  /* Mehrere Geräte auf einmal, mit Rückgängig */
  function commitUndo(next, message) {
    const before = state;
    commit(next);
    toast(message, () => commit({ ...before, theme: state.theme }));
  }

  let toastTimer;
  function toast(message, undo) {
    undoFn = undo || null;
    toastEl.innerHTML = `<span>${esc(message)}</span>${undo ? '<button data-act="undo">Rückgängig</button>' : ''}`;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), undo ? 7000 : 3500);
  }

  /* ---------- DOM abgleichen: Elemente bleiben erhalten, damit Übergänge und Fokus funktionieren ---------- */
  function morph(parent, html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    sync(parent, t.content);
  }
  function sync(from, to) {
    const next = [...to.childNodes];
    next.forEach((n, i) => {
      const o = from.childNodes[i];
      if (!o) return from.appendChild(n);
      if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.dataset && o.dataset.key !== n.dataset.key)) return o.replaceWith(n);
      if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
      for (const a of [...o.attributes]) if (!n.hasAttribute(a.name) && a.name !== 'open') o.removeAttribute(a.name);
      for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
      if (o.type === 'range' && o.value !== n.getAttribute('value')) o.value = n.getAttribute('value');
      sync(o, n);
    });
    while (from.childNodes.length > next.length) from.lastChild.remove();
  }

  /* ---------- Bausteine ---------- */
  const isOn = (d) => !!d.on || (d.type === 'heat' && d.target > d.current);
  const sensorText = (d) =>
    d.kind === 'temp' ? `${num(d.value)} °C` : d.kind === 'humidity' ? `${num(d.value, 0)} %` : d.value ? 'Offen' : 'Geschlossen';
  const posText = (p) => (p === 0 ? 'Offen' : p === 100 ? 'Geschlossen' : `${num(p, 0)} % zu`);
  const heatText = (d) => (d.target > d.current ? `Heizt, jetzt ${num(d.current)} °C` : `Jetzt ${num(d.current)} °C`);
  function stateText(d) {
    switch (d.type) {
      case 'light': return d.on ? `${num(d.bri, 0)} %` : 'Aus';
      case 'plug': return !d.on ? 'Aus' : d.watts ? `An, ${num(d.watts, 0)}\u00a0Watt` : 'An';
      case 'heat': return heatText(d);
      case 'blind': return posText(d.pos);
      default: return S.KINDS[d.kind];
    }
  }
  const range = (d, key, label, value = d[key]) => {
    const [min, max] = S.RANGES[key];
    return `<input type="range" min="${min}" max="${max}" value="${Math.round(value)}" style="--v:${value}%" data-range="${key}" data-id="${esc(d.id)}" aria-label="${esc(label)}">`;
  };
  const lamp = (d) => `<span class="lamp ${d.on ? 'on' : ''}" style="--c:${d.color};--o:${d.on ? 0.25 + d.bri / 140 : 0}"><i></i><b></b></span>`;

  function tile(d, showRoom) {
    const r = showRoom && room(d.roomId);
    const value = d.type === 'heat' ? `${num(d.target)} °C` : d.type === 'sensor' ? sensorText(d) : '';
    return `<article class="tile ${d.type} ${isOn(d) ? 'on' : ''}" data-key="${esc(d.id)}" style="--c:${d.color || 'transparent'}">
      <button class="open" data-act="device" data-id="${esc(d.id)}" aria-label="${esc(d.name)}${r ? `, ${esc(r.name)}` : ''} öffnen"></button>
      <div class="top">${icon(d.type)}${'on' in d ? `<button class="power" data-act="toggle" data-id="${esc(d.id)}" aria-pressed="${d.on}" aria-label="${esc(d.name)} ein- und ausschalten">${icon('power')}</button>` : ''}</div>
      ${value ? `<div class="value">${value}</div>` : ''}
      <div class="what">${esc(d.name)}</div>
      <div class="state">${r ? `${esc(r.name)}, ` : ''}${r ? stateText(d).replace(/^(An|Aus|Heizt|Jetzt|Offen|Geschlossen|Temperatur)/, (m) => (m === 'Temperatur' ? m : m.toLowerCase())) : stateText(d)}</div>
      ${d.type === 'light' ? range(d, 'bri', `Helligkeit ${d.name}`) : d.type === 'blind' ? range(d, 'pos', `Position ${d.name}`) : ''}
    </article>`;
  }
  const grid = (list, showRoom) => `<div class="grid">${list.map((d) => tile(d, showRoom)).join('')}</div>`;
  const sceneButtons = () => `<div class="scenes">${state.scenes.map((s) =>
    `<button class="scene" data-key="${esc(s.id)}" data-act="scene" data-id="${esc(s.id)}">${icon(s.allOff ? 'power' : 'play')}${esc(s.name)}</button>`).join('')}</div>`;
  const demoNote = () => `<p class="demo"><b>Demo</b> Schaltet noch keine echten Geräte.</p>`;
  const empty = (msg, act, label) => `<div class="empty"><p>${msg}</p>${act ? `<button class="btn main" data-act="${act}">${label}</button>` : ''}</div>`;

  function house() {
    if (!state.rooms.length) return empty('Lege deinen ersten Raum an, dann entsteht hier dein Haus.', 'new-room', 'Raum anlegen');
    const cols = state.rooms.length > 6 ? 3 : 2;
    const top = state.rooms.length % cols ? state.rooms.slice(-(state.rooms.length % cols)) : [];
    const rooms = [...top, ...state.rooms.slice(0, state.rooms.length - top.length)];
    const cell = (r, i) => {
      const here = state.devices.filter((d) => d.roomId === r.id);
      const lights = here.filter((d) => d.type === 'light');
      const blinds = here.filter((d) => d.type === 'blind');
      const heats = here.filter((d) => d.type === 'heat');
      const temp = S.roomTemp(state, r.id);
      const pos = blinds.length ? blinds.reduce((a, b) => a + b.pos, 0) / blinds.length : 0;
      const on = lights.filter((d) => d.on).length;
      return `<a class="room ${top.length === 1 && i === 0 ? 'full' : ''}" data-key="${esc(r.id)}" href="#raum-${esc(r.id)}" aria-label="${esc(r.name)}, ${on} von ${lights.length} Lichtern an">
        <span class="lamps">${lights.slice(0, 5).map(lamp).join('')}</span>
        <span class="window"><i style="--p:${pos}%"></i></span>
        ${heats.length ? `<span class="radiator ${heats.some(isOn) ? 'on' : ''}"></span>` : ''}
        <span class="name"><span>${esc(r.name)}</span>${temp === null ? '' : `<span>${num(temp)}°</span>`}</span></a>`;
    };
    return `<div class="house"><div class="roof"></div><div class="floors ${cols === 3 ? 'wide' : ''}">${rooms.map(cell).join('')}</div><div class="ground"></div></div>`;
  }

  /* ---------- Seiten ---------- */
  function pageStart() {
    const h = new Date().getHours();
    const hello = h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
    const n = state.devices.filter((d) => d.type === 'light' && d.on).length;
    const lights = n === 0 ? 'Alle Lichter sind aus.' : n === 1 ? 'Ein Licht ist an.' : `${n} Lichter sind an.`;
    const temp = S.houseTemp(state);
    const favs = state.devices.filter((d) => d.fav);
    return `<div class="stage"><div>${demoNote()}<h1>${hello}.<br>${lights}</h1>
        <p class="lead">${temp === null ? '' : `Im Haus sind es ${num(temp)} °C. `}Gerade laufen ${num(S.watts(state), 0)}\u00a0Watt.</p></div>${house()}</div>
      ${state.scenes.length ? `<section><h2 class="head">Szenen</h2>${sceneButtons()}</section>` : ''}
      <section><h2 class="head">Favoriten</h2>${favs.length ? grid(favs, true) : empty('Öffne ein Gerät und setze den Haken bei „Favorit“. Dann findest du es hier.')}</section>`;
  }

  function roomSection(r, link) {
    const id = r ? r.id : null;
    const list = state.devices.filter((d) => d.roomId === id);
    const active = list.some((d) => d.on && !d.always);
    const title = r ? esc(r.name) : 'Ohne Raum';
    return `<section data-key="${esc(id || 'ohne')}"><div class="head"><h2>${title}</h2>
      ${active ? `<button class="btn" data-act="room-off" data-id="${esc(id || '')}" aria-label="${title}: alles aus">${icon('power')}Alles aus</button>` : ''}</div>
      ${list.length ? grid(list) : empty('In diesem Raum ist noch kein Gerät.', link ? '' : 'new-device', 'Gerät anlegen')}</section>`;
  }
  function pageRooms() {
    const loose = state.devices.some((d) => !d.roomId);
    return `<div class="head"><h1>Räume</h1><button class="btn main" data-act="new-room">${icon('plus')}Raum anlegen</button></div>
      ${state.rooms.length ? state.rooms.map((r) => roomSection(r, true)).join('') : empty('Du hast noch keine Räume.')}${loose ? roomSection(null, true) : ''}`;
  }
  function pageRoom(id) {
    const r = room(id);
    if (!r) return pageRooms();
    const temp = S.roomTemp(state, id);
    return `<div class="head"><a class="btn" href="#start">${icon('back')}Zum Haus</a><button class="btn" data-act="edit-room" data-id="${esc(id)}">${icon('edit')}Raum bearbeiten</button></div>
      ${temp === null ? '' : `<p class="muted">${num(temp)} °C im Raum</p>`}${roomSection(r, false)}`;
  }
  function pageDevices() {
    const list = S.search(state, ui.query, ui.type);
    return `<div class="head"><h1>Geräte</h1><button class="btn main" data-act="new-device">${icon('plus')}Gerät anlegen</button></div>
      <div class="search">${icon('search')}<input id="q" type="search" placeholder="Name, Raum oder Art" aria-label="Geräte suchen" autocomplete="off"></div>
      <div class="chips head">${[['', 'Alle'], ...Object.entries(S.TYPES)].map(([k, v]) => `<button class="chip" data-act="filter" data-id="${k}" aria-pressed="${ui.type === k}">${v}</button>`).join('')}</div>
      ${list.length ? grid(list, true) : empty(state.devices.length ? 'Kein Gerät passt dazu. Ändere die Suche oder wähle „Alle“.' : 'Du hast noch keine Geräte.')}`;
  }
  function pageScenes() {
    const info = (s) => s.allOff ? 'Schaltet Lichter und Steckdosen aus. „Immer an“ bleibt an.' : `${s.actions.length} ${s.actions.length === 1 ? 'Gerät' : 'Geräte'}: ${[...new Set(s.actions.map((a) => { const r = room(device(a.id).roomId); return r ? esc(r.name) : 'Ohne Raum'; }))].join(', ')}`;
    return `<div class="head"><h1>Szenen</h1><button class="btn main" data-act="new-scene">${icon('plus')}Szene anlegen</button></div>
      <p class="muted">Eine Szene stellt mehrere Geräte mit einem Tipp ein.</p>
      ${state.scenes.length ? `<div>${state.scenes.map((s) => `<div class="row" data-key="${esc(s.id)}"><button class="scene" data-act="scene" data-id="${esc(s.id)}" aria-label="${esc(s.name)} starten">${icon(s.allOff ? 'power' : 'play')}Starten</button><div class="grow"><strong>${esc(s.name)}</strong><span class="muted">${info(s)}</span></div><button class="round" data-act="del-scene" data-id="${esc(s.id)}" aria-label="${esc(s.name)} löschen">${icon('trash')}</button></div>`).join('')}</div>` : empty('Stell deine Geräte so ein, wie du sie magst, und speichere das als Szene.')}`;
  }
  function pageMore() {
    return `<div class="settings"><h1>Einstellungen</h1>
      <section><h2 class="head">Aussehen</h2><div class="chips">${[['auto', 'Wie das Gerät'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([k, v]) => `<button class="chip" data-act="theme" data-id="${k}" aria-pressed="${state.theme === k}">${v}</button>`).join('')}</div></section>
      <section><h2 class="head">Verbindung</h2>${demoNote()}<p style="margin-top:8px">Du siehst Beispielgeräte. Die Anbindung an echte Geräte, zum Beispiel über Home Assistant, ist vorbereitet, aber noch nicht eingebaut.</p></section>
      <section><h2 class="head">Sicherung</h2><p>${storageOk ? 'Alles bleibt in diesem Browser gespeichert. Mit einer Sicherung nimmst du es auf ein anderes Gerät mit.' : 'Dieser Browser speichert gerade nichts. Nach dem Schließen sind Änderungen weg. Sichere sie vorher.'}</p>
        <div class="actions"><button class="btn main" data-act="export">Sicherung speichern</button><button class="btn" data-act="import">Sicherung laden</button></div></section>
      <section><h2 class="head">Neu anfangen</h2><div class="actions" style="margin-top:0"><button class="btn" data-act="clear">Beispielgeräte entfernen</button><button class="btn" data-act="demo">Beispielhaus laden</button></div></section></div>`;
  }

  const PAGES = { start: ['home', 'Start', pageStart], raeume: ['rooms', 'Räume', pageRooms], geraete: ['devices', 'Geräte', pageDevices], szenen: ['scenes', 'Szenen', pageScenes], mehr: ['more', 'Mehr', pageMore] };
  const route = () => {
    let h = location.hash.slice(1);
    try { h = decodeURIComponent(h); } catch { /* unverändert verwenden */ }
    return h.startsWith('raum-') ? { page: 'raeume', roomId: h.slice(5) } : { page: Object.hasOwn(PAGES, h) ? h : 'start' };
  };

  function render() {
    if (state.theme !== 'auto') document.documentElement.dataset.theme = state.theme;
    const { page, roomId } = route();
    morph(app, `<nav aria-label="Hauptmenü">${Object.entries(PAGES).map(([k, [i, l]]) => `<a href="#${k}" ${k === page ? 'aria-current="page"' : ''}>${icon(i)}${l}</a>`).join('')}</nav><main data-key="${esc(page + (roomId || ''))}">${roomId ? pageRoom(roomId) : PAGES[page][2]()}</main>`);
    const q = $('#q');
    if (q && q.value !== ui.query) q.value = ui.query;
    if (sheet.open && ui.sheet && ui.sheet.type === 'device') {
      const d = device(ui.sheet.id);
      if (d) morph($('.control', sheet), controls(d)); else sheet.close();
    }
  }

  /* ---------- Dialoge ---------- */
  function openSheet(info, title, body) {
    ui.sheet = info;
    sheet.innerHTML = `<div class="sheet"><div class="bar"><h2 id="sheet-title">${esc(title)}</h2><button class="round" data-act="close" aria-label="Schließen">${icon('close')}</button></div>${body}</div>`;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
  }
  const COLORS = [['#ff9a4d', 'Kerzenlicht'], ['#ffc37a', 'Warmweiß'], ['#fff1dc', 'Neutralweiß'], ['#8fc8ff', 'Tageslicht'], ['#7d7bff', 'Violett'], ['#ff7a9c', 'Rosa'], ['#6fe0a0', 'Grün']];

  /* Drehregler: 270°-Bogen, Start links unten */
  const polar = (f, r = 100) => { const a = ((135 + 270 * f) * Math.PI) / 180; return [125 + r * Math.cos(a), 120 + r * Math.sin(a)]; };
  const arc = (f) => { const [x, y] = polar(0), [X, Y] = polar(f); return `M${x} ${y}A100 100 0 ${f * 270 > 180 ? 1 : 0} 1 ${X} ${Y}`; };
  function dial(d) {
    const f = (d.target - 5) / 25, [x, y] = polar(f);
    return `<svg class="dial" viewBox="0 0 250 226" role="slider" tabindex="0" data-id="${esc(d.id)}" aria-label="Zieltemperatur" aria-valuemin="5" aria-valuemax="30" aria-valuenow="${d.target}" aria-valuetext="${num(d.target)} Grad"><path d="${arc(1)}"></path><path class="fill" d="${arc(Math.max(f, 0.001))}"></path><circle cx="${x}" cy="${y}" r="14"></circle><text x="125" y="130">${num(d.target)}°</text><text class="sub" x="125" y="158">${heatText(d)}</text></svg>`;
  }
  const toggleBtn = (d) => `<button class="btn wide ${d.on ? '' : 'main'}" data-act="toggle" data-id="${esc(d.id)}">${icon('power')}${d.on ? 'Ausschalten' : 'Einschalten'}</button>`;
  function controls(d) {
    switch (d.type) {
      case 'light': return `<div class="bulb">${lamp(d)}<div class="big">${stateText(d)}<small>Helligkeit</small></div></div>${range(d, 'bri', 'Helligkeit')}
        <div class="colors">${COLORS.map(([c, n]) => `<button style="--c:${c}" data-act="color" data-id="${esc(d.id)}" data-color="${c}" aria-label="${n}" title="${n}" aria-pressed="${d.color === c}"></button>`).join('')}<label title="Eigene Farbe"><input type="color" value="${d.color}" data-color-id="${esc(d.id)}" aria-label="Eigene Farbe"></label></div>${toggleBtn(d)}`;
      case 'heat': return `${dial(d)}<div class="chips"><button class="btn" data-act="step" data-id="${esc(d.id)}" data-by="-0.5" aria-label="0,5 Grad kälter">Kälter</button><button class="btn" data-act="step" data-id="${esc(d.id)}" data-by="0.5" aria-label="0,5 Grad wärmer">Wärmer</button></div>`;
      case 'plug': return `<div class="big">${d.on ? num(d.watts, 0) : 0} W<small>${d.on ? 'Verbrauch gerade' : 'Ausgeschaltet'}</small></div>${toggleBtn(d)}`;
      case 'blind': return `<div class="shutter"><i style="--p:${d.pos}%"></i></div><div class="big">${posText(d.pos)}</div>${range(d, 'pos', 'Position')}<div class="chips"><button class="btn" data-act="pos" data-id="${esc(d.id)}" data-pos="0">Öffnen</button><button class="btn" data-act="pos" data-id="${esc(d.id)}" data-pos="100">Schließen</button></div>`;
      default: return `<div class="big">${sensorText(d)}<small>${S.KINDS[d.kind]}</small></div>`;
    }
  }
  const roomSelect = (id) => `<label class="field">Raum<select name="roomId"><option value="">Ohne Raum</option>${state.rooms.map((r) => `<option value="${esc(r.id)}" ${r.id === id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>`;
  const check = (name, label, on, hint = '') => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span>${label}${hint ? `<small>${hint}</small>` : ''}</span></label>`;
  const nameField = (v, ph) => `<label class="field">Name<input name="name" maxlength="60" value="${esc(v)}" placeholder="${ph}" autocomplete="off"></label>`;
  const always = (on) => check('always', 'Immer an lassen', on, 'Für Kühlschrank oder Router. „Alles aus“ überspringt dieses Gerät.');

  function openDevice(id) {
    const d = device(id);
    openSheet({ type: 'device', id }, d.name, `<div class="control">${controls(d)}</div>
      <details><summary>${icon('edit')}Gerät bearbeiten</summary><form data-form="device">${nameField(d.name, '')}${roomSelect(d.roomId)}${check('fav', 'Favorit', d.fav, 'Erscheint auf der Startseite.')}${d.type === 'plug' ? always(d.always) : ''}
      <p class="error" role="alert"></p><div class="actions"><button class="btn main">Änderungen speichern</button><button type="button" class="btn danger" data-act="del-device" data-id="${esc(id)}">Gerät löschen</button></div></form></details>`);
  }
  function openNewDevice() {
    const types = Object.entries(S.TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    openSheet({ type: 'new-device' }, 'Gerät anlegen', `<form data-form="new-device"><label class="field" style="margin-top:0">Art<select name="type">${types}</select></label>
      <label class="field" data-for="sensor" hidden>Misst<select name="kind">${Object.entries(S.KINDS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      ${nameField('', 'Zum Beispiel Leselampe')}${roomSelect(route().roomId)}${check('fav', 'Favorit', false, 'Erscheint auf der Startseite.')}<div data-for="plug" hidden>${always(false)}</div>
      <p class="error" role="alert"></p><div class="actions"><button class="btn main wide">Gerät anlegen</button></div></form>`);
  }
  function openRoom(id) {
    const r = id && room(id);
    openSheet({ type: 'room', id }, r ? 'Raum bearbeiten' : 'Raum anlegen', `<form data-form="room">${nameField(r ? r.name : '', 'Zum Beispiel Flur')}<p class="error" role="alert"></p>
      <div class="actions"><button class="btn main">${r ? 'Änderungen speichern' : 'Raum anlegen'}</button>${r ? `<button type="button" class="btn danger" data-act="del-room" data-id="${esc(id)}">Raum löschen</button>` : ''}</div></form>`);
  }
  function openScene() {
    const list = state.devices.filter((d) => S.CONTROLS[d.type].length);
    openSheet({ type: 'scene' }, 'Szene anlegen', `<form data-form="scene">${nameField('', 'Zum Beispiel Lesen')}
      <p style="margin-top:16px"><strong>Geräte</strong></p><p class="muted">Die Szene merkt sich, wie sie jetzt gerade eingestellt sind.</p>
      <div class="picks">${list.map((d) => `<label class="check"><input type="checkbox" name="ids" value="${esc(d.id)}"><span>${esc(d.name)}<small>${d.roomId ? `${esc(room(d.roomId).name)}: ` : ''}${d.type === 'heat' ? `${num(d.target)} °C` : stateText(d)}</small></span></label>`).join('') || '<p class="muted">Lege zuerst ein Gerät an.</p>'}</div>
      <p class="error" role="alert"></p><div class="actions"><button class="btn main wide">Szene anlegen</button></div></form>`);
  }

  async function exportFile() {
    const json = S.exportJson(state);
    if (window.self !== window.top) { /* Eingebettet sind Downloads gesperrt */
      try { await navigator.clipboard.writeText(json); toast('In dieser Vorschau geht kein Download. Sicherung wurde kopiert.'); }
      catch { toast('In dieser Vorschau lässt sich keine Sicherung speichern.'); }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const t = new Date();
    a.download = `zuhause-${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast('Sicherung gespeichert');
  }
  function importFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      try { commitUndo(S.importJson(await input.files[0].text()), 'Sicherung geladen'); }
      catch (e) { toast(e.message); }
    };
    input.click();
  }

  /* ---------- Ereignisse ---------- */
  const ACTIONS = {
    toggle: ({ id }) => control(id, { on: !device(id).on }),
    device: ({ id }) => openDevice(id),
    color: ({ id, color }) => control(id, { on: true, color }),
    pos: ({ id, pos }) => control(id, { pos: Number(pos) }),
    step: ({ id, by }) => control(id, { target: device(id).target + Number(by) }),
    scene: ({ id }) => commitUndo(S.runScene(state, id), `${state.scenes.find((s) => s.id === id).name} gestartet`),
    'room-off': ({ id }) => commitUndo(S.allOff(state, id || null), `${id ? room(id).name : 'Ohne Raum'}: alles aus`),
    'new-device': openNewDevice, 'new-room': () => openRoom(), 'new-scene': openScene,
    'edit-room': ({ id }) => openRoom(id),
    'del-device': ({ id }) => { const n = device(id).name; sheet.close(); commitUndo(S.removeDevice(state, id), `${n} gelöscht`); },
    'del-room': ({ id }) => { const n = room(id).name; sheet.close(); commitUndo(S.removeRoom(state, id), `${n} gelöscht, Geräte bleiben`); location.hash = 'raeume'; },
    'del-scene': ({ id }) => commitUndo(S.removeScene(state, id), `${state.scenes.find((s) => s.id === id).name} gelöscht`),
    filter: ({ id }) => { ui.type = id; render(); },
    theme: ({ id }) => { if (id === 'auto') delete document.documentElement.dataset.theme; commit({ ...state, theme: id }); },
    export: exportFile, import: importFile,
    clear: () => commitUndo(S.normalize({ theme: state.theme, rooms: state.rooms, devices: [], scenes: [{ id: 'aus', name: 'Alles aus', allOff: true }] }), 'Alle Geräte entfernt, Räume bleiben'),
    demo: () => commitUndo({ ...S.demo(), theme: state.theme }, 'Beispielhaus geladen'),
    undo: () => { toastEl.classList.remove('show'); const fn = undoFn; undoFn = null; if (fn) fn(); },
    close: () => sheet.close(),
  };
  document.addEventListener('click', (e) => {
    if (e.target === sheet) return sheet.close();
    const el = e.target.closest('[data-act]');
    if (el && ACTIONS[el.dataset.act]) ACTIONS[el.dataset.act](el.dataset);
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'q') { ui.query = el.value; render(); }
    else if (el.dataset.range) {
      const value = Number(el.value);
      control(el.dataset.id, el.dataset.range === 'bri' ? { on: true, bri: value } : { pos: value });
    } else if (el.dataset.colorId) control(el.dataset.colorId, { on: true, color: el.value });
    else if (el.name === 'type') for (const x of sheet.querySelectorAll('[data-for]')) x.hidden = x.dataset.for !== el.value;
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, data = new FormData(f);
    const input = { name: data.get('name') };
    if (f.elements.roomId) Object.assign(input, { roomId: data.get('roomId') || null, fav: data.has('fav') });
    if (f.elements.always) input.always = data.has('always');
    try {
      switch (f.dataset.form) {
        case 'device': commit(S.saveDevice(state, { ...input, id: ui.sheet.id })); toast('Änderungen gespeichert'); break;
        case 'new-device': commit(S.saveDevice(state, { ...input, type: data.get('type'), kind: data.get('kind') })); toast(`${input.name.trim()} angelegt`); break;
        case 'room': commit(S.saveRoom(state, { ...input, id: ui.sheet.id })); toast(ui.sheet.id ? 'Änderungen gespeichert' : `${input.name.trim()} angelegt`); break;
        case 'scene': commit(S.saveScene(state, input.name, data.getAll('ids'))); toast(`${input.name.trim()} angelegt`); break;
      }
      sheet.close();
    } catch (err) { $('.error', f).textContent = err.message; }
  });

  /* Drehregler: ziehen und Pfeiltasten */
  function dialTo(el, e) {
    const b = el.getBoundingClientRect(), k = 250 / b.width;
    const x = (e.clientX - b.left) * k - 125, y = (e.clientY - b.top) * k - 120;
    let a = (Math.atan2(y, x) * 180) / Math.PI - 135;
    if (a < 0) a += 360;
    if (a > 270) a = a > 315 ? 0 : 270;
    const target = Math.round((5 + (a / 270) * 25) * 2) / 2;
    /* In der Lücke unten nicht von einem Ende ans andere springen */
    const now = device(el.dataset.id).target;
    if (target !== now && !(el.dragging && Math.abs(target - now) > 12)) control(el.dataset.id, { target });
  }
  sheet.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.dial');
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    dialTo(el, e);
    el.dragging = true;
  });
  sheet.addEventListener('pointermove', (e) => { const el = e.target.closest('.dial'); if (el && el.dragging) dialTo(el, e); });
  for (const t of ['pointerup', 'pointercancel']) sheet.addEventListener(t, (e) => { const el = e.target.closest('.dial'); if (el) el.dragging = false; });
  sheet.addEventListener('keydown', (e) => {
    const el = e.target.closest('.dial');
    const by = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5, PageUp: 2, PageDown: -2 }[e.key];
    if (!el || !by) return;
    e.preventDefault();
    control(el.dataset.id, { target: device(el.dataset.id).target + by });
  });
  sheet.addEventListener('close', () => { ui.sheet = null; });

  addEventListener('hashchange', () => { if (sheet.open) sheet.close(); render(); scrollTo(0, 0); });
  /* Zweites Fenster derselben App: Änderungen übernehmen statt überschreiben */
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { state = load(); render(); } });
  setInterval(render, 60000);

  state = load();
  render();
  if (!storageOk) toast('Dieser Browser speichert nichts. Änderungen gehen beim Schließen verloren.');
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && window.self === window.top)
    navigator.serviceWorker.register('sw.js').catch(() => { /* App läuft auch ohne Offline-Betrieb */ });
})();
