/* Znaki informacyjne kategorii i ikony, rysowane ręcznie. Bez DOM; nazwa od użytkownika nigdy nie trafia do kodu SVG. */
const B = "#0A4DA6", K = "#14181A", W = "#fff";

/* tablica: niebieskie tło, cienka biała obwódka; pole = białe pole pod czarny piktogram */
const tabl = (rys, pole) =>
  `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="5" fill="${B}"/><rect x="1.9" y="1.9" width="36.2" height="36.2" rx="3.4" fill="none" stroke="${W}" stroke-width="1.2"/>${pole ? `<rect x="5.6" y="5.6" width="28.8" height="28.8" rx="1.4" fill="${W}"/>` : ""}${rys}</svg>`;
const linia = (d, w, k = K) => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const bryla = (d, k = K) => `<path d="${d}" fill="${k}" fill-rule="evenodd"/>`;
const kolo = (x, y, r, k = K) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${k}"/>`;

const Z = {
  paliwo: tabl(
    bryla("M11.4 10.3a2 2 0 0 1 2-2h8.2a2 2 0 0 1 2 2V28.6h1.2v3H10.2v-3h1.2zM14.1 11.2v5.9h6.8v-5.9z") +
    linia("M23.6 20h1.2a1.7 1.7 0 0 1 1.7 1.7v4.2a1.75 1.75 0 0 0 3.5 0V15.6l-4-4.2", 1.9) + bryla("M27.1 14.2h3.8v4.6h-2.2a1.6 1.6 0 0 1-1.6-1.6z"), 1),
  winieta: tabl(
    bryla("M11 8.4h18a2.6 2.6 0 0 1 2.6 2.6v12.2h-5.8a2.6 2.6 0 0 0-2.6 2.6v5.8H11A2.6 2.6 0 0 1 8.4 29V11A2.6 2.6 0 0 1 11 8.4z") +
    bryla("M25.2 31V26.4a1.2 1.2 0 0 1 1.2-1.2H31z") +
    bryla("M15.8 12h2.9l-.6 15.6h-6.2zM21.3 12h2.9l2 8.7c-2.6.6-4.1 2.2-4.3 4.6v2.3z", W), 1),
  autostrada: tabl(
    bryla("M14.6 6.6h4.3L18.4 33.4H7.6zM21.1 6.6h4.3L32.4 33.4H21.6z", W) +
    bryla("M5.4 10.2 10 12.6H30L34.6 10.2V22L30 19.6H10L5.4 22z", B) + bryla("M6.4 12 9.7 14.1H30.3L33.6 12V20.2L30.3 18.1H9.7L6.4 20.2z", W)),
  parking: tabl(bryla("M12.6 7.8h9.2a7.9 7.9 0 0 1 0 15.8h-3.6v8.6h-5.6zM18.2 12.6v6.2h3.1a3.1 3.1 0 0 0 0-6.2z", W)),
  jedzenie: tabl(
    bryla("M10.4 8.6h1.7v6.6h1.4V8.6h1.8v6.6h1.4V8.6h1.7v8.2a3.5 3.5 0 0 1-2.3 3.3V29.8a1.7 1.7 0 0 1-3.4 0V20.1a3.5 3.5 0 0 1-2.3-3.3z") +
    bryla("M28.8 8.6V29.8a1.7 1.7 0 0 1-3.4 0V22.4h-3.2c-.2-7.4 1.8-12.6 6.6-13.8z"), 1),
  nocleg: tabl(
    bryla("M7.9 12h2.8v10h21.4v7h-2.8v-3H10.7v3H7.9z") + kolo(14.7, 18, 2.5) + bryla("M18.4 20.6v-5h9.2a4.5 4.5 0 0 1 4.5 4.5v.5z"), 1),
  karnet: tabl(
    linia("M8 11.4 32 7.8", 1.7) + linia("M22.6 9.4v2.2c0 2.2-10.8.2-11.2 4.6v9.6h10.8", 1.8) +
    kolo(18.2, 16.3, 2.6) + linia("M16.9 21.4l.3 1.4h6.7l2.2 5.4", 3.7) + linia("M19.8 32 29.8 29.8c1-.2 1.7-.8 1.9-1.7", 1.7), 1),
  zakupy: tabl(
    linia("M7.9 10.4h3.4l3.6 14.8h13.6", 2.2) + bryla("M12.4 12.6h19.4l-2.7 9.8H14.8z") + kolo(16.8, 29.2, 2.3) + kolo(26.8, 29.2, 2.3), 1),
  auto: tabl(
    bryla("M13.6 8.6h12.8a2.4 2.4 0 0 1 2.3 1.7l2.2 7a3.6 3.6 0 0 1 1.8 3.1V28.6H7.3V20.4a3.6 3.6 0 0 1 1.8-3.1l2.2-7a2.4 2.4 0 0 1 2.3-1.7zM14.3 11.4 12.5 17.2h15L25.7 11.4zM16.6 21.6v1.8h6.8v-1.8z") +
    kolo(11.9, 22.5, 1.8, W) + kolo(28.1, 22.5, 1.8, W) + bryla("M8.4 28h4.8v2.4a1.2 1.2 0 0 1-1.2 1.2H9.6a1.2 1.2 0 0 1-1.2-1.2zM26.8 28h4.8v2.4a1.2 1.2 0 0 1-1.2 1.2H28a1.2 1.2 0 0 1-1.2-1.2z") +
    linia("M7.8 15.2h1.2M31 15.2h1.2", 2), 1),
  inne: tabl(
    kolo(16, 16.2, 8) + kolo(23.6, 23.4, 9.6, W) + kolo(23.6, 23.4, 8.2) + `<circle cx="23.6" cy="23.4" r="5.9" fill="none" stroke="${W}" stroke-width="1.1"/>` + bryla("M22.7 20h2.2v6.8h-2.2v-4.6l-1.3.6v-1.9z", W), 1)
};

