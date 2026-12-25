// Частта, която е написана за самия Android: профилите от телефона и статистиката. В браузъра и на iPhone я няма.
import { requireOptionalNativeModule } from 'expo';

const N = requireOptionalNativeModule('BulVhodNativno');
export default N;
export const imaStatistika = () => { try { return Boolean(N?.imaStatistika()); } catch { return false; } };
/** Без изрично „да“ не се събира и не се праща нищо. */
export const statistika = (da) => { try { N?.statistika(da === true); } catch { /* приложението работи и без нея */ } };
export const otchetiEkran = (ime) => { try { N?.ekran(ime); } catch { /* приложението работи и без нея */ } };
