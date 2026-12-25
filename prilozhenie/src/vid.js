// Цветовете и шрифтът на БулВход, същите като в public/brand/tokens.css.
import { useColorScheme } from 'react-native';

const SVETLO = {
  tamno: false, fon: '#fbfaf6', karta: '#ffffff', vdlab: '#f3efe6', tekst: '#10294c', tih: '#4a5a75', liniya: '#ddd8cb', silna: '#85806f',
  glaven: '#10294c', varhu: '#ffffff', vrazka: '#2f5f9e', zlato: '#b5862a', zlatoTekst: '#85601a', zlatoFon: '#f7edd8',
  ok: '#1f6b45', okFon: '#e2f1e8', zle: '#a32a20', zleFon: '#fae6e3',
  sin: '#10294c', naSin: '#ffffff', naSinTih: '#cfe0f5', nebe: '#dce8f7', naNebe: '#10294c', pyasak: '#f0cd84', naPyasak: '#10294c',
};
const TAMNO = {
  tamno: true, fon: '#0f1829', karta: '#18243a', vdlab: '#24324c', tekst: '#eef2f9', tih: '#a9b6cc', liniya: '#33425e', silna: '#8392ad',
  glaven: '#dce5f4', varhu: '#10294c', vrazka: '#a9c8ef', zlato: '#e3b04b', zlatoTekst: '#e3b04b', zlatoFon: '#3a3020',
  ok: '#7fd0a4', okFon: '#1b3a31', zle: '#ff9d92', zleFon: '#472630',
  sin: '#1f3d6b', naSin: '#ffffff', naSinTih: '#cfe0f5', nebe: '#22375a', naNebe: '#eef2f9', pyasak: '#4a3b1c', naPyasak: '#f7e3b6',
};
export const useVid = () => (useColorScheme() === 'dark' ? TAMNO : SVETLO);
export const SH = { r: 'Onest_400Regular', s: 'Onest_500Medium', p: 'Onest_600SemiBold', b: 'Onest_700Bold' };
