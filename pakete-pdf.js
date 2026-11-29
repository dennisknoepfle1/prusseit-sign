/* Paketvereinbarung: eine A4-Seite, die als Anlage an den Kaufvertrag kommt.
   Der Kunde unterschreibt sie mit dem Vertrag am iPad (Felder werden mitgeliefert).
   PKPDF.build(PDFLib, logoPng, offer, meta) → { bytes, pages:1, fields:[…] } */
(function (root) {
  "use strict";
  const PACK_T = { basis: "Basis", plus: "Plus", premium: "Premium" };
  const CLS_T = { klein: "Kleinwagen", mittel: "Mittelklasse", ober: "Oberklasse" };
  // Standardschrift kann nur Windows-1252: alles andere ersetzen
  const W1252 = s => String(s ?? "").replace(/[→]/g, "->").replace(/[^\u0000-ÿ€–—‘’‚“”„•…]/g, "?");
  const eur = n => new Intl.NumberFormat("de-DE", { minimumFractionDigits: Number.isInteger(+n) ? 0 : 2, maximumFractionDigits: 2 }).format(+n) + " €";
  const fmtDate = d => new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }).format(d);

  async function build(PDFLib, logoPng, offer, meta) {
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const doc = await PDFDocument.create();
    doc.setTitle("Paketvereinbarung " + (meta.vorgang || ""));
    const W = 595.28, H = 841.89, L = 50, R = W - 50;
    const pg = doc.addPage([W, H]);
    const F = await doc.embedFont(StandardFonts.Helvetica), B = await doc.embedFont(StandardFonts.HelveticaBold);
    const ink = rgb(0.086, 0.075, 0.1), mut = rgb(0.42, 0.38, 0.4), red = rgb(0.89, 0, 0.106), line = rgb(0.88, 0.86, 0.87), soft = rgb(0.975, 0.97, 0.97), ok = rgb(0.12, 0.48, 0.3);
    const t = (s, x, y, o = {}) => {
      const f = o.b ? B : F, size = o.size || 10, str = W1252(s);
      const w = f.widthOfTextAtSize(str, size);
      pg.drawText(str, { x: o.right ? x - w : o.center ? x - w / 2 : x, y, size, font: f, color: o.c || ink });
      return w;
    };
    const wrap = (s, f, size, max) => {
      const out = []; let cur = "";
      for (const w of W1252(s).split(/\s+/)) { const n = cur ? cur + " " + w : w; if (f.widthOfTextAtSize(n, size) > max && cur) { out.push(cur); cur = w; } else cur = n; }
      if (cur) out.push(cur); return out;
    };

    // Einzelleistungen je Baustein (seit dem Leistungsverzeichnis); ältere Pakete haben keine
    const groups = (offer.items || []).filter(i => !i.part && i.pts?.length).map(i => ({ t:i.t, pts:i.pts }));
    const nPts = groups.reduce((a, g) => a + g.pts.length, 0);
    let logoImg = null;
    // Kopf
    if (logoPng) { const img = logoImg = await doc.embedPng(logoPng); const h = 34, w = img.width / img.height * h; pg.drawImage(img, { x: L, y: H - 44 - h, width: w, height: h }); }
    t("ANLAGE ZUM KAUFVERTRAG", R, H - 58, { right: true, size: 8, b: true, c: mut });
    t(meta.vorgang || "", R, H - 72, { right: true, size: 11, b: true });
    pg.drawRectangle({ x: L, y: H - 96, width: R - L, height: 2, color: red });

    let y = H - 140;
    t("Paketvereinbarung", L, y, { b: true, size: 26 }); y -= 22;
    t("Zusatzleistungen der Autowelt Prusseit GmbH zum Fahrzeugkauf", L, y, { size: 11, c: mut }); y -= 30;

    // Angaben
    const info = [["Käufer", offer.customer_name], ["Fahrzeug", offer.vehicle || meta.fahrzeug || "–"], ["Fahrzeugklasse", CLS_T[offer.cls] || offer.cls],
      ["Verkäufer", meta.verkaeufer || "–"], ["Datum", fmtDate(new Date())], ["Vorgang", meta.vorgang || "–"]];
    const colW = (R - L) / 3;
    info.forEach(([k, v], i) => {
      const x = L + (i % 3) * colW, yy = y - Math.floor(i / 3) * 34;
      t(k.toUpperCase(), x, yy, { size: 7.5, b: true, c: mut });
      t(wrap(v, F, 10.5, colW - 12)[0] || "", x, yy - 14, { size: 10.5 });
    });
    y -= 34 * 2 + 14;

    // Paketband
    const pk = PACK_T[offer.pack] || offer.pack;
    pg.drawRectangle({ x: L, y: y - 44, width: R - L, height: 50, color: rgb(0.086, 0.075, 0.1) });
    pg.drawRectangle({ x: L, y: y - 44, width: 5, height: 50, color: red });
    t(offer.pack === "basis" ? "BASIS · OHNE PAKET" : "PAKET", L + 20, y - 8, { size: 8, b: true, c: rgb(0.75, 0.72, 0.73) });
    t(pk.toUpperCase(), L + 20, y - 32, { size: 22, b: true, c: rgb(1, 1, 1) });
    if (offer.pack !== "basis") { t("Paketpreis", R - 16, y - 8, { right: true, size: 8, b: true, c: rgb(0.75, 0.72, 0.73) }); t(eur(offer.pack_price), R - 16, y - 32, { right: true, size: 20, b: true, c: rgb(1, 1, 1) }); }
    y -= 70;

    // Leistungen
    t("LEISTUNG", L, y, { size: 7.5, b: true, c: mut }); t("PREIS", R, y, { size: 7.5, b: true, c: mut, right: true }); y -= 8;
    const items = (offer.items || []).filter(i => !i.part && !i.grp);
    items.forEach((it, n) => {
      const dl = it.d ? wrap(it.d, F, 8.5, R - L - 150) : [];
      const hgt = 22 + dl.length * 11;
      if (n % 2 === 0) pg.drawRectangle({ x: L, y: y - hgt, width: R - L, height: hgt, color: soft });
      t(it.t, L + 10, y - 15, { b: true, size: 10.5 });
      dl.forEach((s, i) => t(s, L + 10, y - 27 - i * 11, { size: 8.5, c: mut }));
      if (it.inc) t("im Paket enthalten", R - 10, y - 15, { right: true, size: 9, b: true, c: ok });
      else t(eur(it.price), R - 10, y - 15, { right: true, size: 10.5, b: true });
      y -= hgt;
    });
    pg.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.8, color: line });
    y -= 26;

    // Summe
    t("Gesamtbetrag Zusatzleistungen", L, y, { b: true, size: 12 });
    t(eur(offer.total), R, y - 2, { right: true, b: true, size: 20, c: red });
    y -= 18;
    if (+offer.saving > 0) { t("Ersparnis gegenüber den Einzelpreisen: " + eur(offer.saving), L, y, { size: 9.5, c: ok, b: true }); y -= 14; }
    t("Alle Preise in Euro inklusive der gesetzlichen Mehrwertsteuer.", L, y, { size: 8.5, c: mut }); y -= 30;

    // Vereinbarung
    const text = "Der Käufer beauftragt die Autowelt Prusseit GmbH zusätzlich zum Kauf des oben genannten Fahrzeugs mit den aufgeführten Leistungen zum angegebenen Gesamtbetrag. "
      + "Diese Paketvereinbarung ist Anlage und Bestandteil des Kaufvertrags " + (meta.vorgang || "") + ". Der Gesamtbetrag ist im Kaufvertrag bei den Zusatzleistungen gesondert ausgewiesen "
      + "und im Gesamtpreis des Kaufvertrags enthalten, er wird nicht zusätzlich berechnet. Die Leistungen werden bis zur Übergabe des Fahrzeugs erbracht, "
      + "Leistungen mit späterem Termin (z. B. Räderwechsel zum Saisonwechsel) nach Absprache."
      + (groups.length ? " Die enthaltenen Einzelleistungen sind im Leistungsverzeichnis auf Seite 2 aufgeführt." : "");
    wrap(text, F, 9.5, R - L).forEach(s => { t(s, L, y, { size: 9.5 }); y -= 13.5; });

    // Unterschriften
    const sy = 96, sw = 230, sh = 62;
    const box = (x, label) => {
      pg.drawLine({ start: { x, y: sy }, end: { x: x + sw, y: sy }, thickness: 0.8, color: ink });
      t(label, x, sy - 13, { size: 8.5, c: mut });
    };
    box(L, "Unterschrift Käufer"); box(R - sw, "Unterschrift Verkäufer");
    t("Autowelt Prusseit GmbH · Rauher Grund 26 · 72160 Horb am Neckar", W / 2, 34, { center: true, size: 7.5, c: mut });

    // Seite 2: Leistungsverzeichnis
    if (groups.length) {
      const p2 = doc.addPage([W, H]);
      const t2 = (s, x, y, o = {}) => { const f = o.b ? B : F, size = o.size || 10, str = W1252(s); const w = f.widthOfTextAtSize(str, size);
        p2.drawText(str, { x: o.right ? x - w : x, y, size, font: f, color: o.c || ink }); return w; };
      if (logoImg) { const h = 26, w = logoImg.width / logoImg.height * h; p2.drawImage(logoImg, { x: L, y: H - 44 - h, width: w, height: h }); }
      t2("ANLAGE ZUM KAUFVERTRAG", R, H - 54, { right: true, size: 8, b: true, c: mut });
      t2(meta.vorgang || "", R, H - 67, { right: true, size: 11, b: true });
      p2.drawRectangle({ x: L, y: H - 86, width: R - L, height: 2, color: red });
      let yy = H - 124;
      t2("Leistungsverzeichnis", L, yy, { b: true, size: 22 });
      t2(nPts + " Leistungen", R, yy, { right: true, b: true, size: 16, c: red }); yy -= 18;
      t2("Paket " + pk + " · " + (offer.customer_name || "") + (offer.vehicle ? " · " + offer.vehicle : ""), L, yy, { size: 10, c: mut }); yy -= 26;
      const gap = 22, cw = (R - L - gap) / 2, top = yy, bottom = 70;
      let col = 0, cy = top;
      const need = g => 22 + g.pts.reduce((a, s) => a + 12.5 * wrap(s, F, 9, cw - 22).length, 0) + 8;
      for (const g of groups) {
        if (cy - need(g) < bottom && col === 0) { col = 1; cy = top; }
        const x = L + col * (cw + gap);
        p2.drawRectangle({ x, y: cy - 16, width: cw, height: 20, color: soft });
        t2(String(g.t).toUpperCase(), x + 8, cy - 9, { b: true, size: 8.5 });
        t2(String(g.pts.length), x + cw - 8, cy - 9, { right: true, b: true, size: 8.5, c: red });
        cy -= 30;
        for (const pt of g.pts) {
          const ls = wrap(pt, F, 9, cw - 22);
          p2.drawRectangle({ x: x + 8, y: cy - 1.5, width: 8, height: 8, borderColor: ok, borderWidth: 0.9 });
          p2.drawLine({ start: { x: x + 9.6, y: cy + 2.6 }, end: { x: x + 11.4, y: cy + 0.6 }, thickness: 1.2, color: ok });
          p2.drawLine({ start: { x: x + 11.4, y: cy + 0.6 }, end: { x: x + 14.6, y: cy + 5.2 }, thickness: 1.2, color: ok });
          ls.forEach((l, i) => t2(l, x + 22, cy - i * 11, { size: 9 }));
          cy -= 12.5 * ls.length - 1 + 1.5;
        }
        cy -= 12;
      }
      { const ft = "Seite 2 von 2 · Bestandteil der Paketvereinbarung zum Kaufvertrag " + (meta.vorgang || ""); t2(ft, W / 2 - F.widthOfTextAtSize(W1252(ft), 7.5) / 2, 34, { size: 7.5, c: mut }); }
    }

    const bytes = await doc.save();
    // Felder relativ zur Seite (oben links = 0/0), Rollen wie im Kaufvertrag: kd = Kunde, vk = Verkäufer
    const f = (id, role, x) => ({ id, kind: "sig", role, sig: null, page: 0, x: x / W, y: 1 - (sy + sh) / H, w: sw / W, h: (sh - 4) / H, caption: null });
    return { bytes, pages: groups.length ? 2 : 1, fields: [f("pk_kd", "kd", L), f("pk_vk", "vk", R - sw)] };
  }
  root.PKPDF = { build, PACK_T, CLS_T };
})(window);
