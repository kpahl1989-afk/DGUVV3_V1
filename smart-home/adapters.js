/* Weg vom Tipp in der App zum echten Gerät.
   Heute aktiv: DemoAdapter (schaltet nichts). toHomeAssistant() ist die vorbereitete Übersetzung
   für eine spätere Verbindung und wird von der Oberfläche noch nicht benutzt. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Adapters = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const DemoAdapter = { demo: true, send() {} };

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  function toHomeAssistant(entityId, device, patch) {
    const call = (domain, service, data) => ({ domain, service, data: { entity_id: entityId, ...data } });
    switch (device.type) {
      case 'light': {
        if (patch.on === false) return call('light', 'turn_off');
        const data = {};
        if ('bri' in patch) data.brightness_pct = patch.bri;
        if ('color' in patch) data.rgb_color = rgb(patch.color);
        return call('light', 'turn_on', data);
      }
      case 'plug': return call('switch', patch.on ? 'turn_on' : 'turn_off');
      case 'heat': return call('climate', 'set_temperature', { temperature: patch.target });
      /* Home Assistant zählt 100 als offen, diese App 100 als geschlossen. */
      case 'blind': return call('cover', 'set_cover_position', { position: 100 - patch.pos });
      default: return null;
    }
  }

  return { DemoAdapter, toHomeAssistant };
});
