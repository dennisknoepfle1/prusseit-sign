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
// Einzelleistungen je Baustein: so sieht der Kunde, was alles drinsteckt (im Dashboard änderbar).
// base: steckt in jedem Fahrzeug (auch Basis), service: nur in Plus und Premium.
// Achtung: Was hier steht, wird in der Paketvereinbarung mit unterschrieben, also nur, was wirklich bei jedem Fahrzeug passiert.
const GROUPS = {
  base:    { t:"Geprüft und straßensicher" },
  service: { t:"Service und Betreuung" },
  cert:    { t:"Technik und Sicherheit" },
  tuev:    { t:"Neue HU/AU" },
  oil:     { t:"Service: Öl- und Filterwechsel" },
  history: { t:"Historie und Transparenz" },
  clean:   { t:"Optik und Pflege" },
  zulpak:  { t:"Zulassung" },
  zulbp:   { t:"Zulassung und Bereitstellung" },
  self:    { t:"Selbstzulassung" },
  winter:  { t:"Winterkompletträder" },
  swap:    { t:"Räderwechsel auf Winter" },
};
const POINTS = {
  base:    ["Prüfung sicherheitsrelevanter Teile","Straßensicherer Zustand","Zustand wird dokumentiert"],
  service: ["Fahrzeugpapiere vollständig geprüft","Übergabe mit digitaler Checkliste","Persönliche Fahrzeugeinweisung","Kaufvertrag digital und als PDF per E-Mail","Fester Ansprechpartner nach dem Kauf"],
  cert:    ["122-Punkte-Check in der Meisterwerkstatt","Alle Auffälligkeiten aus dem Check behoben","Neue HU/AU","Motoröl gewechselt","Ölfilter erneuert","Bremsanlage geprüft (Beläge und Scheiben)","Bremsflüssigkeit geprüft","Reifenprofil und Reifenalter geprüft","Batterie getestet","Fehlerspeicher ausgelesen und gelöscht","Beleuchtung vollständig geprüft","Klimaanlage auf Funktion geprüft","Alle Flüssigkeiten aufgefüllt","Abschluss-Probefahrt durch den Meister","Zertifikat-Urkunde zum Fahrzeug"],
  tuev:    ["Hauptuntersuchung (HU)","Abgasuntersuchung (AU)","Neue Prüfplakette"],
  oil:     ["Motoröl gewechselt","Ölfilter erneuert","Eintrag ins Serviceheft"],
  history: ["CarVertical-Bericht","Carfax-Bericht","Kilometerstand auf Plausibilität geprüft","Unfall- und Schadenshistorie geprüft","Diebstahl-Abfrage","Alle Berichte zum Mitnehmen"],
  clean:   ["Handwäsche","Felgen gereinigt","Innenraum gesaugt","Polster gereinigt","Scheiben innen und außen","Cockpit und Kunststoffe gepflegt","Türfalze und Kofferraum gereinigt","Geruchsneutralisierung"],
  zulpak:  ["Deutschlandweite Online-Zulassung","Wunschkennzeichen","Kennzeichen geprägt und montiert","Plaketten angebracht"],
  zulbp:   ["Deutschlandweite Online-Zulassung","Wunschkennzeichen","Kennzeichen geprägt und montiert","Plaketten angebracht","Warndreieck im Fahrzeug","Verbandskasten im Fahrzeug","Warnweste im Fahrzeug"],
  self:    ["Zulassungsunterlagen vorbereitet und übergeben"],
  winter:  ["Kompletträder passend zum Fahrzeug","Markenreifen mit Alpine-Symbol","Neuwertiges Profil","Felgen mit Gutachten","Reifendrucksensoren (RDKS) verbaut","Räder gewuchtet"],
  swap:    ["Termin zum Saisonwechsel","Wechsel in unserer Werkstatt","Radschrauben mit Drehmoment angezogen","RDKS angelernt","Luftdruck eingestellt","Sommerräder gewaschen und verpackt"],
};
// Leistungen einer Auswahl, gruppiert: sel = { pack, reg, extra:[…] } → [{ k, t, pts:[…], inPack }]
function groupsFor(sel){
  const pk = PACKS.find(p => p.k === sel.pack) || PACKS[0];
  const mods = pk.mods.concat((sel.extra || []).filter(m => !pk.mods.includes(m)));
  const hasCert = mods.includes("cert");
  const reg = pk.reg || sel.reg;
  const keys = ["base"].concat(pk.k !== "basis" ? ["service"] : [], mods.filter(m => !(hasCert && MODS[m]?.part === "cert")), reg ? [reg] : []);
  const order = Object.keys(GROUPS);
  return [...new Set(keys)].sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .filter(k => POINTS[k]?.length).map(k => ({ k, t:GROUPS[k].t, pts:POINTS[k].slice(), inPack:k === "base" || k === "service" || pk.mods.includes(k) || pk.reg === k }));
}
const countFor = sel => groupsFor(sel).reduce((s, g) => s + g.pts.length, 0);
const packCount = k => countFor({ pack:k, reg:null, extra:[] });

// Preise und Inhalte aus dem Dashboard (Tabelle package_config) über die Standardwerte legen
function applyConfig(cfg){
  // erst auf Standard zurück, dann die Werte aus dem Dashboard darüber
  const cp = x => JSON.parse(JSON.stringify(x));
  for (const k of Object.keys(MODS)) MODS[k].p = cp(DEFAULTS.MODS[k].p);
  for (const k of Object.keys(REG)) REG[k].p = DEFAULTS.REG[k].p;
  PACKS.forEach((pk, i) => { const d = DEFAULTS.PACKS[i]; pk.price = cp(d.price); pk.mods = d.mods.slice(); pk.reg = d.reg; });
  for (const k of Object.keys(POINTS)) POINTS[k] = DEFAULTS.POINTS[k].slice();
  if (!cfg) return;
  for (const [k, v] of Object.entries(cfg.points || {})) if (POINTS[k] && Array.isArray(v)) POINTS[k] = v.map(x => String(x).trim()).filter(Boolean);
  for (const [k, v] of Object.entries(cfg.mods || {})) if (MODS[k] && v?.p != null) MODS[k].p = v.p;
  for (const [k, v] of Object.entries(cfg.reg || {})) if (REG[k] && v?.p != null) REG[k].p = v.p;
  for (const pk of PACKS){ const v = cfg.packs?.[pk.k]; if (!v || pk.k === "basis") continue;
    if (v.price) pk.price = { ...pk.price, ...v.price };
    if (Array.isArray(v.mods)) pk.mods = v.mods.filter(m => MODS[m]);
    if (v.reg !== undefined) pk.reg = REG[v.reg] ? v.reg : null; }
}
// Standardwerte merken, damit der Editor „zurücksetzen“ kann
const DEFAULTS = JSON.parse(JSON.stringify({ MODS, REG, PACKS, POINTS }));
const pOf = (x, c) => typeof x.p === "number" ? x.p : x.p[c];
root.PKD = { CLASSES, MODS, REG, PACKS, GROUPS, POINTS, DEFAULTS, applyConfig, pOf, groupsFor, countFor, packCount };
})(window);
