/* „Podsumowanie” pobytu: podsumuj() liczy, podsumowanieForm() rysuje z tego tablicę jak znak drogowy i wysyła jako obraz. */
import { baseCents } from "../calc.js";
import { t as _, ile } from "../jezyk.js";
import { jazda, nowsze, miesN } from "../pobyt.js";
import { okno, fmt, lb, wn, nm, toast, dlg, $ } from "../ui.js";
import { zapisz } from "./wyslij.js";

const najczesciej = l => {
  const m = new Map();
  l.forEach(x => m.set(x, (m.get(x) || 0) + 1));
  return [...m].sort((a, b) => b[1] - a[1])[0] || null;
};
export function podsumuj(t) {
  const jazdy = [...t.costs].sort(nowsze).filter(jazda), dni = t.costs.map(c => c.dt).sort();
  return {
    km: jazdy.reduce((a, c) => a + c.fu.km, 0), ile: jazdy.length, cel: najczesciej(jazdy.map(c => c.w)),
    paliwo: jazdy.reduce((a, c) => a + (baseCents(t, c) || 0), 0), placi: najczesciej(t.costs.map(c => c.by)),
    od: (dni[0] || "").slice(0, 7), do: (dni[dni.length - 1] || "").slice(0, 7)
  };
}
/* wiersze tablicy: [opis, wartość, dopisek] */
const wiersze = (t, s) => [
  [_("Przejechane"), lb(s.km, 0) + " km", ile(s.ile, "przejazd", "przejazdy", "przejazdów")],
  [_("Najczęstszy cel"), s.cel ? wn(s.cel[0]) : "–", s.cel ? s.cel[1] + " ×" : ""],
  [_("Paliwo"), fmt(s.paliwo, t.cur), ""],
  [_("Najczęściej płaci"), s.placi ? (s.placi[0] === "me" ? _("ja") : nm(s.placi[0])) : "–", s.placi ? s.placi[1] + " ×" : ""]
];
async function tablica(t) {
  const s = podsumuj(t), W = 1080, H = 1350, cv = document.createElement("canvas"), c = cv.getContext("2d"), F = '"Overpass Variable",sans-serif';
  await document.fonts?.load(`800 60px ${F}`).catch(() => {});
  cv.width = W;
  cv.height = H;
  c.fillStyle = "#0A4DA6";
  c.fillRect(0, 0, W, H);
  c.strokeStyle = c.fillStyle = "#fff";
  c.lineWidth = 12;
  c.beginPath();
  c.roundRect(34, 34, W - 68, H - 68, 48);
  c.stroke();
  /* za długi tekst maleje, aż się zmieści */
  const pisz = (txt, x, y, px, waga = 800) => {
    do c.font = `${waga} ${px}px ${F}`;
    while (c.measureText(txt).width > W - 180 && (px -= 4) > 24);
    c.fillText(txt, x, y);
  };
  pisz(wn(t.name), 90, 180, 110);
  const okres = [s.od, s.do].filter(Boolean).map(m => miesN(m, true));
  pisz([...new Set(okres)].join(" – "), 90, 250, 44, 600);
  wiersze(t, s).forEach(([co, ile_, dop], i) => {
    const y = 330 + i * 235;
    c.fillRect(90, y, W - 180, 4);
    pisz(co, 90, y + 62, 40, 600);
    pisz(ile_, 90, y + 160, 96);
    if (dop) pisz(dop, 90, y + 205, 36, 600);
  });
  return cv;
}
export function podsumowanieForm(t) {
  okno({
    title: _("Podsumowanie"),
    body: `<div class="podglad cala" id="pg"></div>`,
    foot: `<button type="button" class="btn pri" id="wo" disabled>${_("Wyślij obraz")}</button>`
  });
  const pg = $("#pg"), wo = $("#wo");
  tablica(t).then(async cv => {
    const bl = await new Promise((ok, zle) => cv.toBlob(x => (x ? ok(x) : zle(new Error())), "image/png")),
      plik = new File([bl], `${wn(t.name).replace(/[^\p{L}\p{N}]+/gu, "-") || "paliwo"}.png`, { type: "image/png" });
    if (!pg.isConnected) return;
    cv.setAttribute("role", "img");
    cv.setAttribute("aria-label", _("Podsumowanie") + ": " + wiersze(t, podsumuj(t)).map(w => w.filter(Boolean).join(" ")).join(", "));
    pg.append(cv);
    wo.disabled = false;
    wo.onclick = () => {
      if (navigator.canShare?.({ files: [plik] })) {
        return void navigator.share({ files: [plik] }).then(() => dlg.close(), e => { if (e?.name !== "AbortError") $("#er").textContent = _("Nie udało się wysłać"); });
      }
      zapisz(plik, plik.name);
      dlg.close();
      toast(_("Obraz zapisany"));
    };
  }).catch(() => { if (pg.isConnected) $("#er").textContent = _("Nie udało się wysłać"); });
}