export const KAT = [
  ["paliwo", "Paliwo"], ["winieta", "Winieta"], ["autostrada", "Autostrada"], ["parking", "Parking"],
  ["jedzenie", "Jedzenie"], ["nocleg", "Nocleg"], ["karnet", "Karnet"], ["zakupy", "Zakupy"]
].map(([id, n]) => ({ id, n }));
/* nazwy, które apka zapisuje sama; w danych zawsze po polsku */
export const NAZWY = [...KAT.map(k => k.n), "Wydatek", "Przejazd", "Wyjazd", "Moje położenie"];

/* początki słów (bez polskich znaków); „=” na końcu znaczy całe słowo */
const SLOWA = {
  paliwo: "paliw tankow zatankow benzyn diesel ropa= ropy= rope= lpg= gaz= e10= pb95 pb98 on= stacj orlen shell= bp= circle= ladowani ladowark adblue fuel tanken sprit",
  winieta: "winiet vignet",
  autostrada: "autostrad bramk viatoll etoll mauto= myto= myta= maut= toll tunel ekspresow asfinag drogow a1= a2= a4=",
  parking: "parking parkow parkomat postoj garaz",
  jedzenie: "jedzen obiad kolacj sniadan lunch pizz burger kebab restaurac knajp bar= barze= kaw= kawa= kawy= kawe= kawk kawiarn piwo= piwa= piwk napoj herbat przekask zapiekank hotdog hot= mcd= mcdonald kfc= lody= schronisk essen food= dinner breakfast mittagess abendess fruhstuck restaurant kaffee coffee jause zarcie jadlo= deser",
  nocleg: "nocleg hotel hostel motel apartament airbnb booking kwater pensjonat domek domku domki pokoj= pokoje= kemping camping spanie= unterkunft accommodation mieszkani",
  karnet: "karnet skipass ski narty= nart= narciar wyciag gondol kolejk snowboard stok= stoku= liftkart lift= lawin",
  zakupy: "zakup sklep spozywcz biedronk lidl= zabk spar= billa= hofer= migros= coop= aldi= kaufland rewe= edeka= market supermarket drogeri einkauf shopping groceries aptek",
  auto: "przejazd tras dojazd podwozk podwiez samochod auto= auta= fahrt= drive="
};
const REG = Object.entries(SLOWA).map(([id, s]) =>
  [id, new RegExp(`(?:^|[^a-z0-9])(?:${s.split(" ").map(w => (w.endsWith("=") ? w.slice(0, -1) + "(?![a-z0-9])" : w)).join("|")})`)]);
