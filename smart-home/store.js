/* Zustand der App: reine Funktionen (state, …) => neuer state. Kein DOM, kein Speicherzugriff. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Store = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const TYPES = {
    light: 'Licht',
    heat: 'Heizung',
    plug: 'Steckdose',
    blind: 'Rollladen',
    sensor: 'Sensor',
  };
  const KINDS = { temp: 'Temperatur', humidity: 'Luftfeuchte', contact: 'Fenster oder Tür' };
  const DEFAULTS = {
    light: { on: false, bri: 80, color: '#ffc37a', maxWatts: 9 },
    heat: { target: 21, current: 20 },
    plug: { on: false, watts: 0, always: false },
    blind: { pos: 0 },
    sensor: { kind: 'temp', value: 20 },
  };
  const RANGES = {
    bri: [1, 100], target: [5, 30], current: [-50, 60], pos: [0, 100],
    watts: [0, 4000], maxWatts: [0, 500], value: [-50, 100],
  };
  /* Was sich an einem Gerät schalten lässt – alles andere sind Eigenschaften oder Messwerte. */
  const CONTROLS = {
    light: ['on', 'bri', 'color'], heat: ['target'], plug: ['on'], blind: ['pos'], sensor: [],
  };

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const text = (v) => (typeof v === 'string' ? v.trim().slice(0, 60) : '');
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  function cleanField(key, value, fallback) {
    if (RANGES[key]) {
      const n = value === null || value === '' ? NaN : Number(value);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(RANGES[key][1], Math.max(RANGES[key][0], n));
    }
    if (key === 'color') return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
    if (key === 'kind') return Object.hasOwn(KINDS, value) ? value : fallback;
    return typeof value === 'boolean' ? value : fallback;
  }

  function cleanFields(type, input, current) {
    const out = {};
    for (const key of Object.keys(DEFAULTS[type])) out[key] = cleanField(key, input[key], current[key]);
    return out;
  }

  function unique(list) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).filter((x) => {
      if (!isObj(x) || typeof x.id !== 'string' || !x.id || !text(x.name) || seen.has(x.id)) return false;
      seen.add(x.id);
      return true;
    });
  }

  function normalize(raw) {
    const rooms = unique(raw.rooms).map((r) => ({ id: r.id, name: text(r.name) }));
    const roomIds = new Set(rooms.map((r) => r.id));
    const devices = unique(raw.devices)
      .filter((d) => Object.hasOwn(TYPES, d.type))
      .map((d) => ({
        id: d.id, type: d.type, name: text(d.name),
        roomId: roomIds.has(d.roomId) ? d.roomId : null,
        fav: d.fav === true,
        ...cleanFields(d.type, d, DEFAULTS[d.type]),
      }));
    const byId = new Map(devices.map((d) => [d.id, d]));
    const scenes = unique(raw.scenes).map((s) => ({
      id: s.id, name: text(s.name), allOff: s.allOff === true,
      actions: (Array.isArray(s.actions) ? s.actions : [])
        .filter((a) => isObj(a) && byId.has(a.id) && isObj(a.patch))
        .map((a) => ({ id: a.id, patch: cleanPatch(byId.get(a.id), a.patch) })),
    }));
    return {
      theme: ['auto', 'light', 'dark'].includes(raw.theme) ? raw.theme : 'auto',
      rooms, devices, scenes,
    };
  }

  function cleanPatch(device, patch) {
    const out = {};
    for (const key of CONTROLS[device.type])
      if (key in patch) out[key] = cleanField(key, patch[key], device[key]);
    return out;
  }

  const mapDevices = (s, fn) => ({ ...s, devices: s.devices.map(fn) });
  const command = (s, id, patch) =>
    mapDevices(s, (d) => (d.id === id ? { ...d, ...cleanPatch(d, patch) } : d));

  /* roomId weglassen = ganzes Haus */
  const allOff = (s, roomId) =>
    mapDevices(s, (d) =>
      'on' in d && !d.always && (roomId === undefined || d.roomId === roomId) ? { ...d, on: false } : d);

  function runScene(s, id) {
    const scene = s.scenes.find((x) => x.id === id);
    if (!scene) return s;
    return scene.actions.reduce((acc, a) => command(acc, a.id, a.patch), scene.allOff ? allOff(s) : s);
  }

  function saveScene(s, name, deviceIds) {
    if (!text(name)) throw new Error('Gib der Szene einen Namen.');
    const actions = s.devices
      .filter((d) => deviceIds.includes(d.id) && CONTROLS[d.type].length)
      .map((d) => ({ id: d.id, patch: Object.fromEntries(CONTROLS[d.type].map((k) => [k, d[k]])) }));
    if (!actions.length) throw new Error('Wähle mindestens ein Gerät aus.');
    return { ...s, scenes: [...s.scenes, { id: uid(), name: text(name), allOff: false, actions }] };
  }
  const removeScene = (s, id) => ({ ...s, scenes: s.scenes.filter((x) => x.id !== id) });

  function saveDevice(s, input) {
    const old = s.devices.find((d) => d.id === input.id);
    const type = old ? old.type : input.type;
    if (!Object.hasOwn(TYPES, type)) throw new Error('Wähle eine Geräteart aus.');
    const name = text('name' in input ? input.name : old && old.name);
    if (!name) throw new Error('Gib dem Gerät einen Namen.');
    const merged = { ...old, ...input };
    const device = {
      id: old ? old.id : uid(), type, name,
      roomId: s.rooms.some((r) => r.id === merged.roomId) ? merged.roomId : null,
      fav: merged.fav === true,
      ...cleanFields(type, input, old || DEFAULTS[type]),
    };
    return old
      ? mapDevices(s, (d) => (d.id === old.id ? device : d))
      : { ...s, devices: [...s.devices, device] };
  }
  const removeDevice = (s, id) => ({
    ...s,
    devices: s.devices.filter((d) => d.id !== id),
    scenes: s.scenes.map((x) => ({ ...x, actions: x.actions.filter((a) => a.id !== id) })),
  });

  function saveRoom(s, input) {
    const name = text(input.name);
    if (!name) throw new Error('Gib dem Raum einen Namen.');
    return input.id
      ? { ...s, rooms: s.rooms.map((r) => (r.id === input.id ? { ...r, name } : r)) }
      : { ...s, rooms: [...s.rooms, { id: uid(), name }] };
  }
  const removeRoom = (s, id) => ({
    ...mapDevices(s, (d) => (d.roomId === id ? { ...d, roomId: null } : d)),
    rooms: s.rooms.filter((r) => r.id !== id),
  });

  const deviceWatts = (d) =>
    !d.on ? 0 : d.type === 'light' ? (d.maxWatts * d.bri) / 100 : d.watts;
  const watts = (s) => Math.round(s.devices.reduce((sum, d) => sum + deviceWatts(d), 0));
  const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

  function roomTemp(s, roomId) {
    const here = s.devices.filter((d) => d.roomId === roomId);
    const sensors = here.filter((d) => d.type === 'sensor' && d.kind === 'temp').map((d) => d.value);
    return avg(sensors.length ? sensors : here.filter((d) => d.type === 'heat').map((d) => d.current));
  }
  const houseTemp = (s) => avg(s.rooms.map((r) => roomTemp(s, r.id)).filter((t) => t !== null));

  function search(s, query, type) {
    const words = query.toLocaleLowerCase('de').split(/\s+/).filter(Boolean);
    return s.devices.filter((d) => {
      if (type && d.type !== type) return false;
      const room = s.rooms.find((r) => r.id === d.roomId);
      const hay = `${d.name} ${room ? room.name : ''} ${TYPES[d.type]}`.toLocaleLowerCase('de');
      return words.every((w) => hay.includes(w));
    });
  }

  const exportJson = (s) => JSON.stringify({ app: 'smart-home', version: 1, ...s }, null, 2);
  function importJson(str) {
    let raw;
    try { raw = JSON.parse(str); } catch { /* unten behandelt */ }
    if (!isObj(raw) || raw.app !== 'smart-home' || !Array.isArray(raw.rooms) || !Array.isArray(raw.devices))
      throw new Error('Das ist keine Sicherung dieser App. Wähle eine Datei, die du hier gespeichert hast.');
    return normalize(raw);
  }

  function demo() {
    const D = (id, type, name, roomId, rest) => ({ id, type, name, roomId, ...rest });
    return normalize({
      rooms: [
        { id: 'schlafen', name: 'Schlafzimmer' }, { id: 'bad', name: 'Bad' },
        { id: 'wohnen', name: 'Wohnzimmer' }, { id: 'kueche', name: 'Küche' },
        { id: 'arbeit', name: 'Arbeitszimmer' },
      ],
      devices: [
        D('w-steh', 'light', 'Stehlampe', 'wohnen', { on: true, bri: 70, color: '#ffb45e', fav: true }),
        D('w-decke', 'light', 'Deckenlicht', 'wohnen', { bri: 80, color: '#ffd9a8', maxWatts: 18 }),
        D('w-tv', 'light', 'TV-Licht', 'wohnen', { on: true, bri: 55, color: '#ff7a9c' }),
        D('w-heiz', 'heat', 'Heizung', 'wohnen', { target: 21.5, current: 21.2, fav: true }),
        D('w-roll', 'blind', 'Rollladen', 'wohnen', { pos: 35, fav: true }),
        D('w-tvp', 'plug', 'Fernseher', 'wohnen', { on: true, watts: 96 }),
        D('k-spots', 'light', 'Spots', 'kueche', { on: true, bri: 90, color: '#ffe2b8', maxWatts: 24, fav: true }),
        D('k-tisch', 'light', 'Esstisch', 'kueche', { bri: 60, color: '#ffb45e' }),
        D('k-kaffee', 'plug', 'Kaffeemaschine', 'kueche', { watts: 1100, fav: true }),
        D('k-kuehl', 'plug', 'Kühlschrank', 'kueche', { on: true, watts: 74, always: true }),
        D('k-fenster', 'sensor', 'Fenster', 'kueche', { kind: 'contact', value: 0 }),
        D('k-temp', 'sensor', 'Raumfühler', 'kueche', { kind: 'temp', value: 20.6 }),
        D('s-nacht', 'light', 'Nachttisch', 'schlafen', { bri: 25, color: '#ff9a4d', fav: true }),
        D('s-heiz', 'heat', 'Heizung', 'schlafen', { target: 18, current: 18.4 }),
        D('s-roll', 'blind', 'Rollladen', 'schlafen', { pos: 100 }),
        D('b-spiegel', 'light', 'Spiegellicht', 'bad', { bri: 100, color: '#f4f1ff' }),
        D('b-heiz', 'heat', 'Heizung', 'bad', { target: 22.5, current: 22.1 }),
        D('b-feucht', 'sensor', 'Luftfeuchte', 'bad', { kind: 'humidity', value: 58 }),
        D('a-schreib', 'light', 'Schreibtisch', 'arbeit', { on: true, bri: 85, color: '#8fc8ff' }),
        D('a-heiz', 'heat', 'Heizung', 'arbeit', { target: 20.5, current: 20.3 }),
        D('a-router', 'plug', 'Router', 'arbeit', { on: true, watts: 11, always: true }),
      ],
      scenes: [
        { id: 'morgen', name: 'Guten Morgen', actions: [
          { id: 's-roll', patch: { pos: 0 } }, { id: 'w-roll', patch: { pos: 0 } },
          { id: 'k-spots', patch: { on: true, bri: 100 } }, { id: 'k-kaffee', patch: { on: true } },
          { id: 'b-spiegel', patch: { on: true, bri: 100 } }, { id: 'b-heiz', patch: { target: 23 } }] },
        { id: 'film', name: 'Filmabend', actions: [
          { id: 'w-roll', patch: { pos: 100 } }, { id: 'w-decke', patch: { on: false } },
          { id: 'w-steh', patch: { on: true, bri: 15, color: '#ff9a4d' } },
          { id: 'w-tv', patch: { on: true, bri: 45, color: '#7d7bff' } },
          { id: 'w-tvp', patch: { on: true } }, { id: 'k-spots', patch: { on: false } }] },
        { id: 'aus', name: 'Alles aus', allOff: true },
      ],
    });
  }

  return {
    TYPES, KINDS, RANGES, CONTROLS, normalize, demo, command, allOff, runScene, saveScene, removeScene,
    saveDevice, removeDevice, saveRoom, removeRoom, deviceWatts, watts, roomTemp, houseTemp,
    search, exportJson, importJson,
  };
});
