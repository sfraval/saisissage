// =============================================================================
// LA HUNE - Saisissage : bancs d'essai
// =============================================================================
// Chaque banc part d'une source exterieure au moteur : les deux exemples de la
// circulaire MSC.1/Circ.1623, le tableur du Bureau Veritas, le guide du Japan
// P&I Club (mars 2026), LashCon 9.0 du DNV et le guide europeen de 2014.
// Ces exemples sont imprimes avec des coefficients deja arrondis : jusqu'a 1 %
// d'ecart est admis. Le tableur du Bureau Veritas, lui, doit etre retrouve
// exactement ; l'ecart avec LashCon vient de l'edition 2003 du code.
// =============================================================================
(function (global) {
  "use strict";
  function lancer(M, BV) {
    var R = [], groupe = "";
    function g(t) { groupe = t; }
    function v(nom, attendu, obtenu, tol) {
      var ok = typeof obtenu === "number" && isFinite(obtenu) && Math.abs(obtenu - attendu) <= tol;
      R.push({ groupe: groupe, nom: nom, attendu: attendu, obtenu: obtenu, tol: tol, ok: ok });
    }
    function t(nom, ok) { R.push({ groupe: groupe, nom: nom, attendu: "oui", obtenu: ok ? "oui" : "non", ok: !!ok }); }
    function q(r, nature, sens, liste) {
      var x = (liste || r.verifs).filter(function (z) { return z.nature === nature && z.sens === sens; })[0];
      return x || { effort: NaN, capacite: NaN, etat: "absent" };
    }
    function s(fixee, vers, cap, al, be, c, o) {
      return Object.assign({ nature: "directe", trans: fixee, longi: vers, capacite: cap, alpha: al, beta: be, cT: c, cL: c, statut: "mesure" }, o || {});
    }
    function mer(nav, col, et) {
      return M.calculerEtape(col, Object.assign({ mode: "mer_css", navire: { L: nav[0], B: nav[1], V: nav[2], GM: nav[3] }, muSource: "banc", saisines: [] }, et));
    }
    function colis(m, l, w, h, hG, b) { b = b || {}; return { m: m, l: l, w: w, h: h, hG: hG, bAV: b.AV, bAR: b.AR, bBD: b.T, bTB: b.T }; }

    // ---------------------------------------------------------------- circulaire
    g("Circulaire MSC.1/Circ.1623, exemples 1 et 2");
    var r = mer([120, 20, 15, 1.4], colis(62, 6, 4, 4, 1.8, { T: 2 }), { niveau: "deck_low", position: 0.7, mu: 0.3, saisines: [
      s("TB", "AV", 90, 40, 0, 0, { n: 4 }), s("BD", "AV", 90, 40, 0, 0, { n: 2 }), s("BD", "AV", 90, 10, 0, 0, { n: 2 })] });
    v("Exemple 1, Fx", 184, r.efforts.Fx, 1); v("Exemple 1, Fy", 384, r.efforts.Fy, 1); v("Exemple 1, Fz", 342, r.efforts.Fz, 1);
    v("Exemple 1, retenue par les saisines de tribord", 412, q(r, "glissement", "BD", r.initiale).capacite, 1.5);
    v("Exemple 1, retenue par les saisines de bâbord", 422, q(r, "glissement", "TB", r.initiale).capacite, 1.5);
    v("Exemple 1, moment de basculement", 691, q(r, "basculement", "TB").effort, 2.5); v("Exemple 1, moment de stabilité", 1216, q(r, "basculement", "TB").capacite, 1);
    var S2 = [["TB", "AV", 108, 40, 30], ["TB", "AR", 90, 50, 20], ["TB", "AV", 90, 50, 20], ["TB", "AR", 108, 40, 40], ["BD", "AR", 108, 40, 30], ["BD", "AR", 90, 20, 30], ["BD", "AV", 90, 20, 10], ["BD", "AV", 108, 40, 30]].map(function (x) { return s(x[0], x[1], x[2], x[3], x[4], 1.8); });
    r = mer([160, 24, 18, 1.5], colis(68, 6, 1.8, 2.4, 1.2), { niveau: "tween_deck", position: 0.7, mu: 0.3, saisines: S2 });
    v("Exemple 2, Fx", 112, r.efforts.Fx, 1); v("Exemple 2, Fy", 312, r.efforts.Fy, 1); v("Exemple 2, Fz", 346, r.efforts.Fz, 3.5);
    v("Exemple 2, saisines de tribord", 443, q(r, "glissement", "BD").capacite, 1.5); v("Exemple 2, saisines de bâbord", 468, q(r, "glissement", "TB").capacite, 1.5);
    v("Exemple 2, saisines de l'avant", 258, q(r, "glissement", "AR").capacite, 1.5); v("Exemple 2, saisines de l'arrière", 287, q(r, "glissement", "AV").capacite, 1.5);
    v("Exemple 2, basculement, effort", 374, q(r, "basculement", "BD").effort, 1.5); v("Exemple 2, basculement, retenue", 1076, q(r, "basculement", "BD").capacite, 2);

    // ------------------------------------------------------------ Bureau Veritas
    g("Tableur du Bureau Veritas, 40 cas");
    var N = 0, bad = [];
    (BV || []).forEach(function (cas, i) {
      var c = cas[0], e = cas[1];
      var x = mer([c[0], c[1], c[2], c[3]], { m: c[6], l: 8, w: 4, h: 3, hG: c[8], bAV: 4, bAR: 4, bBD: c[9], bTB: c[9] }, {
        niveau: c[4], position: c[5], mu: c[7], ventLong: c[10], ventTrav: c[11], merLong: c[12], merTrav: c[13], Hs: c[15], HsSource: "banc",
        saisines: c[14].map(function (l) { return s(l[0] === "PS" ? "BD" : "TB", l[1] === "FWD" ? "AV" : "AR", l[2], l[3], l[4], l[5], { pretTenue: true, preuve: "banc" }); }) });
      // Le tableur ajoute vent et mer meme sous pont ; le moteur les refuse sous pont : on les ajoute ici pour comparer.
      var pont = /^deck/.test(c[4]), fR = c[15] === null ? 1 : 1 - Math.pow(c[15] - 13, 2) / 240;
      var dx = pont ? 0 : c[10] * fR + c[12], dy = pont ? 0 : c[11] * fR + c[13];
      var o = { Fx: x.efforts.Fx + dx, Fy: x.efforts.Fy + dy, Fz: x.efforts.Fz, M: (x.efforts.Fy + dy) * c[8] };
      [["PS", "TB"], ["SB", "BD"]].forEach(function (k) {
        o["alt_y_" + k[0]] = q(x, "glissement", k[1]).capacite; o["av_y_" + k[0]] = q(x, "glissement", k[1], x.initiale).capacite;
        o["alt_t_" + k[0]] = q(x, "basculement", k[1]).capacite; o["av_t_" + k[0]] = q(x, "basculement", k[1], x.initiale).capacite;
      });
      [["FWD", "AR"], ["AFT", "AV"]].forEach(function (k) {
        o["alt_x_" + k[0]] = q(x, "glissement", k[1]).capacite; o["av_x_" + k[0]] = q(x, "glissement", k[1], x.initiale).capacite;
      });
      Object.keys(e).forEach(function (k) { N++; if (!(Math.abs(o[k] - e[k]) <= 1e-3 * Math.max(1, Math.abs(e[k]) * 1e-3))) bad.push("cas " + (i + 1) + ", " + k + " : " + e[k] + " attendu, " + o[k]); });
    });
    v("Valeurs comparées", 640, N, 0); v("Valeurs en écart" + (bad.length ? " (" + bad.slice(0, 2).join(" ; ") + ")" : ""), 0, bad.length, 0);

    // ------------------------------------------------------------------ Japan P&I
    g("Guide du Japan P&I Club, mars 2026");
    r = mer([85, 15, 12.5, 1.5], colis(48, 6, 2, 5, 2.4), { niveau: "lower_hold", position: 0.4, mu: 0.3, saisines: [
      s("BD", "", 75, 73, 0, 2.1, { n: 2, pretTenue: true, preuve: "banc" }), s("BD", "", 75, 25, 0, 0.9, { n: 2 }),
      { nature: "butee", trans: "BD", n: 4, capacite: 43.2, cT: 0.9, statut: "mesure" }, { nature: "butee", trans: "BD", n: 4, capacite: 43.2, cT: 0, statut: "mesure" }] });
    v("Exemple 1, Fx", 73, r.efforts.Fx, 1); v("Exemple 1, Fy", 257, r.efforts.Fy, 2.6); v("Exemple 1, Fz", 208, r.efforts.Fz, 2.1);
    v("Exemple 1, glissement vers tribord", 302, q(r, "glissement", "TB", r.initiale).capacite, 1); v("Exemple 1, glissement vers bâbord", 373, q(r, "glissement", "BD", r.initiale).capacite, 2);
    v("Exemple 1, glissement en long", 91, q(r, "glissement", "AV").capacite, 1);
    v("Exemple 1, basculement vers tribord", 771, q(r, "basculement", "TB", r.initiale).capacite, 1); v("Exemple 1, basculement vers bâbord", 575, q(r, "basculement", "BD", r.initiale).capacite, 2);
    t("Exemple 1, basculement vers bâbord insuffisant, comme le guide", q(r, "basculement", "BD", r.initiale).etat === "insuffisant");
    var nv2 = [110, 18.4, 13.5, 2.0];
    r = mer(nv2, colis(30, 6, 6, 2.6, 1.3), { niveau: "lower_hold", position: 0.7, mu: 0.3, saisines: [{ nature: "butee", trans: "BD", n: 5, capacite: 43.2, cT: 0, statut: "mesure" }] });
    v("Exemple 2, Fx", 41, r.efforts.Fx, 1); v("Exemple 2, Fy", 155, r.efforts.Fy, 1.6); v("Exemple 2, Fz", 167, r.efforts.Fz, 1.7);
    v("Exemple 2, glissement en travers", 233, q(r, "glissement", "BD", r.initiale).capacite, 1.5); v("Exemple 2, glissement en long", 48, q(r, "glissement", "AV").capacite, 1);
    r = mer(nv2, colis(60, 2, 2, 6.5, 3.25), { niveau: "lower_hold", position: 0.7, mu: 0.3, JL: 0.0001 });
    v("Exemple 2, basculement en long, effort", 263, q(r, "basculement", "AV").effort, 3); v("Exemple 2, basculement en long, retenue", 321, q(r, "basculement", "AV").capacite, 3);
    r = mer([188, 32.2, 22.5, 2.4], colis(23.5, 6.2, 2.0, 3.7, 2.5, { T: 0.78 }), { niveau: "tween_deck", position: 0.6, mu: 0.4, saisines: [s("BD", "", 50, 4, 0, 0, { n: 2 }), s("BD", "", 50, 90, 0, 2.0, { n: 2 })] });
    v("Exemple 3, Fx", 40, r.efforts.Fx, 1); v("Exemple 3, Fy", 110, r.efforts.Fy, 1); v("Exemple 3, Fz", 100, r.efforts.Fz, 1);
    v("Exemple 3, glissement en travers", 159, q(r, "glissement", "TB", r.initiale).capacite, 1.6); v("Exemple 3, glissement en long", 58, q(r, "glissement", "AV").capacite, 1);
    v("Exemple 3, basculement", 312, q(r, "basculement", "TB", r.initiale).capacite, 1.5);

    // ---------------------------------------------------------------- LashCon DNV
    g("LashCon 9.0 du DNV, cas des yachts (édition 2003 du code)");
    r = mer([180.2, 30.46, 18, 4.5], { m: 53, l: 22, w: 5.45, h: 4, hG: 3.5, bAV: 11, bAR: 11, bBD: 12, bTB: 12 }, { niveau: "tween_deck", position: 0.8, mu: 0.3, saisines: [s("BD", "AV", 300, 30, 25, 0), s("BD", "AR", 300, 30, 25, 0), s("TB", "AV", 300, 30, 25, 0), s("TB", "AR", 300, 30, 25, 0)] });
    v("Effort en long", 80.1, r.efforts.Fx, 0.5); v("Effort en travers", 301.4, r.efforts.Fy, 0.5); v("Retenue en travers", 571, q(r, "glissement", "TB").capacite, 1);
    v("Retenue en long, facteur fz de 2020 (294 kN dans LashCon, sans ce facteur)", 312, q(r, "glissement", "AV").capacite, 1);
    v("Retenue en long ramenée à la règle de 2003", 294, q(r, "glissement", "AV").capacite - 0.3 * 0.2 * r.efforts.Fz, 1);
    t("Bras de stabilité de 12 m pour 5,45 m de large : signalé", r.alertes.some(function (a) { return /Appui en travers/.test(a); }));

    // -------------------------------------------------------------- guide europeen
    g("Guide européen 2014 (EN 12195-1:2010), exemples 1 et 2");
    function masse(al, aa, ba, hG, h, sens, nature, sansAnti) {
      var bas = 0.01, haut = 200;
      for (var i = 0; i < 60; i++) {
        var m = (bas + haut) / 2;
        var S = [{ nature: "couvrante", n: 2, capacite: 20, pretension: 5, alpha: al, statut: "mesure" }];
        if (!sansAnti) S.push(s("BD", "AR", 20, aa, 90 - ba, null), s("TB", "AR", 20, aa, 90 - ba, null));
        var x = M.calculerEtape(colis(m, 7.8, 1, h, hG), { mode: "route", mu: 0.45, muSource: "banc", saisines: S });
        if (q(x, nature, sens).etat === "suffisant") bas = m; else haut = m;
      }
      return bas;
    }
    [[55, 39, 35, 0.5, 1.0, 13.7, 1.7, 9.2, "Exemple 1"], [74, 43, 16, 1.2, 2.4, 16.0, 2.0, 10.2, "Exemple 2"]].forEach(function (x) {
      v(x[8] + ", masse tenue en travers par les couvrantes (t)", x[5], masse(x[0], 0, 0, x[3], x[4], "TB", "glissement", true), 0.06);
      v(x[8] + ", masse tenue vers l'avant par les couvrantes (t)", x[6], masse(x[0], 0, 0, x[3], x[4], "AV", "glissement", true), 0.06);
      v(x[8] + ", masse tenue vers l'avant, tout compris (t)", x[7], masse(x[0], x[1], x[2], x[3], x[4], "AV", "glissement"), 0.11);
      v(x[8] + ", masse tenue vers l'arrière (t)", x[5], masse(x[0], 0, 0, x[3], x[4], "AR", "glissement", true), 0.06);
    });
    v("Exemple 2, masse tenue contre le basculement (t)", 8.1, masse(74, 0, 0, 1.2, 2.4, "TB", "basculement", true), 0.06);
    r = M.calculerEtape(colis(9, 7.8, 1, 1, 0.5), { mode: "route", mu: 0.45, muSource: "banc", saisines: [] });
    t("Exemple 1, stable dans tous les sens sans saisine", ["AV", "AR", "BD", "TB"].every(function (D) { return q(r, "basculement", D).etat === "suffisant"; }));

    // ------------------------------------------------------------------------ rail
    g("Guide de l'UIC, 01/04/2026");
    var quatre = [["BD", "AV"], ["BD", "AR"], ["TB", "AV"], ["TB", "AR"]].map(function (x) { return s(x[0], x[1], 100, 45, 45, null); });
    function fer(o, m) { return M.calculerEtape(colis(m || 10, 6, 2, 2, 1), Object.assign({ mode: "rail", mu: 0.3, muSource: "banc", saisines: quatre }, o)); }
    r = fer({ triage: "isole", fixation: "tenu" }); v("Wagon isolé, colis tenu : 4 g", 4 * 98.1, q(r, "glissement", "AV").effort, 0.01); v("Rupture demandée, 3 200 daN par tonne", 320, q(r, "règle des attaches directes", "AV", r.compare).effort, 0.01);
    r = fer({ triage: "isole", fixation: "glisse", saisines: [] }); v("Wagon isolé, colis libre de glisser : 1 g", 98.1, q(r, "glissement", "AV").effort, 0.01);
    r = fer({ triage: "bloc" }); v("Transport combiné : 1 g", 98.1, q(r, "glissement", "AV").effort, 0.01); v("En travers : 0,5 g", 49.05, q(r, "glissement", "TB").effort, 0.01);
    v("Rupture demandée, 1 000 daN par tonne", 100, q(r, "règle des attaches directes", "AV", r.compare).effort, 0.01);
    v("Retenue calculée à la main, poids réduit de 0,3 g", 0.225 * 0.7 * 98.1 + 2 * 100 * (0.225 * Math.SQRT1_2 + 0.5), q(r, "glissement", "AV").capacite, 0.01);
    v("Seuil de basculement en long, 6/10", 0.6, q(r, "basculement", "AV").effort, 0); v("Seuil de basculement en travers, 5/10", 0.5, q(r, "basculement", "TB").effort, 0);

    // ------------------------------------------------------------------- garde-fous
    g("Garde-fous");
    var C = colis(20, 6, 2.4, 2.5, 1.2), base = { niveau: "tween_deck", position: 0.5, mu: 0.3, saisines: quatre };
    function sans(x) { return x.etat === "sans_resultat" && x.verifs.length === 0; }
    t("Navire de 45 m : aucun résultat", sans(mer([45, 9, 10, 0.6], C, base))); t("Navire de 320 m : aucun résultat", sans(mer([320, 48, 15, 3], C, base)));
    t("B/GM sous 3 : aucun résultat", sans(mer([120, 20, 15, 7], C, base))); t("Houle de 13 m : aucun résultat", sans(mer([120, 20, 15, 1.4], C, Object.assign({}, base, { Hs: 13 }))));
    t("Fleuve sans source : aucun résultat", sans(M.calculerEtape(C, { mode: "fleuve", cAV: 0.1, cAR: 0.1, cT: 0.1, cZ: 1, saisines: quatre })));
    t("Avion sans valeur vers le haut : aucun résultat", sans(M.calculerEtape(C, { mode: "air", source: "manuel de la compagnie", cAV: 1.5, cAR: 1.5, cT: 1.5, cZ: 1, saisines: quatre })));
    t("Frottement illisible : aucun résultat", sans(M.calculerEtape(C, { mode: "route", mu: "abc", saisines: quatre })));
    t("Capacité illisible : aucun résultat", sans(M.calculerEtape(C, { mode: "route", mu: 0.3, saisines: [s("BD", "AV", "10O", 45, 45)] })));
    t("Virgule et espace acceptés", M.lire("1 234,5") === 1234.5 && M.lire("12,5t") === null && M.lire("") === null);
    var raide = [["BD", 40], ["BD", 70], ["TB", 40], ["TB", 70]].map(function (x) { return s(x[0], "", 100, x[1], 0, 1.8); });
    r = mer([120, 20, 15, 1.4], colis(40, 6, 2.4, 2.4, 1.2), { niveau: "tween_deck", position: 0.7, mu: 0.3, saisines: raide });
    v("Saisine à 70 degrés écartée contre le glissement", 189, q(r, "glissement", "TB").capacite, 1); t("et gardée contre le basculement", q(r, "basculement", "TB").capacite > 1.2 * 40 * 9.81 + 0.9 * 2 * 74 * 1.8 - 1);
    r = mer([120, 20, 15, 1.4], colis(40, 6, 2.4, 2.4, 1.2), { niveau: "tween_deck", position: 0.7, mu: 0.3, saisines: raide.map(function (x) { return Object.assign({ pretTenue: true }, x); }) });
    v("Prétension cochée sans preuve : toujours écartée", 189, q(r, "glissement", "TB").capacite, 1);
    r = mer([120, 20, 15, 1.4], C, Object.assign({}, base, { saisines: [{ nature: "couvrante", n: 9, capacite: 100, pretension: 40, alpha: 80, statut: "mesure" }] }));
    v("Saisine par-dessus jamais comptée en mer", 0.3 * 20 * 9.81, q(r, "glissement", "TB").capacite, 0.01);
    r = mer([180.2, 30.4, 20, 4.5], colis(56, 22.8, 5.45, 8.04, 3.5), { niveau: "lower_hold", position: 0.5, mu: 0.3 });
    v("Grand colis, moment ajouté en travers", 77, r.efforts.inertieT.M, 1); v("Grand colis, moment ajouté en long", 378, r.efforts.inertieL.M, 1);
    r = mer([120, 20, 15, 1.4], colis(20, 6, 2.4, 2.5, 1.2), Object.assign({}, base, { niveau: "deck_low" })); v("Vent en travers : 1 kN par m²", 15, r.efforts.ventTrav, 0.001); v("Paquets de mer sur 2 m de haut", 12, r.efforts.merTrav, 0.001);
    r = M.calculerEtape(colis(20, 6, 1, 3, 1.5), { mode: "route", mu: 0.3, muSource: "banc", saisines: quatre }); t("Route, basculement tenu par des saisines directes : non déterminé", r.etat !== "suffisant" && q(r, "basculement", "TB").etat === "non_determine");
    r = M.calculerEtape(colis(146.52, 4, 3, 2, 0.5), { mode: "fleuve", source: "banc", cAV: 0.3, cAR: 0.3, cT: 0.3, cZ: 1, frottementCompte: true, mu: 0.3, muSource: "banc", saisines: [] });
    t("Capacité égale à l'effort : suffisant", ["AV", "AR", "BD", "TB"].every(function (D) { return q(r, "glissement", D).etat === "suffisant"; }));
    // sangle par-dessus un colis decentre : elle tire vers le bas sur les deux aretes, a 0 et 1 m du bord de basculement
    var dec = M.calculerEtape(colis(5, 4, 1, 2.4, 1.2, { T: undefined }), { mode: "mer_ctu", zone: "C", mu: 0.4, muSource: "banc", saisines: [{ nature: "couvrante", n: 2, capacite: 20, pretension: 5, alpha: 74, statut: "mesure" }] });
    var dc2 = M.calculerEtape({ m: 5, l: 4, w: 1, h: 2.4, hG: 1.2, bBD: 0.6, bTB: 0.4 }, { mode: "mer_ctu", zone: "C", mu: 0.4, muSource: "banc", saisines: [{ nature: "couvrante", n: 2, capacite: 20, pretension: 5, alpha: 74, statut: "mesure" }] });
    var sangles = 2 * 5 * Math.sin(74 * Math.PI / 180) * 1 / 1.1;
    v("Sangle par-dessus, colis centré : moment repris", 5 * 9.81 * 0.5 + sangles, q(dec, "basculement", "BD").capacite, 0.001);
    v("Sangle par-dessus, centre de gravité décentré : même moment des sangles", 5 * 9.81 * 0.6 + sangles, q(dc2, "basculement", "BD").capacite, 0.001);
    v("Sangle par-dessus, centre de gravité décentré, l'autre bord", 5 * 9.81 * 0.4 + sangles, q(dc2, "basculement", "TB").capacite, 0.001);
    var haut = { niveau: "deck_high", position: 0.9, mu: 0.3 }, C2 = colis(20, 6, 1.5, 3, 1.8);
    r = mer([120, 20, 15, 1.4], C2, Object.assign({}, haut, { saisines: [s("TB", "AV", 100, 30, 60, null)] }));
    t("Saisine écartée du basculement en travers : son bras manquant ne change rien, insuffisant", q(r, "basculement", "BD").etat === "insuffisant");
    r = mer([120, 20, 15, 1.4], C2, Object.assign({}, haut, { saisines: [s("TB", "AV", 100, 50, 30, null)] }));
    t("Saisine retenue sans bras de levier : non déterminé", q(r, "basculement", "BD").etat === "non_determine");
    r = mer([120, 20, 15, 1.4], colis(20, 1.5, 6, 3, 1.8), Object.assign({}, haut, { saisines: [s("TB", "AR", 100, 30, 30, null)] }));
    t("Saisine écartée du basculement en long, sans bras : insuffisant", q(r, "basculement", "AV").etat === "insuffisant");
    var tr = M.calculerTrajet({ colis: C, etapes: [{ mode: "mer_ctu", zone: "C", mu: 0.3, saisines: quatre }] }); t("Colis embarqué sur son engin sans la seconde attache : signalé", tr.alertes.length === 1);
    r = M.calculerEtape(colis(20, 6, 2.4, 2.5, 1.2, { AV: 1, AR: 5, T: 1.2 }), { mode: "route", mu: 0.3, muSource: "banc", tourne: true, saisines: quatre });
    v("Colis tourné : son avant regarde la droite", 1, r.objet.b.TB, 0); v("Colis tourné : son arrière regarde la gauche", 5, r.objet.b.BD, 0);

    var ko = R.filter(function (x) { return !x.ok; }).length;
    return { lignes: R, ok: R.length - ko, ko: ko };
  }
  global.BancSaisissage = { lancer: lancer };
  if (typeof module !== "undefined" && module.exports) module.exports = global.BancSaisissage;
})(typeof window !== "undefined" ? window : globalThis);
