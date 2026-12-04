/* Kaufvertrag Seite 1 auslesen: Kunde, Fahrzeug, Zahlung.
   Wird beim Anlegen des Vertrags (PC) einmal ausgeführt und in deals.kv gespeichert,
   damit das Auslieferungsportal den Vorgang sofort öffnet, ohne das PDF zu laden.
   PDFs mit Text werden direkt gelesen. Reine Bild-PDFs (z. B. „als Bild gedruckt“) per Texterkennung. */
(function(){
const WMI = { WVW:"VW", WVG:"VW", WV1:"VW", WV2:"VW", WAU:"Audi", WUA:"Audi", TRU:"Audi", WBA:"BMW", WBS:"BMW", WBY:"BMW", WMW:"MINI", WDD:"Mercedes-Benz", WDB:"Mercedes-Benz", W1K:"Mercedes-Benz", W1N:"Mercedes-Benz", W1V:"Mercedes-Benz", WDC:"Mercedes-Benz",
  WF0:"Ford", WF1:"Ford", W0L:"Opel", W0V:"Opel", VSS:"Seat", VSE:"Seat", TMB:"Skoda", VF1:"Renault", VF3:"Peugeot", VF7:"Citroën", VR3:"Peugeot", VR7:"Citroën", VXK:"Opel", ZFA:"Fiat", ZFF:"Ferrari", ZAR:"Alfa Romeo", ZHW:"Lamborghini",
  WP0:"Porsche", WP1:"Porsche", JTD:"Toyota", JTN:"Toyota", JTM:"Toyota", SB1:"Toyota", VNK:"Toyota", NMT:"Toyota", JMZ:"Mazda", JMB:"Mitsubishi", JN1:"Nissan", SJN:"Nissan", VSK:"Nissan", JHM:"Honda", SHH:"Honda", KNA:"Kia", KNE:"Kia", U5Y:"Kia", KMH:"Hyundai", TMA:"Hyundai", NLH:"Hyundai",
  YV1:"Volvo", YV4:"Volvo", LVY:"Volvo", SAL:"Land Rover", SAJ:"Jaguar", VF8:"Smart", WME:"Smart", JSA:"Suzuki", TSM:"Suzuki", UU1:"Dacia", VWV:"VW", LRW:"Tesla", XP7:"Tesla", "5YJ":"Tesla", LSJ:"MG", SAR:"Rover", JF1:"Subaru", ZCF:"Iveco", LJ1:"BYD", LGX:"BYD" };
const VERSION = 2;
const TESS = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/";
let tessLoad = null, worker = null, idleT = null;
const loadTess = () => tessLoad ||= new Promise((ok, fail) => { if (window.Tesseract) return ok(); const sc = document.createElement("script"); sc.src = TESS + "tesseract.min.js"; sc.onload = ok; sc.onerror = () => { tessLoad = null; fail(new Error("Texterkennung nicht erreichbar")); }; document.head.appendChild(sc); });
async function getWorker(){
  clearTimeout(idleT);
  if (!worker){ await loadTess(); worker = Tesseract.createWorker("deu", 1, { workerPath:TESS + "worker.min.js", corePath:"https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1", langPath:"https://cdn.jsdelivr.net/npm/@tesseract.js-data/deu@1.0.0/4.0.0_best_int" }); }
  try { return await worker; } catch(e){ worker = null; throw e; }
}
const releaseWorker = () => { clearTimeout(idleT); idleT = setTimeout(async () => { const w = worker; worker = null; try { (await w)?.terminate(); } catch {} }, 60000); };

const clean = v => { v = (v || "").replace(/\s+/g, " ").replace(/^[\s:|.,;-]+|[\s:|,;]+$/g, "").trim(); return v && !/^[-–—_|.]+$/.test(v) ? v : null; };
const fixFin = v => { v = (v || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!v) return null; v = v.replace(/O/g, "0").replace(/I/g, "1").replace(/Q/g, "0"); /* O, I, Q gibt es in einer FIN nicht (L schon) */ return v.length >= 11 ? v.slice(0, 17) : null; };
const unfall = vs => vs == null ? null : !vs || /^(nein|keine?n?|unfallfrei|-)$/i.test(vs) ? true : /^ja\b|unfall/i.test(vs) ? false : null;
function finish(out){
  const fz = out.fz;
  fz.fin = fixFin(fz.fin);
  if (fz.km) fz.km = fz.km.replace(/\s*km\.?$/i, "").trim() || null;
  fz.hersteller = fz.fin ? WMI[fz.fin.slice(0,3)] || null : null;
  out.v = VERSION; out.read_at = new Date().toISOString();
  return out;
}

/* PDF mit Text: Textstücke mit Position */
function fromText(it, W, H){
  const out = { kunde:{}, fz:{}, zahlung:{}, src:"text" };
  const LABELS = new Set(["FIN","HSN/TSN","Leistung","nächste HU","Kilometerstand","Garantiebeginn","Erstzulassung","Ex-Nutzungsart","Vorbesitzer","Farbe","Vorschaden","Schaden Details"]);
  const row = (lab, fuzzy) => { const l = it.find(i => fuzzy ? fuzzy.test(i.s) : i.s === lab); if (!l) return undefined;
    const right = it.filter(i => Math.abs(i.y - l.y) < 2.5 && i.x > l.x + 2).sort((a,b) => a.x - b.x);
    const nextLab = right.find(i => LABELS.has(i.s)); return right.filter(i => i !== l && (!nextLab || i.x < nextLab.x) && !LABELS.has(i.s)).map(i => i.s).join(" ").trim() || null; };
  const fz = out.fz;
  fz.fin = row("FIN"); fz.kw = clean(row("Leistung")); fz.hu = clean(row("nächste HU")); fz.km = clean(row("Kilometerstand"));
  fz.ez = clean(row("Erstzulassung")); fz.vorbesitzer = clean(row("Vorbesitzer")); fz.farbe = clean(row("Farbe"));
  const vs = row("Vorschaden"); fz.vorschaden = clean(vs); fz.unfallfrei = unfall(vs === undefined ? null : vs || "");
  const kv = it.find(i => /^KAUFVERTRAG$/i.test(i.s));
  if (kv){ const m = it.filter(i => i.y < kv.y - 14 && i.y > kv.y - 60 && i.x < W*0.35 && !/^(ÜBER|\(\+\))/.test(i.s)).sort((a,b) => b.y - a.y)[0]; fz.modell = m?.s || null; }
  const left = it.filter(i => i.x < W*0.5 && i.y > H*0.65).sort((a,b) => b.y - a.y);
  const sal = left.findIndex(i => /^(Herrn?|Frau|Firma|Eheleute)$/i.test(i.s));
  if (sal >= 0) customer(out, left.slice(sal + 1, sal + 8).filter(i => Math.abs(i.x - left[sal].x) < 6).map(i => i.s));
  out.verkaeufer = clean(row(null, /^Es bediente Sie$/));
  out.vorgang = (it.find(i => /^#\d+$/.test(i.s)) || {}).s || null;
  out.zahlung.weise = clean(row(null, /^Zahlungsweise:?$/));
  out.zahlung.gesamt = clean(row(null, /^Gesamtbetrag:?$/));
  money(out, it.map(i => i.s));
  return out;
}
function customer(out, lines){
  const meta = s => /^(E-?Mail|Telefon|Mobil|Tel\.?|Fax):/i.test(s);
  out.kunde.mail = clean((lines.find(s => /^E-?Mail:/i.test(s)) || "").replace(/^E-?Mail:\s*/i, ""));
  out.kunde.tel = clean((lines.find(s => /^(Telefon|Mobil|Tel\.?):/i.test(s)) || "").replace(/^(Telefon|Mobil|Tel\.?):\s*/i, ""));
  const a = lines.filter(s => !meta(s) && !/^\d{1,4}\s?[a-zA-Z]?$/.test(s.trim())), // einzelne Hausnummer-Textstücke weglassen
    plz = a.findIndex(s => /^(D-?\s?)?\d{5}\s+\S/.test(s.trim()));
  if (plz >= 2){ // Name (bei Firmen: Firma, Ansprechpartner), Straße, PLZ Ort
    out.kunde.name = clean(a.slice(0, plz - 1).map(s => s.replace(/\s+[.,]$/, "")).join(", "));
    out.kunde.strasse = clean(a[plz - 1]); out.kunde.ort = clean(a[plz]);
  } else {
    out.kunde.name = clean((a[0] || "").replace(/\s+[.,]$/, ""));
    out.kunde.strasse = clean(a[1]); out.kunde.ort = clean(a[2]);
  }
}
function money(out, strs){
  const anz = strs.find(s => /Anzahlung/i.test(s) && /\d/.test(s));
  let a = anz ? ((anz.match(/([\d.]+,(?:\d{2}|-))\s*(€|EUR)?/) || [])[0] || "").trim() || null : null;
  if (a && !/€|EUR/.test(a)) a += " €";
  out.zahlung.anzahlung = a;
  out.zahlung.inzahlung = strs.some(s => /inzahlung/i.test(s));
}

/* Bild-PDF: Zeilen aus der Texterkennung. Jede Zeile: ganzer Text, linke Spalte, rechte Spalte */
const FZ = [["fin",/FIN/],["hsn",/HSN\s*\/\s*TSN/],["kw",/Leistung/],["hu",/n[äa]chste\s+HU/i],["km",/Kilometerstand/],["gb",/Garantiebeginn/],["ez",/Erstzulassung/],["nutz",/Ex-?\s?Nutzungsart/],["vorbesitzer",/Vorbesitzer/],["farbe",/Farbe/],["vorschaden",/Vorschaden/],["sd",/Schaden\s+Details/]];
function fromLines(L){
  const out = { kunde:{}, fz:{}, zahlung:{}, src:"ocr" }, f = {};
  for (const { s } of L){
    const hits = [];
    for (const [k, re] of FZ){ const m = new RegExp("(?:^|\\s)(" + re.source + ")(?=\\s|:|$)", re.flags).exec(s); if (m) hits.push({ k, i:m.index + m[0].length - m[1].length, e:m.index + m[0].length }); }
    if (hits.length < 2) continue; // nur die Fahrzeugtabelle, nicht Fließtext
    hits.sort((a,b) => a.i - b.i);
    hits.forEach((h, n) => { if (!(h.k in f)) f[h.k] = s.slice(h.e, n + 1 < hits.length ? hits[n+1].i : undefined); });
  }
  const fz = out.fz;
  fz.fin = f.fin; fz.kw = clean(f.kw); fz.hu = clean(f.hu); fz.km = clean(f.km); fz.ez = clean(f.ez);
  fz.vorbesitzer = clean(f.vorbesitzer); fz.farbe = clean(f.farbe);
  fz.vorschaden = clean(f.vorschaden); fz.unfallfrei = unfall("vorschaden" in f ? clean(f.vorschaden) || "" : null);
  const ub = L.findIndex(l => /^[ÜU]BER EIN/i.test(l.s));
  if (ub >= 0 && L[ub + 1]) fz.modell = clean(L[ub + 1].s.split(/®|\s\d+\s*Stk/)[0].replace(/[%©°*]+$/, ""));
  const top = L.slice(0, Math.max(0, L.findIndex(l => /^KAUFVERTRAG\b/i.test(l.s))) || L.length);
  const sal = top.findIndex(l => /^(Herrn?|Frau|Firma|Eheleute)\b/i.test(l.left));
  if (sal >= 0) customer(out, top.slice(sal + 1, sal + 9).map(l => l.left).filter(Boolean));
  const by = L.find(l => /Es bediente Sie/i.test(l.s));
  out.verkaeufer = by ? clean(by.s.split(/Es bediente Sie/i)[1]) : null;
  const nr = L.map(l => (l.s.match(/#\s?(\d{1,10})\b/) || [])[1]).find(Boolean); out.vorgang = nr ? "#" + nr : null;
  const zw = L.find(l => /Zahlungsweise/i.test(l.s)); out.zahlung.weise = zw ? clean(zw.s.split(/Zahlungsweise:?/i)[1]) : null;
  const gb = L.find(l => /Gesamtbetrag/i.test(l.s)); out.zahlung.gesamt = gb ? clean(gb.s.split(/Gesamtbetrag:?/i)[1]) : null;
  money(out, L.map(l => l.s));
  return out;
}
async function ocrPage(page){
  const vp = page.getViewport({ scale:2.5 }), c = document.createElement("canvas");
  c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  await page.render({ canvasContext:c.getContext("2d"), viewport:vp }).promise;
  const w = await getWorker();
  try {
    const { data } = await w.recognize(c);
    return data.lines.map(l => { const words = l.words || [], mid = c.width * 0.5;
      return { s:l.text.replace(/\s+/g, " ").trim(), left:words.filter(x => x.bbox.x0 < mid).map(x => x.text).join(" ").trim(), right:words.filter(x => x.bbox.x0 >= mid).map(x => x.text).join(" ").trim() };
    }).filter(l => l.s);
  } finally { c.width = c.height = 0; releaseWorker(); }
}

/* src: { url } oder { data:Uint8Array }. ocr:false verhindert die (langsame) Texterkennung. */
async function read(src, opt = {}){
  const pdf = await pdfjsLib.getDocument(src.data ? { data:src.data.slice() } : { url:src.url, disableAutoFetch:true, disableStream:true }).promise;
  try {
    const page = await pdf.getPage(1), [x0, y0, x1, y1] = page.view, W = x1 - x0, H = y1 - y0;
    const it = (await page.getTextContent()).items.filter(i => i.str && i.str.trim()).map(i => ({ s:i.str.trim(), x:i.transform[4]-x0, y:i.transform[5]-y0 }));
    if (it.length >= 30) return finish(fromText(it, W, H));
    if (opt.ocr === false) throw new Error("Kaufvertrag enthält keinen Text");
    return finish(fromLines(await ocrPage(page)));
  } finally { pdf.destroy(); }
}
/* Ganze Seite per Texterkennung, als Zeilen (für Bild-PDFs, z. B. Zusatzarbeiten auf Seite 2) */
const ocrLines = page => ocrPage(page);
window.KVREAD = { read, ocrLines, VERSION, _fromLines:fromLines, _fromText:fromText };
})();
