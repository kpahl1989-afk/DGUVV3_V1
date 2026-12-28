const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../store.js');
const { toHomeAssistant } = require('../adapters.js');

const dev = (s, id) => s.devices.find((d) => d.id === id);
const base = () => S.normalize({
  rooms: [{ id: 'r1', name: 'Wohnzimmer' }, { id: 'r2', name: 'Küche' }],
  devices: [
    { id: 'l1', type: 'light', name: 'Lampe', roomId: 'r1', on: true, bri: 50, color: '#ffaa00', maxWatts: 10 },
    { id: 'l2', type: 'light', name: 'Spots', roomId: 'r2', on: true, bri: 100 },
    { id: 'p1', type: 'plug', name: 'Kühlschrank', roomId: 'r2', on: true, watts: 80, always: true },
    { id: 'p2', type: 'plug', name: 'TV', roomId: 'r1', on: true, watts: 100 },
    { id: 'h1', type: 'heat', name: 'Heizung', roomId: 'r1', target: 21, current: 20 },
    { id: 'b1', type: 'blind', name: 'Rollladen', roomId: 'r1', pos: 0 },
    { id: 's1', type: 'sensor', kind: 'temp', name: 'Fühler', roomId: 'r2', value: 22 },
  ],
  scenes: [{ id: 'sc', name: 'Film', actions: [{ id: 'l1', patch: { on: true, bri: 10 } }, { id: 'b1', patch: { pos: 100 } }] }],
});

test('command begrenzt Werte und verändert den alten Zustand nicht', () => {
  const s = base();
  const n = S.command(s, 'l1', { bri: 400 });
  assert.equal(dev(n, 'l1').bri, 100);
  assert.equal(dev(s, 'l1').bri, 50);
  assert.equal(dev(S.command(s, 'h1', { target: 99 }), 'h1').target, 30);
  assert.equal(dev(S.command(s, 'b1', { pos: -5 }), 'b1').pos, 0);
});

test('command ignoriert ungültige Farben und Zahlen', () => {
  const n = S.command(base(), 'l1', { color: 'red;x', bri: 'abc' });
  assert.equal(dev(n, 'l1').color, '#ffaa00');
  assert.equal(dev(n, 'l1').bri, 50);
});

test('allOff schaltet Licht und Steckdosen aus, lässt „immer an“ laufen', () => {
  const n = S.allOff(base());
  assert.deepEqual(['l1', 'l2', 'p1', 'p2'].map((i) => dev(n, i).on), [false, false, true, false]);
});

test('allOff für einen Raum lässt andere Räume in Ruhe', () => {
  const n = S.allOff(base(), 'r1');
  assert.deepEqual(['l1', 'l2', 'p2'].map((i) => dev(n, i).on), [false, true, false]);
});

test('Verbrauch zählt nur, was an ist', () => {
  assert.equal(S.watts(base()), 5 + 9 + 80 + 100);
  assert.equal(S.watts(S.allOff(base())), 80);
});

test('Raumtemperatur: Fühler vor Heizung, null ohne Messwert', () => {
  assert.equal(S.roomTemp(base(), 'r1'), 20);
  assert.equal(S.roomTemp(base(), 'r2'), 22);
  assert.equal(S.roomTemp(base(), 'zz'), null);
});

test('Szene läuft, auch wenn ein Gerät gelöscht wurde', () => {
  const s = S.removeDevice(base(), 'l1');
  assert.equal(s.scenes[0].actions.length, 1);
  assert.equal(dev(S.runScene(s, 'sc'), 'b1').pos, 100);
});

test('„Alles aus“-Szene erfasst auch später angelegte Geräte', () => {
  let s = S.normalize({ ...base(), scenes: [{ id: 'aus', name: 'Alles aus', allOff: true }] });
  s = S.saveDevice(s, { type: 'light', name: 'Neu', roomId: 'r1', on: true });
  const id = s.devices.at(-1).id;
  assert.equal(dev(S.runScene(s, 'aus'), id).on, false);
});

test('Szene speichert den aktuellen Zustand der gewählten Geräte', () => {
  const s = S.saveScene(base(), 'Lesen', ['l1', 'b1', 's1']);
  assert.deepEqual(s.scenes.at(-1).actions, [
    { id: 'l1', patch: { on: true, bri: 50, color: '#ffaa00' } },
    { id: 'b1', patch: { pos: 0 } },
  ]);
});

test('Gerät anlegen, umbenennen, verschieben', () => {
  let s = S.saveDevice(base(), { type: 'blind', name: '  Balkon ', roomId: 'r2' });
  const id = s.devices.at(-1).id;
  assert.equal(dev(s, id).name, 'Balkon');
  s = S.saveDevice(s, { id, name: 'Terrasse', roomId: 'r1' });
  assert.equal(dev(s, id).name, 'Terrasse');
  assert.equal(dev(s, id).roomId, 'r1');
  assert.throws(() => S.saveDevice(s, { type: 'light', name: '  ' }), /Name/);
});

test('Raum löschen behält die Geräte', () => {
  const s = S.removeRoom(base(), 'r1');
  assert.equal(s.devices.length, 7);
  assert.equal(dev(s, 'l1').roomId, null);
});

test('Suche findet Name, Raum und Art', () => {
  const ids = (q, t) => S.search(base(), q, t).map((d) => d.id);
  assert.deepEqual(ids('kühl'), ['p1']);
  assert.deepEqual(ids('küche'), ['l2', 'p1', 's1']);
  assert.deepEqual(ids('', 'blind'), ['b1']);
});

test('Sicherung: Hin und zurück ergibt denselben Zustand', () => {
  assert.deepEqual(S.importJson(S.exportJson(base())), base());
  assert.deepEqual(S.importJson(S.exportJson(S.demo())), S.demo());
});

test('Defekte oder fremde Dateien werden abgelehnt', () => {
  for (const t of ['', '{', 'null', '[]', '{"a":1}', '{"app":"smart-home","rooms":3,"devices":[]}'])
    assert.throws(() => S.importJson(t), /Sicherung/);
});

test('normalize wirft unbekannte Typen und doppelte IDs weg', () => {
  const s = S.normalize({ rooms: [], devices: [{ id: 'a', type: 'light', name: 'A', roomId: 'weg', color: '"><x' }, { id: 'a', type: 'plug', name: 'B' }, { id: 'c', type: 'toaster', name: 'C' }], scenes: [] });
  assert.equal(s.devices.length, 1);
  assert.equal(s.devices[0].roomId, null);
  assert.match(s.devices[0].color, /^#[0-9a-f]{6}$/);
});

test('Home-Assistant-Übersetzung', () => {
  const t = (type, p) => toHomeAssistant('x.y', { type }, p);
  assert.deepEqual(t('light', { on: true, bri: 40, color: '#ff8000' }), { domain: 'light', service: 'turn_on', data: { entity_id: 'x.y', brightness_pct: 40, rgb_color: [255, 128, 0] } });
  assert.deepEqual(t('light', { on: false, bri: 40 }), { domain: 'light', service: 'turn_off', data: { entity_id: 'x.y' } });
  assert.deepEqual(t('plug', { on: true }), { domain: 'switch', service: 'turn_on', data: { entity_id: 'x.y' } });
  assert.deepEqual(t('blind', { pos: 30 }), { domain: 'cover', service: 'set_cover_position', data: { entity_id: 'x.y', position: 70 } });
  assert.deepEqual(t('heat', { target: 21.5 }), { domain: 'climate', service: 'set_temperature', data: { entity_id: 'x.y', temperature: 21.5 } });
  assert.equal(t('sensor', { value: 3 }), null);
});
