/* Stan otwartej mapy: jeden obiekt M, pierwszy argument prawie każdej funkcji w mapa/. Nowy przy każdym otwarciu, więc spóźniona odpowiedź z sieci nie rusza następnej mapy. */
import { profil } from "../auto.js";
import { klucz, ZAPAS } from "../droga.js";
import { sel } from "./format.js";
import { MIEDZY, P } from "./pamiec.js";

/* o = to, z czym otwarto mapę: { rodzaj: "p" | "d" | "", dom, cel, zPrzejazdu, uzyj, lista, l100 } */
export function nowyStan(d, o) {
  const M = {
    ...o, d, nag: sel("#m-nag"), tresc: sel("#m-tresc"), ark: sel("#m-ark"), chwyt: sel("#m-chwyt"),
    tryb: o.cel ? "trasa" : "okolica", /* zakładka */
    widok: "lista", /* treść arkusza: lista, stacja, szukaj, punkty, opcje, suwak */
    skad: o.dom, przez: [], ja: null, /* start, punkty „Przez”, położenie z GPS */
    wybrana: null, powrot: null, szukane: "", wpis: false, wiecejG: {}, wiecej: false, tylkoTanie: false,
    wybraneT: [], wybraneDla: "", /* stacje wybrane do tankowania { key, n, m, lat, lng, kraj, mop, tid }: wiążą plan; tid = trasa, na której je sprawdzono; dla jakiego Z i Do */
    tank: null, wroc: "", powrotT: "", /* otwarty wybór stacji (opis w tankowanie.js), widok pod kartą, dokąd wraca fokus w planie */
    gr: null, sr: null, /* granice krajów, średnie krajowe */
    map: null, GL: null, tloBlad: false, bezMapy: false, znaki: new Map(), kropki: [],
    ruszyl: false, dopas: false, /* mapę przesunięto palcem, widok już dopasowany */
    T: null, seq: 0, /* policzona trasa i numer ostatniego pytania o nią */
    pam: null, bezPam: {}, planPam: {}, /* wyniki liczone raz na zmianę danych */
    poz: "pol", wTym: "", celH: 0, /* arkusz: wybrana wysokość, obecna, w pikselach */
    ostatni: {}, gotowe: [], pamSkrol: 0, /* co ostatnio narysowano, podpowiedzi szukania, przewinięcie listy */
    ec: { trwa: false, blad: false }, om: { trwa: false, blad: false }, tm: undefined, /* pytania o ceny i o stacje */
    uwaga: "", zapowiedz: "", bladTu: "", wybor: null, poPrzytrzymaniu: false, zSesji: false
  };
  if (MIEDZY.sesja && pasuje(M, MIEDZY.sesja)) { ({ skad: M.skad, cel: M.cel, przez: M.przez, wybraneT: M.wybraneT, wybraneDla: M.wybraneDla } = MIEDZY.sesja); M.zSesji = true; }
  /* z formularza: kilometry przez punkty wracają tylko dla tej samej trasy, którą tam wpisano */
  M.zFormularza = M.tryb === "trasa" ? klucz(M.skad) + ";" + klucz(M.cel) : "";
  return M;
}
export const zyje = (M) => M.d.isConnected && M.d.open;
const pasuje = (M, o) => !M.cel || (klucz(o.skad) === klucz(M.dom) && klucz(o.cel) === klucz(M.cel));
/* dane auta, w litrach; zapas nigdy większy niż pół baku, w starych zapisach go nie ma */
export const auto = (M) => {
  const moje = profil(), bak = moje?.bak || P.bak || 50;
  return { bak, jest: Math.min(P.jest ?? 25, bak), l100: moje?.l100 || P.l100 || (M.l100 > 0 ? +M.l100 : 7), zapas: Math.min(P.zapas || ZAPAS, Math.floor(bak / 2)) };
};
