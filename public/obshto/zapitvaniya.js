// Запитванията към екипа на БУЛАДМИН: видове и състояния, общи за сървъра и екраните.
export const VIDOVE = { greshka: 'Грешка в платформата', vapros: 'Въпрос', abonament: 'Абонамент и фактури', imeyli: 'Имейли и достъп', danni: 'Данни на входа', predlozhenie: 'Предложение' };
export const ST = { novo: ['chaka', 'Чака екипа'], raboti: ['chaka', 'В работа'], chaka: ['zle', 'Чака Вас'], resheno: ['ok', 'Решено'] };
export const nomer = (n) => `БА-${1000 + n}`;
