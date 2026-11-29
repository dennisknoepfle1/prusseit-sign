/* Pakete: Preise, Bausteine und Paketinhalte. Gemeinsam genutzt von pakete.html (Kundenseite, Konfigurator)
   und index.html (Paketvereinbarung im Kaufvertrag, Preis-Editor im Dashboard).
   Im Dashboard geänderte Preise liegen in der Tabelle package_config und werden mit applyConfig darübergelegt. */
(function (root) {
"use strict";
const CLASSES = [
  { k:"klein",  t:"Kleinwagen",   ex:"z. B. VW Polo, Opel Corsa" },
  { k:"mittel", t:"Mittelklasse", ex:"z. B. BMW 3er, Audi A4" },
  { k:"ober",   t:"Oberklasse",   ex:"z. B. Mercedes E-Klasse, BMW 5er" },
];
// p: fester Preis oder je Fahrzeugklasse
const MODS = {  // deliver: Prüfpunkt in der Auslieferungscheckliste
  cert:    { t:"GW-Zertifikat", d:"122-Punkte-Check, Ölwechsel, neuer TÜV, Mängel aus dem Check behoben, Zertifikat", p:{ klein:400, mittel:550, ober:800 }, ic:"shield", deliver:"GW-Zertifikat übergeben (122-Punkte-Check, Ölwechsel, neuer TÜV)" },
  // part:"cert" = steckt im Zertifikat (und damit in Plus/Premium); für Basis-Kunden einzeln buchbar
  tuev:    { t:"Neue HU/AU", d:"Frischer TÜV: Hauptuntersuchung mit Abgasuntersuchung", p:170, part:"cert", ic:"gauge", deliver:"Neue HU/AU durchgeführt, Plakette am Fahrzeug" },
  oil:     { t:"Service: Öl- und Filterwechsel", d:"Motoröl und Filter neu, Service im Serviceheft", p:250, part:"cert", ic:"drop", deliver:"Öl- und Filterwechsel durchgeführt, im Serviceheft eingetragen" },
  history: { t:"Auto History Plus", d:"CarVertical, Carfax und Gutachten zum Fahrzeug", p:150, ic:"doc", deliver:"Auto History Plus übergeben (CarVertical, Carfax, Gutachten)" },
  clean:   { t:"Endreinigung", d:"Innen und außen, glänzend zur Übergabe", p:150, ic:"spark", deliver:"Endreinigung durchgeführt" },
  winter:  { t:"Winterkompletträder", d:"Passend zum Fahrzeug, je nach Fahrzeugklasse", p:{ klein:350, mittel:550, ober:800 }, ic:"snow", deliver:"Winterkompletträder montiert oder mitgegeben" },
  swap:    { t:"Räderwechsel auf Winter", d:"Wir ziehen die Winterräder zum Saisonwechsel auf", p:50, ic:"wrench", deliver:"Termin für den Räderwechsel auf Winter vereinbart" },
};
// Zulassung: genau eine Variante
const REG = {
  zulpak: { t:"Zulassungspaket", d:"Deutschlandweite Online-Zulassung inklusive Wunschkennzeichen", p:240, ic:"plate", deliver:"Online-Zulassung mit Wunschkennzeichen erledigt" },
  zulbp:  { t:"Zulassung + Bereitstellungspaket", d:"Mit Warndreieck, Verbandsmaterial und Warnweste", p:280, ic:"kit", deliver:"Zulassung erledigt, Warndreieck, Verbandsmaterial und Warnweste im Fahrzeug" },
  self:   { t:"Kunde lässt selbst zu", d:"Bearbeitungsgebühr, weil die Abwicklung länger dauert", p:40, ic:"user", deliver:"Unterlagen für die Selbstzulassung übergeben" },
};
const PACKS = [
  { k:"basis", tier:"Ohne Zertifikat", t:"Basis", claim:"Das Fahrzeug, wie es ist. Geprüft und straßensicher.",
    mods:[], reg:null, price:{ klein:0, mittel:0, ober:0 },
    base:["Prüfung sicherheitsrelevanter Teile","Straßensicherer Zustand","Zustand wird dokumentiert"] },
  { k:"plus", tier:"Zertifiziert", t:"Plus", claim:"Zertifiziert, mit Vorgeschichte, zugelassen und blitzsauber.",
    mods:["cert","history","clean"], reg:"zulbp", price:{ klein:899, mittel:999, ober:1249 } },
  { k:"premium", tier:"Zertifiziert · Premium", t:"Premium", claim:"Alles aus Plus und sorglos durch den Winter.",
    mods:["cert","history","clean","winter","swap"], reg:"zulbp", price:{ klein:1199, mittel:1499, ober:1899 } },
];
// Preise und Inhalte aus dem Dashboard (Tabelle package_config) über die Standardwerte legen
function applyConfig(cfg){
  // erst auf Standard zurück, dann die Werte aus dem Dashboard darüber
  const cp = x => JSON.parse(JSON.stringify(x));
  for (const k of Object.keys(MODS)) MODS[k].p = cp(DEFAULTS.MODS[k].p);
  for (const k of Object.keys(REG)) REG[k].p = DEFAULTS.REG[k].p;
  PACKS.forEach((pk, i) => { const d = DEFAULTS.PACKS[i]; pk.price = cp(d.price); pk.mods = d.mods.slice(); pk.reg = d.reg; });
  if (!cfg) return;
  for (const [k, v] of Object.entries(cfg.mods || {})) if (MODS[k] && v?.p != null) MODS[k].p = v.p;
  for (const [k, v] of Object.entries(cfg.reg || {})) if (REG[k] && v?.p != null) REG[k].p = v.p;
  for (const pk of PACKS){ const v = cfg.packs?.[pk.k]; if (!v || pk.k === "basis") continue;
    if (v.price) pk.price = { ...pk.price, ...v.price };
    if (Array.isArray(v.mods)) pk.mods = v.mods.filter(m => MODS[m]);
    if (v.reg !== undefined) pk.reg = REG[v.reg] ? v.reg : null; }
}
// Standardwerte merken, damit der Editor „zurücksetzen“ kann
const DEFAULTS = JSON.parse(JSON.stringify({ MODS, REG, PACKS }));
const pOf = (x, c) => typeof x.p === "number" ? x.p : x.p[c];
root.PKD = { CLASSES, MODS, REG, PACKS, DEFAULTS, applyConfig, pOf };
})(window);
