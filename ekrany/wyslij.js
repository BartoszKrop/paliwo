/* Okno wysyłania: sendForm() pokazuje paragon i wysyła obraz albo tekst; zapisz() zapisuje plik. */
import { wMiesiacu } from "../calc.js";
import { J, JEZYKI, tlumacz, t as _ } from "../jezyk.js";
import { miesiacN, paragon, tekst } from "../paragon.js";
import { kogo, miesN } from "../pobyt.js";
import { nm, okno, $, wn, press, dlg, toast } from "../ui.js";
import { kafel } from "./osoby.js";

/* język paragonu i tekstu do wysłania: ostatnio wybrany, bo pasażerowie często nie znają polskiego */
const KEY_W = "paliwo.jezykw";
let jezykW = J;
try { const k = localStorage.getItem(KEY_W); if (JEZYKI[k]) jezykW = k; } catch {}
/* paragon powstaje od razu, żeby „Wyślij obraz” działało prosto z kliknięcia */
export function sendForm(t, wyb = "") {
  const ja = p => (p === "me" ? tlumacz(jezykW).t("ja") : nm(p)), gotowe = {},
    /* cały miesiąc do wysłania: bez wydatków, które ktoś zapłacił tylko za siebie */
    ogol = t.m ? wMiesiacu({ ...t, costs: t.costs.filter(c => kogo(c).some(p => p !== c.by)) }, t.m) : t, zakres = () => (wyb ? t : ogol);
  okno({
    title: _("Wyślij rozliczenie"),
    body: `<div class="podglad" id="pg" tabindex="0"></div><div class="kafle" id="so"><button type="button" class="kaf" data-p="" aria-pressed="${!wyb}"><span class="tarcza wszyscy" aria-hidden="true">${ogol.ppl.length}</span><span>${t.m
      ? _("Cały miesiąc") : _("Wszyscy")}</span></button>${
      t.ppl.filter(p => p !== "me").map(p => kafel(p, p === wyb)).join("")
      }</div><div class="segm jw" id="sj" role="group" aria-label="${_("Język rozliczenia")}">${
        Object.entries(JEZYKI).map(([k, n]) =>
          `<button type="button" lang="${k}" data-j="${k}" aria-label="${n}" aria-pressed="${k === jezykW}">${k.toUpperCase()}</button>`).join("")
        }</div>`,
    foot: `<button type="button" class="btn" id="wt">${_("Wyślij tekst")}</button><button type="button" class="btn pri" id="wo" disabled>${_("Wyślij obraz")}</button>`
  });
  const pg = $("#pg"), wo = $("#wo"),
    osoba = () => wyb || undefined,
    blad = e => { if (e?.name !== "AbortError" && wo.isConnected) $("#er").textContent = _("Nie udało się wysłać"); };
  const klucz = () => jezykW + ":" + wyb;
  const rysuj = async () => {
    const k = klucz(), os = wyb, j = jezykW, mies = t.m ? " " + miesiacN(t.m, true, tlumacz(j).LOC) : "";
    wo.disabled = !gotowe[k];
    try {
      if (!gotowe[k]) {
        const cv = await paragon(zakres(), ja, osoba(), j),
          bl = await new Promise((ok, zle) => cv.toBlob(x => (x ? ok(x) : zle(new Error())), "image/png"));
        cv.setAttribute("role", "img");
        cv.lang = j;
        cv.setAttribute("aria-label", _("Paragon") + ": " + (os ? nm(os) : t.m ? miesN(t.m, true) : _("Wszyscy")));
        gotowe[k] = { cv, plik: new File([bl],
          `${(wn(t.name, tlumacz(j).t) + mies).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "paliwo"}.png`, { type: "image/png" }) };
      }
      if (k !== klucz() || !pg.isConnected) return;
      pg.replaceChildren(gotowe[k].cv);
      wo.disabled = false;
    } catch { if (k === klucz() && pg.isConnected) { pg.replaceChildren(); $("#er").textContent = _("Nie udało się narysować paragonu"); } }
  };
  $("#so").onclick = e => {
    const b = e.target.closest("[data-p]");
    if (!b) return;
    wyb = b.dataset.p;
    [...$("#so").children].forEach(x => press(x, x === b));
    rysuj();
  };
  $("#sj").onclick = e => {
    const b = e.target.closest("[data-j]");
    if (!b || b.dataset.j === jezykW) return;
    jezykW = b.dataset.j;
    try { localStorage.setItem(KEY_W, jezykW); } catch {}
    [...$("#sj").children].forEach(x => press(x, x === b));
    $("#er").textContent = "";
    rysuj();
  };
  wo.onclick = () => {
    const f = gotowe[klucz()].plik;
    if (navigator.canShare?.({ files: [f] })) return void navigator.share({ files: [f] }).then(() => dlg.close(), blad);
    zapisz(f, f.name);
    dlg.close();
    toast(_("Obraz zapisany"));
  };
  $("#wt").onclick = async () => {
    const text = tekst(zakres(), ja, osoba(), jezykW);
    try {
      if (navigator.share) { await navigator.share({ text }); dlg.close(); }
      else { await navigator.clipboard.writeText(text); dlg.close(); toast(_("Skopiowane")); }
    } catch (e) { blad(e); }
  };
  rysuj();
}
export function zapisz(blob, nazwa) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nazwa;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
