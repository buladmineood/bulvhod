// Картата със сградите от кадастъра. Подложката идва от OpenStreetMap, контурите от отворените данни на АГКК.
import * as L from './leaflet/leaflet-src.esm.js';
import { h, parche } from '../kasa/src/html.js';

const STIL = { color: '#8a5a00', weight: 1.5, fillColor: '#f2b33d', fillOpacity: 0.35 };
const IZBRAN = { color: '#14213d', weight: 3, fillColor: '#f2b33d', fillOpacity: 0.75 };

/** `priIzbor(id)` при натисната сграда, `priMestene([ю, з, с, и])` при преместена карта. */
export function karta(el, { lat, lng, blizo = 17, priIzbor, priMestene }) {
  const k = L.map(el, { scrollWheelZoom: false }).setView([lat, lng], blizo);
  k.attributionControl.setPrefix('');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, сгради: <a href="https://kais.cadastre.bg/bg/OpenData" target="_blank" rel="noopener">АГКК</a>' }).addTo(k);
  const sloy = L.layerGroup().addTo(k), broyove = L.layerGroup().addTo(k), figuri = new Map();
  let izbran = null, sled;
  const oboznachi = (id) => { figuri.get(izbran)?.setStyle(STIL); izbran = id; figuri.get(id)?.setStyle(IZBRAN).bringToFront(); };
  if (priMestene) k.on('moveend', () => { clearTimeout(sled); sled = setTimeout(() => { const b = k.getBounds(); priMestene([b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map((x) => x.toFixed(5))); }, 350); });
  return {
    /** Отдалече се вижда колко сгради има във всяка част. Натискането приближава натам. */
    grupi(g = []) {
      broyove.clearLayers();
      if (g.length) for (const [id, f] of figuri) if (id !== izbran) { sloy.removeLayer(f); figuri.delete(id); }
      for (const [y, x, n] of g) {
        const r = n < 100 ? 40 : n < 1000 ? 48 : 58;
        L.marker([y, x], { icon: L.divIcon({ className: 'karta-broy', html: String(n), iconSize: [r, r] }), title: `${n} сгради, приближете`, alt: `${n} сгради, приближете` }).on('click', () => k.setView([y, x], Math.min(19, k.getZoom() + 2))).addTo(broyove);
      }
    },
    pokazhi(sgradi) {
      for (const s of sgradi) {
        if (figuri.has(s.id)) continue;
        const f = L.polygon(s.kontur, s.id === izbran ? IZBRAN : STIL).bindTooltip(parche(h`${s.adres}<br>${s.broy} обекта`)).addTo(sloy);
        if (priIzbor) f.on('click', () => priIzbor(s.id));
        figuri.set(s.id, f);
      }
    },
    izberi(s) { this.pokazhi([s]); oboznachi(s.id); k.setView([s.lat, s.lng], Math.max(k.getZoom(), 18)); },
    obhvani(sgradi) { if (sgradi.length) k.fitBounds(sgradi.map((s) => [s.lat, s.lng]), { maxZoom: 18, padding: [30, 30] }); },
    mesto(lat_, lng_, blizo_ = 16) { k.setView([lat_, lng_], blizo_); },
    mahni() { clearTimeout(sled); k.remove(); },
  };
}
