// Какво от модулите напуска сървъра. Формата е същата като пълното състояние, затова екраните ползват едни и същи функции.
import { okolo } from './dnevnik.js';
import { zatvorena, broyGlasove, glasoveNa } from './ankety.js';
import { mesetsi } from './naemi.js';
import { granitsi } from '../../../abonament/src/niva.js';

const bez = (x, ...poleta) => Object.fromEntries(Object.entries(x).filter(([k]) => !poleta.includes(k)));
export function izgledModuli(m, { portal, kasa, p, dnes, sega, nivo, tayni = {} }) {
  const c = okolo({ portal, kasa, p, dnes, sega, nivo, tayni }), upravlyava = c.moga('upravlyava'), vodi = c.moga('vodi'), vizhda = upravlyava || c.moga('vizhda');
  const moi = c.obektiNa(p.id).map((o) => o.id);
  const ankety = m.ankety.map((x) => {
    const kray = zatvorena(x, c.tochno), glas = x.glasove.filter((g) => g.koy === p.id).map((g) => ({ za: g.za, den: g.den, otgovor: g.otgovor }));
    const pokazhi = kray || (x.vizhda === 'glas' && glas.length > 0);
    return { ...bez(x, 'glasove'), kray, broy: pokazhi ? broyGlasove(x, tayni) : null, glasuvali: x.glasove.length, mozhe: x.pravo === 'chovek' ? new Set(portal.vrazki.filter((v) => v.obekt !== null && !v.spryan && (!v.do || v.do >= dnes)).map((v) => v.potrebitel)).size : portal.obekti.length, moi: glas, za: kray ? [] : glasoveNa(x, portal, p.id, dnes).filter((za) => !x.glasove.some((g) => g.za === za)) };
  });
  const signali = m.signali.filter((x) => vodi || x.podal === p.id || (x.vidim && x.vid !== 'oplakvane')).map((x) => {
    const moy = x.podal === p.id, y = { ...bez(x, 'iAz'), moy, iAz: x.iAz.length, azSashto: x.iAz.includes(p.id), izpalnitel: m.kontragenti.find((k) => k.id === x.kontragent)?.ime ?? '' };
    if (vodi) return y;
    // Чуждият сигнал се вижда без името, снимките и кореспонденцията на подателя.
    return moy ? bez(y, 'kontragent') : { ...bez(y, 'podal', 'podalIme', 'gost', 'kontragent', 'dok', 'faylove', 'hod'), faylove: [], hod: [] };
  });
  const sabraniya = m.sabraniya.filter((x) => upravlyava || x.st !== 'chernova').map((x) => (upravlyava ? x : { ...bez(x, 'prisastvie', 'deklaratsii', 'svidetel', 'saobshtenieSvidetel'), ...(x.st === 'provedeno' ? { prisastvie: Object.fromEntries(Object.keys(x.prisastvie).map((o) => [o, {}])), deklaratsii: x.deklaratsii.map(({ obekt, glasove }) => ({ obekt, glasove })) } : { glasove: undefined }) }));
  const zaemaniya = m.zaemaniya.map((x) => (vizhda || x.koy === p.id ? { ...x, moe: x.koy === p.id } : { id: x.id, zala: x.zala, data: x.data, ot: x.ot, do: x.do, st: x.st })).filter((x) => x.moe !== undefined || ['da', 'chaka'].includes(x.st));
  return {
    mozhe: { upravlyava, vodi, vizhda, potvarzhdava: c.moga('potvarzhdava'), uchastva: c.moga('uchastva') },
    nivo, granitsi: granitsi(nivo), tochno: c.tochno, dnes,
    sabraniya, ankety, signali, zaemaniya, zali: m.zali,
    mesta: vodi ? m.mesta : m.mesta.map((x) => bez(x, 'kod', 'kontragent')),
    sabitiya: m.sabitiya.filter((x) => vizhda || vodi || x.vizhda === 'vsichki'),
    saorazheniya: m.saorazheniya.map((x) => (vizhda || vodi ? x : bez(x, 'koy'))),
    sravneniya: m.sravneniya.filter((x) => upravlyava || vizhda || x.vidimo),
    // Договорите и данните на фирмите са за управлението. Собственикът вижда какво се отдава и за колко.
    naemi: vizhda ? m.naemi.map((x) => ({ ...x, mesetsi: mesetsi(x, kasa, dnes) })) : m.naemi.map(({ id, vid, predmet, naem, ot, do: do_, prekraten, fond, reshenie }) => ({ id, vid, predmet, naem, ot, do: do_, prekraten, fond, reshenie })),
    kontragenti: vizhda || vodi ? m.kontragenti.map((x) => (vizhda ? { ...x, chakaIban: x.chakaIban && { ...x.chakaIban, moy: x.chakaIban.koy === p.id } } : bez(x, 'iban', 'chakaIban'))) : [],
    dogovori: vizhda ? m.dogovori : [],
    povtaryashti: vizhda ? m.povtaryashti : [],
    dokumenti: vodi || vizhda ? m.dokumenti.map((x) => (!vodi && x.tip === 'signal_nov' ? { ...x, otnosno: 'Сигнал', ot: '', faylove: [] } : !vodi && x.vrazka?.vid === 'deklaratsiya' ? { ...x, ot: '', faylove: [] } : bez(x, 'iskane'))) : [],
    napomneni: vodi ? m.napomneni : {},
    spravki: vodi ? m.spravki : m.spravki.filter((x) => x.chovek === p.id || moi.includes(x.obekt) && !x.chovek),
    iskaniya: m.dokumenti.filter((x) => x.iskane && !x.priklyuchen && !x.anuliran && (vodi || x.iskane.endsWith(`|${p.id}`))).map((x) => ({ nomer: x.nomer, den: x.den, ot: x.ot, obekt: x.iskane.split('|')[1], chovek: x.iskane.split('|')[2] })),
  };
}
/** Файловете, които човекът може да отвори: само тези от записи, които вижда. */
export function vizhdaFayl(izgled, id) {
  const tarsi = (x) => (Array.isArray(x) ? x.some(tarsi) : x && typeof x === 'object' ? (Array.isArray(x.faylove) && x.faylove.some((f) => f.id === id)) || Object.values(x).some(tarsi) : false);
  return tarsi(izgled);
}
