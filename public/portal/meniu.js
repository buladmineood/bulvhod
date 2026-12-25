// Менюто на входа, общо за портала и касата.
/** `x` носи какво може човекът, `n` колко неща го чакат, `kam` адреса на екран в другото приложение. */
export function meniu(x, n = {}, kam = (put, e) => `#${e}`) {
  const p = (e, ime, ik, koga = true) => koga && [kam('portal', e), ime, ik, n[e]], u = x.upravlenie;
  if (!u) return [
    [null, [p('vhod', 'Моят вход', 'layout-dashboard'), p('kalendar', 'Календар', 'calendar-days')]],
    ['Моето', [p('moite', 'Моите обекти', 'building', x.obekt), p('dokumenti', 'Документи', 'folder-open')]],
    ['Входът', [p('razhodi', 'Разходи', 'receipt'), p('otcheti', 'Отчети', 'chart-column'), p('sabraniya', 'Общи събрания', 'gavel'), p('ankety', 'Анкети', 'vote'), p('signali', 'Сигнали', 'wrench'), p('zaemane', 'Общо помещение', 'key-round', x.zala), p('naemi', 'Наеми', 'store', x.naemi), p('kontragenti/oferti', 'Оферти за ремонт', 'scale', x.oferti), p('poddrazhka', 'Поддръжка', 'calendar-check'), p('kontakti', 'Кой управлява', 'badge-check', x.kontakti)]],
    ['Помощ', [p('pomosht', 'Помощ от БУЛАДМИН', 'life-buoy')]],
  ];
  return [
    [null, [p('tablo', 'Табло', 'layout-dashboard'), p('kalendar', 'Календар', 'calendar-days')]],
    ['Моето', [p('vhod', 'Моят вход', 'user', x.obekt), p('moite', 'Моите обекти', 'building', x.obekt), p('dokumenti', 'Документи', 'file-text', x.obekt)]],
    ['Хора', [p('hora', 'Хора и достъп', 'users', x.kani), p('kniga', 'Декларации', 'file-text', x.kniga), p('obekti', 'Обекти', 'building', x.obekti)]],
    ['Пари', [[kam('kasa', 'plashtaniya'), 'Каса', 'wallet', n.kasa], p('naemi', 'Наеми', 'store'), p('zaemane', 'Общо помещение', 'key-round'), p('kontragenti', 'Контрагенти', 'handshake'), p('razhodi', 'Разходи на входа', 'receipt', x.obekt && !x.dom), p('otcheti', 'Отчети', 'chart-column', x.obekt && !x.dom)]],
    ['Управление', [p('sabraniya', 'Общи събрания', 'gavel'), p('ankety', 'Анкети', 'vote'), p('organi', 'Избор и мандат', 'badge-check', x.dom), p('obshtina', 'Община', 'landmark', x.dom), p('kontakti', 'Кой управлява', 'badge-check', !x.dom && x.kontakti), p('signali', 'Сигнали', 'wrench'), p('poddrazhka', 'Поддръжка', 'calendar-check'), p('delo', 'Деловодство', 'folder-open')]],
    ['Помощ', [p('pomosht', 'Помощ от БУЛАДМИН', 'life-buoy'), x.abonament && [x.abonament, 'Абонамент', 'credit-card', 0]]],
  ];
}