const prosto = s => String(s ?? "").toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/* znak dla nazwy wydatku; wygrywa słowo, które stoi najwcześniej („obiad w hotelu” to jedzenie) */
export function znak(nazwa) {
  const s = prosto(nazwa);
  let id = "inne", min = Infinity;
  for (const [k, r] of REG) {
    const i = s.search(r);
    /* „przejazd autostradą” to nadal opłata za autostradę */
    if (i >= 0 && i < min && !(k === "auto" && id === "autostrada")) { min = i; id = k; }
  }
  return Z[id];
}

const ik = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
export const IK = {
  wstecz: ik('<path d="M20 12H4.5M11 5l-7 7 7 7"/>'),
  edytuj: ik('<path d="M4 20l1-4.6L16.2 4.2a1.7 1.7 0 0 1 2.4 0l1.2 1.2a1.7 1.7 0 0 1 0 2.4L8.6 19zM13.6 6.8l3.6 3.6"/>'),
  wyslij: ik('<path d="M12 15V3.5M7.2 8 12 3.2 16.8 8M4.5 13v5.8a1.7 1.7 0 0 0 1.7 1.7h11.6a1.7 1.7 0 0 0 1.7-1.7V13"/>'),
  zamknij: ik('<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>'),
  dane: ik('<ellipse cx="12" cy="5.8" rx="7.5" ry="2.8"/><path d="M4.5 5.8v12.4c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V5.8M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/>'),
  plus: ik('<path d="M12 4.5v15M4.5 12h15"/>'),
  idz: ik('<circle cx="13" cy="4.5" r="2"/><path d="M13 8.5l-1.5 6 3.5 3 1.5 4M11.5 14.5l-1 3.5-3 3.5M13 8.5l-4 2-1 3.5M13.3 9.5l2 2.5 3 1"/>'),
  strzalka: ik('<path d="M9 5l7 7-7 7"/>'),
  auto: ik('<path d="M4.2 11.5 6 6.6A1.9 1.9 0 0 1 7.8 5.3h8.4A1.9 1.9 0 0 1 18 6.6l1.8 4.9M3 17.3v-3.6a2.2 2.2 0 0 1 2.2-2.2h13.6a2.2 2.2 0 0 1 2.2 2.2v3.6zM5 17.3v2.2M19 17.3v2.2M7 14.4h.2M16.8 14.4h.2"/>'),
  wozek: ik('<path d="M2.5 4h2.6l2.4 11.2h10.6L20.5 7.5H6"/><path d="M8.8 19.6h.1M16.8 19.6h.1" stroke-width="3.4"/>'),
  dystrybutor: ik('<path d="M4.5 20.5V5.2a1.7 1.7 0 0 1 1.7-1.7h6.1A1.7 1.7 0 0 1 14 5.2v15.3M3 20.5h12.5M7.6 8.8h3.3M14 12.5h1.6a1.6 1.6 0 0 1 1.6 1.6v2.6a1.75 1.75 0 0 0 3.5 0V9.2l-3.4-3.6"/>'),
  gory: ik('<path d="M2.5 19.5 9.3 6.5l4.3 8.2M11.4 19.5l5-8.7 5.1 8.7zM2.5 19.5h9"/>'),
  jezyk: ik('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5.4-5 12.6 0 18M12 3c5 5.4 5 12.6 0 18"/>'),
  tutaj: ik('<circle cx="12" cy="12" r="6.2"/><path d="M12 2.5v3.3M12 18.2v3.3M2.5 12h3.3M18.2 12h3.3"/>')
};
