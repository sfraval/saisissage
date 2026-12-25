// =============================================================================
// LA HUNE - Saisissage : moteur de calcul
// =============================================================================
// Aucun affichage ici, aucune dependance. Chaque etape du trajet est jugee avec
// son propre texte :
//   mer_css   code CSS, annexe 13, MSC.1/Circ.1623 du 07/12/2020, appendice 3 compris
//   mer_ctu   code CTU 2014, chapitre 5 (colis saisi sur un engin embarque)
//   route     code CTU, chapitre 5 et annexe 7 ; formules de EN 12195-1:2010
//             reprises par le guide europeen de 2014 (equations 3, 10, 16 et 35)
//   rail      guide de chargement de l'UIC, volume 1, 01/04/2026, § 1.3, 5.4.4 et 5.7
//   fleuve, air   valeurs saisies avec leur source ; sans source, aucun resultat
//
// Reperes : AV, AR, BD (babord ou gauche), TB (tribord ou droite), toujours ceux
// de l'engin ou du navire. Une saisine FIXEE a babord tire vers babord : elle
// retient un mouvement vers tribord. Une butee PLACEE a tribord retient un
// mouvement vers tribord. Unites : t, m, kN, degres.
// =============================================================================

(function (global) {
  "use strict";

  var VERSION = "1.0.1";
  var G = 9.81;

  // --- outils -----------------------------------------------------------------

  function lire(v) {
    if (typeof v === "number") return isFinite(v) ? v : null;
    var s = String(v === null || v === undefined ? "" : v).replace(/[\s\u00A0\u202F]/g, "").replace(",", ".");
    if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    return parseFloat(s);
  }
  function vide(v) { return v === null || v === undefined || String(v).trim() === ""; }
  function nb(v, d) {
    if (v === null || v === undefined || !isFinite(v)) return "-";
    var s = Math.abs(v).toFixed(d === undefined ? 1 : d);
    var neg = v < 0 && parseFloat(s) !== 0;
    var p = s.split(".");
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
    return (neg ? "-" : "") + p.join(",");
  }
  function rad(d) { return d * Math.PI / 180; }
  function sin(d) { return Math.sin(rad(d)); }
  function cos(d) { return Math.abs(d) === 90 ? 0 : Math.cos(rad(d)); }
  function interp(x, X, Y) {
    if (x <= X[0]) return Y[0];
    for (var i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]);
    return Y[Y.length - 1];
  }

  var OPPOSE = { AV: "AR", AR: "AV", BD: "TB", TB: "BD" };
  var VERS = { AV: "vers l'avant", AR: "vers l'arrière", BD: "vers bâbord", TB: "vers tribord" };
  var VERS_TERRE = { AV: "vers l'avant", AR: "vers l'arrière", BD: "vers la gauche", TB: "vers la droite" };

  // --- tables ------------------------------------------------------------------

  var NIVEAUX = {
    deck_high: "En pontée, haut", deck_low: "En pontée, bas",
    tween_deck: "En entrepont", lower_hold: "En fond de cale"
  };
  var POS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
  // MSC.1/Circ.1623, tableau 2
  var AY = {
    deck_high: [7.1, 6.9, 6.8, 6.7, 6.7, 6.8, 6.9, 7.1, 7.4],
    deck_low: [6.5, 6.3, 6.1, 6.1, 6.1, 6.1, 6.3, 6.5, 6.7],
    tween_deck: [5.9, 5.6, 5.5, 5.4, 5.4, 5.5, 5.6, 5.9, 6.2],
    lower_hold: [5.5, 5.3, 5.1, 5.0, 5.0, 5.1, 5.3, 5.5, 5.9]
  };
  var AX = { deck_high: 3.8, deck_low: 2.9, tween_deck: 2.0, lower_hold: 1.5 };
  var AZ = [7.6, 6.2, 5.0, 4.3, 4.3, 5.0, 6.2, 7.6, 9.2];
  // tableau 4
  var BGM = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  var KBGM = {
    deck_high: [2.64, 2.28, 1.98, 1.74, 1.56, 1.40, 1.27, 1.19, 1.11, 1.05, 1],
    deck_low: [2.18, 1.93, 1.72, 1.55, 1.42, 1.30, 1.21, 1.14, 1.09, 1.04, 1],
    tween_deck: [1.62, 1.51, 1.41, 1.33, 1.26, 1.19, 1.14, 1.09, 1.06, 1.03, 1],
    lower_hold: [1.24, 1.23, 1.20, 1.18, 1.15, 1.12, 1.09, 1.06, 1.04, 1.02, 1]
  };
  // § 7.2.6.1 et appendice 3, § 1
  var FZ_MU = [[0, 0.1, 0.2, 0.3, 0.4, 0.6], [0.20, 0.50, 0.70, 0.80, 0.85, 0.90]];
  var FZ_BA = [[0.1, 0.2, 0.3, 0.4, 0.6, 1, 2, 3], [0.50, 0.70, 0.80, 0.85, 0.90, 0.94, 0.98, 1]];

  // Charge maximale d'assujettissement en % de la rupture :
  // code CSS, annexe 13, tableau 1 ; code CTU, annexe 7, § 2.4.2.
  var MATERIELS = {
    "": { libelle: "Non précisé", mer: null, terre: null },
    chaine: { libelle: "Chaîne", mer: 0.5, terre: 0.5 },
    sangle: { libelle: "Sangle réutilisable", mer: 0.5, terre: 0.5 },
    sangle_unique: { libelle: "Sangle à usage unique", mer: 0.5, terre: 0.75 },
    cable: { libelle: "Câble réutilisable", mer: 0.3, terre: 0.3 },
    cable_unique: { libelle: "Câble à usage unique", mer: 0.8, terre: 0.8 },
    feuillard: { libelle: "Feuillard d'acier à usage unique", mer: 0.7, terre: 0.7 },
    cordage: { libelle: "Cordage en fibres", mer: 0.33, terre: 0.33 },
    ridoir: { libelle: "Manille, anneau, piton, ridoir (acier doux)", mer: 0.5, terre: 0.5 }
  };

  var FROTTEMENTS = {
    mer: [
      ["Bois sur bois, sec ou mouillé", 0.4], ["Acier sur bois, ou acier sur caoutchouc", 0.3],
      ["Acier sur acier, sec", 0.1], ["Acier sur acier, mouillé", 0.0],
      ["Pneu sale sur acier, sec ou mouillé", 0.3], ["Pneu gonflé propre sur acier, mouillé", 0.4],
      ["Pneu gonflé propre sur acier, sec", 0.45]
    ],
    terre: [
      ["Bois scié sur contreplaqué", 0.45], ["Bois scié sur aluminium rainuré", 0.4],
      ["Bois scié sur acier inoxydable", 0.3], ["Bois raboté sur contreplaqué", 0.3],
      ["Bois raboté sur aluminium rainuré", 0.25], ["Tôle brute sur tôle brute, sec", 0.4],
      ["Tôle peinte brute sur tôle peinte brute, sec", 0.3], ["Tôle lisse sur tôle lisse, sec", 0.2],
      ["Caisse à claire-voie en acier sur contreplaqué", 0.45], ["Béton brut sur bois scié", 0.7],
      ["Béton lisse sur bois scié", 0.55], ["Caoutchouc, surfaces propres", 0.6],
      ["Surfaces non balayées, ou couple non listé (maximum)", 0.3], ["Gel, glace ou neige", 0.2],
      ["Surfaces huileuses ou grasses", 0.1]
    ]
  };

  // code CTU, chapitre 5 : [cx avant, cx arriere, cz en long, cy, cz en travers]
  var CTU_MER = {
    A: { libelle: "Zone A, houle jusqu'à 8 m", cx: 0.3, czx: 0.5, cy: 0.5 },
    B: { libelle: "Zone B, houle de 8 à 12 m", cx: 0.3, czx: 0.3, cy: 0.7 },
    C: { libelle: "Zone C, houle au-delà de 12 m, ou sans limite", cx: 0.4, czx: 0.2, cy: 0.8 }
  };

  var MODES = {
    route: { libelle: "Route", famille: "terre",
      texte: "Code CTU 2014, chapitre 5 et annexe 7 ; formules de EN 12195-1:2010 reprises par le guide européen des bonnes pratiques d'arrimage (2014)" },
    rail: { libelle: "Rail", famille: "terre",
      texte: "Guide de chargement de l'UIC, volume 1, édition du 01/04/2026, § 1.3, 5.4.4 et 5.7 ; frottement du code CTU, annexe 7" },
    mer_css: { libelle: "Mer, à bord du navire", famille: "mer",
      texte: "Code CSS, annexe 13 (MSC.1/Circ.1623 du 07/12/2020)" },
    mer_ctu: { libelle: "Mer, colis sur son engin de transport", famille: "terre",
      texte: "Code CTU 2014, chapitre 5 et annexe 7" },
    fleuve: { libelle: "Fleuve", famille: "libre", texte: "Valeurs saisies, avec leur source" },
    air: { libelle: "Avion", famille: "libre", texte: "Valeurs saisies, avec leur source" }
  };

  // --- lecture de l'objet saisi ---------------------------------------------------

  // Le colis, ou l'engin charge quand c'est lui qui est saisi sur le navire.
  function objet(colis, etape, r) {
    var src = etape.objet === "engin" ? (etape.engin || {}) : (colis || {});
    var nom = etape.objet === "engin" ? "engin chargé" : "colis";
    var o = { nom: nom, designation: src.designation || "" };
    [["m", "masse"], ["l", "longueur"], ["w", "largeur"], ["h", "hauteur"], ["hG", "hauteur du centre de gravité"]].forEach(function (c) {
      var v = lire(src[c[0]]);
      if (v === null || v <= 0) r.bloquants.push((vide(src[c[0]]) ? "Il manque : " : "Illisible ou nul : ") + c[1] + " (" + nom + ")");
      o[c[0]] = v;
    });
    if (r.bloquants.length) return null;
    var b = {};
    [["AV", "l"], ["AR", "l"], ["BD", "w"], ["TB", "w"]].forEach(function (c) {
      var brut = src["b" + c[0]], v = lire(brut);
      if (vide(brut)) { b[c[0]] = o[c[1]] / 2; o.supposeG = true; }
      else if (v === null || v < 0) r.bloquants.push("Distance du centre de gravité au bord d'appui illisible (" + c[0] + ", " + nom + ")");
      else b[c[0]] = v;
    });
    if (r.bloquants.length) return null;
    if (b.AV + b.AR > o.l * 1.01) r.alertes.push("Appui en long : " + nb(b.AV + b.AR, 2) + " m entre les deux bords d'appui, pour un " + nom + " long de " + nb(o.l, 2) + " m. À vérifier : le bras de stabilité se mesure du centre de gravité au bord de l'appui.");
    if (b.BD + b.TB > o.w * 1.01) r.alertes.push("Appui en travers : " + nb(b.BD + b.TB, 2) + " m entre les deux bords d'appui, pour un " + nom + " large de " + nb(o.w, 2) + " m. À vérifier : le bras de stabilité se mesure du centre de gravité au bord de l'appui.");
    if (o.hG > o.h) r.alertes.push("Centre de gravité à " + nb(o.hG, 2) + " m, au-dessus du sommet du " + nom + " (" + nb(o.h, 2) + " m).");
    if (o.supposeG) r.alertes.push("Position du centre de gravité non donnée en plan : prise au milieu de l'appui.");
    if (etape.objet !== "engin" && etape.tourne) {
      // un quart de tour : l'avant du colis regarde tribord
      b = { TB: b.AV, BD: b.AR, AV: b.BD, AR: b.TB };
      var t = o.l; o.l = o.w; o.w = t;
      r.journal.push("Colis tourné d'un quart de tour : son avant regarde tribord (ou la droite).");
    }
    o.b = b; o.P = o.m * G;
    return o;
  }

  // --- lecture des saisines --------------------------------------------------------

  function lireSaisines(etape, r) {
    var fam = MODES[etape.mode].famille === "mer" ? "mer" : "terre";
    var L = [];
    (etape.saisines || []).forEach(function (s, i) {
      var rep = String(s.repere || "").trim() || "n° " + (i + 1);
      var o = { repere: rep, nature: s.nature || "directe", type: s.type || "", statut: s.statut || "estime", trans: s.trans || "", longi: s.longi || "", exclusions: [], preuve: String(s.preuve || "").trim() };
      var err = function (m) { r.bloquants.push("Saisine " + rep + " : " + m); };
      var n = vide(s.n) ? 1 : lire(s.n);
      if (n === null || n < 1 || n !== Math.floor(n)) return err("nombre illisible");
      o.n = n;
      // capacite : marquee, ou tiree de la rupture
      var mat = MATERIELS[o.type] || MATERIELS[""];
      if (s.origine === "rupture") {
        var br = lire(s.rupture);
        if (br === null || br <= 0) return err("charge de rupture à saisir, en kN");
        if (mat[fam] === null) return err("choisir le matériel, pour tirer la capacité de la charge de rupture");
        o.rupture = br; o.F = br * mat[fam];
        o.origine = nb(mat[fam] * 100, 0) + " % d'une rupture de " + nb(br, 0) + " kN";
      } else {
        o.F = lire(s.capacite);
        if (o.F === null || o.F <= 0) return err("capacité à saisir, en kN (MSL en mer, LC à terre)");
        o.origine = "capacité relevée";
      }
      if (o.nature === "butee") {
        if ((o.trans && o.longi) || (!o.trans && !o.longi)) return err("une butée se place d'un seul côté : en long ou en travers");
        o.alpha = 0; o.beta = o.trans ? 0 : 90;
        o.retient = o.trans ? [o.trans] : [o.longi];
      } else if (o.nature === "couvrante") {
        o.alpha = lire(s.alpha);
        if (o.alpha === null || o.alpha <= 0 || o.alpha > 90) return err("angle vertical à saisir, entre 0 et 90 degrés");
        o.beta = 0; o.retient = [];
      } else {
        o.alpha = lire(s.alpha); o.beta = lire(s.beta);
        if (o.alpha === null || o.alpha < -90 || o.alpha > 90) return err("angle vertical à saisir, entre -90 et 90 degrés");
        if (o.beta === null || o.beta < 0 || o.beta > 90) return err("angle horizontal à saisir, de 0 (en travers) à 90 (en long)");
        if (o.beta < 90 && !o.trans) return err("dire de quel bord elle est fixée");
        if (o.beta > 0 && !o.longi) return err("dire si elle est fixée vers l'avant ou vers l'arrière");
        o.retient = [o.trans, o.longi].filter(Boolean).map(function (x) { return OPPOSE[x]; });
      }
      o.pretension = lire(s.pretension);
      o.pretTenue = !!s.pretTenue;
      o.cT = lire(s.cT); o.cL = lire(s.cL);
      if (!vide(s.cT) && (o.cT === null || o.cT < 0)) return err("bras de levier en travers illisible");
      if (!vide(s.cL) && (o.cL === null || o.cL < 0)) return err("bras de levier en long illisible");
      L.push(o);
    });
    return L;
  }

  function enTravers(D) { return D === "BD" || D === "TB"; }

  // --- une verification -------------------------------------------------------------

  // Egalite exacte : l'arrondi interne de la machine ne doit pas decider du resultat.
  function atteint(capacite, effort) { return capacite >= effort * (1 - 1e-9); }
  function verif(r, o) {
    o.taux = o.effort > 0 ? o.capacite / o.effort : null;
    if (!o.etat) o.etat = (o.effort <= 0 || atteint(o.capacite, o.effort)) ? "suffisant" : "insuffisant";
    o.axe = o.sens === "HAUT" ? "haut" : enTravers(o.sens) ? "travers" : "long";
    (o.liste || r.verifs).push(o); delete o.liste;
    return o;
  }
  function vers(etape, D) { return (MODES[etape.mode].famille === "mer" ? VERS : VERS_TERRE)[D]; }

  // =====================================================================================
  // MER : code CSS, annexe 13
  // =====================================================================================

  function merCss(o, e, S, r) {
    var v = e.navire || {}, L = lire(v.L), B = lire(v.B), V = lire(v.V), GM = lire(v.GM), x = lire(e.position), niv = e.niveau;
    [[L, "longueur entre perpendiculaires"], [B, "largeur hors membres"], [V, "vitesse de service"], [GM, "GM"]].forEach(function (c) {
      if (c[0] === null || c[0] <= 0) r.bloquants.push("Navire : " + c[1] + " à saisir");
    });
    if (x === null) r.bloquants.push("Position en long à saisir (0 à l'arrière, 1 à l'avant)");
    else if (x < 0 || x > 1) r.bloquants.push("Position en long hors du navire : de 0 à 1");
    if (!NIVEAUX[niv]) r.bloquants.push("Niveau d'arrimage à choisir");
    var mu = frottement(e, r);
    if (r.bloquants.length) return;
    if (L < 50 || L > 300) r.bloquants.push("Navire de " + nb(L, 0) + " m : la formule du texte ne vaut que de 50 à 300 m (§ 7.1.8). Aucun résultat.");
    if (B / GM < 3) r.bloquants.push("B/GM de " + nb(B / GM, 2) + " : le tableau 4 s'arrête à 3. Aucun résultat ; le modèle complet de l'appendice 3, § 4, est à demander.");
    var Hs = null;
    if (!vide(e.Hs)) {
      Hs = lire(e.Hs);
      if (Hs === null || Hs <= 0) r.bloquants.push("Hauteur de houle illisible");
      else if (Hs > 12) r.bloquants.push("Houle de " + nb(Hs, 1) + " m : la réduction ne vaut que jusqu'à 12 m (§ 7.1.4). Laisser vide pour une navigation sans restriction.");
      else if (vide(e.HsSource)) r.alertes.push("Zone restreinte : dire d'où vient la houle retenue (statistique sur 20 ans, limite d'exploitation ou prévision sur 72 h au plus, § 7.1.4).");
    }
    if (r.bloquants.length) return;
    if (x < 0.1 || x > 0.9) r.alertes.push("Position " + nb(x, 2) + " L : le tableau 2 va de 0,1 à 0,9 ; la valeur du bord est prise.");
    if (mu > 0.45) r.alertes.push("Frottement de " + nb(mu, 2) + " en mer : au-dessus des tableaux 5 et 8, il doit être certifié (§ 7.2.3).");

    var k1 = (L === 100 && V === 15) ? 1 : 0.345 * V / Math.sqrt(L) + (58.62 * L - 1034.5) / (L * L);
    var k2 = interp(B / GM, BGM, KBGM[niv]);
    var fR = Hs === null ? 1 : 1 - Math.pow(Hs - 13, 2) / 240;
    var ax = AX[niv] * k1 * fR, ay = interp(x, POS, AY[niv]) * k1 * k2 * fR, az = interp(x, POS, AZ) * k1 * fR;
    var pont = niv === "deck_high" || niv === "deck_low";
    var aire = function (champ, def) {
      if (!pont) return 0;
      if (vide(e[champ])) return def;
      var q = lire(e[champ]);
      if (q === null || q < 0) { r.bloquants.push("Surface exposée illisible"); return 0; }
      return q;
    };
    var hm = Math.min(o.h, 2);
    var vL = aire("ventLong", o.w * o.h) * fR, vT = aire("ventTrav", o.l * o.h) * fR;
    var sL = aire("merLong", o.w * hm), sT = aire("merTrav", o.l * hm);
    if (r.bloquants.length) return;
    if (pont && e.sansPaquets) {
      if (Hs === null) r.alertes.push("Paquets de mer gardés : ils ne se négligent qu'en zone restreinte, avec une houle prévue (§ 7.1.9.8).");
      else { sL = 0; sT = 0; r.journal.push("Paquets de mer négligés (§ 7.1.9.8), houle retenue " + nb(Hs, 1) + " m."); }
    }
    var Fx = o.m * ax + vL + sL, Fy = o.m * ay + vT + sT, Fz = o.m * az;
    r.efforts = { ax: ax, ay: ay, az: az, Fx: Fx, Fy: Fy, Fz: Fz, k1: k1, k2: k2, fR: fR, ventLong: vL, ventTrav: vT, merLong: sL, merTrav: sT };
    r.journal.push("Coefficient de longueur et de vitesse " + nb(k1, 3) + " ; coefficient B/GM (" + nb(B / GM, 1) + ") " + nb(k2, 3) + " ; réduction de houle " + nb(fR, 3) + ".");
    r.journal.push("Accélérations : en long " + nb(ax, 2) + ", en travers " + nb(ay, 2) + ", verticale " + nb(az, 2) + " m/s².");
    r.journal.push("Efforts : Fx " + nb(Fx, 1) + " kN (vent " + nb(vL, 1) + ", mer " + nb(sL, 1) + ") ; Fy " + nb(Fy, 1) + " kN (vent " + nb(vT, 1) + ", mer " + nb(sT, 1) + ") ; Fz " + nb(Fz, 1) + " kN.");

    // saisines retenues ou ecartees
    var souple = {}, raideur = {};
    S.forEach(function (s) {
      s.CSi = s.F / 1.5; s.CSa = s.F / 1.35;
      s.compteGliss = true;
      if (s.nature === "couvrante") { s.compteGliss = false; s.exclusions.push("passe par-dessus le colis : jamais comptée en mer (§ 4.7)"); return; }
      s.f = s.nature === "butee" ? 1 : mu * sin(s.alpha) + cos(s.alpha);
      s.fy = s.nature === "butee" ? (s.trans ? 1 : 0) : mu * sin(s.alpha) + cos(s.alpha) * cos(s.beta);
      s.fx = s.nature === "butee" ? (s.longi ? 1 : 0) : mu * sin(s.alpha) + cos(s.alpha) * sin(s.beta);
      if (s.alpha > 60) {
        if (s.pretTenue && s.preuve) s.exclusions.push("à plus de 60 degrés, comptée contre le glissement : prétension tenue, preuve : " + s.preuve);
        else {
          s.compteGliss = false;
          s.exclusions.push("à plus de 60 degrés : écartée contre le glissement (§ 7.2.4.2)" + (s.pretTenue ? " ; la preuve de la prétension manque" : ""));
        }
      }
      s.retient.forEach(function (D) { (s.nature === "butee" ? raideur : souple)[D] = true; });
    });
    Object.keys(raideur).forEach(function (D) {
      if (souple[D]) r.alertes.push("Butées et saisines retiennent ensemble " + VERS[D] + " : les plus souples sont à écarter si elles n'empêchent pas le premier mouvement (§ 6.3). Le calcul les compte toutes.");
    });

    var fz = interp(mu, FZ_MU[0], FZ_MU[1]);
    ["TB", "BD"].forEach(function (D) {
      var A = S.filter(function (s) { return s.retient.indexOf(D) >= 0 && s.compteGliss; });
      var cap = mu * o.P, capI = mu * o.P;
      A.forEach(function (s) { cap += s.n * s.CSa * s.fy; if (s.beta <= 30) capI += s.n * s.CSi * s.f; });
      verif(r, { sens: D, nature: "glissement", effort: Fy, capacite: cap, unite: "kN", ref: "annexe 13, § 7.3" });
      verif(r, { sens: D, nature: "glissement", effort: Fy, capacite: capI, unite: "kN", ref: "annexe 13, § 7.2.4", liste: r.initiale });
    });
    ["AV", "AR"].forEach(function (D) {
      var A = S.filter(function (s) { return s.retient.indexOf(D) >= 0 && s.compteGliss; });
      var base = mu * Math.max(0, o.P - fz * Fz), cap = base, capI = base;
      A.forEach(function (s) { cap += s.n * s.CSa * s.fx; capI += s.n * s.CSi * s.f * (s.beta === 90 ? 1 : 0.5); });
      verif(r, { sens: D, nature: "glissement", effort: Fx, capacite: cap, unite: "kN", ref: "annexe 13, § 7.3" });
      verif(r, { sens: D, nature: "glissement", effort: Fx, capacite: capI, unite: "kN", ref: "annexe 13, § 7.2.6", liste: r.initiale });
    });
    r.journal.push("Frottement " + nb(mu, 2) + " ; en long, poids réduit de " + nb(fz, 2) + " x Fz.");

    // basculement, avec l'appendice 3 pour les grands colis
    var inertie = function (d, h, k, champJ) {
      if (d * d + h * h <= 50) return null;
      var J = lire(e[champJ]), txt = "fourni";
      if (!vide(e[champJ]) && (J === null || J <= 0)) { r.bloquants.push("Moment d'inertie illisible"); return null; }
      if (J === null) {
        J = e.massePeripherique ? o.m * Math.pow(d + h, 2) / 12 : o.m * (d * d + h * h) / 12;
        txt = e.massePeripherique ? "estimé, masse en périphérie" : "estimé, masse répartie";
      }
      return { J: J, k: k, M: k * J, txt: txt };
    };
    var iT = inertie(o.w, o.h, 36 * GM / (B * B), "JT"), iL = inertie(o.l, o.h, 25 / L, "JL");
    if (r.bloquants.length) return;
    var moment = function (F, inert, vent, mer) {
      // appendice 3, § 3 : pour un grand colis, vent et paquets de mer a leur hauteur
      if (!inert) return F * o.hG;
      return (F - vent - mer) * o.hG + vent * o.h / 2 + mer * hm / 2 + inert.M;
    };
    var MT = moment(Fy, iT, vT, sT), ML = moment(Fx, iL, vL, sL);
    r.efforts.MT = MT; r.efforts.ML = ML; r.efforts.inertieT = iT; r.efforts.inertieL = iL;
    [["en travers", iT], ["en long", iL]].forEach(function (c) {
      if (c[1]) r.journal.push("Grand colis " + c[0] + " (appendice 3, § 2) : inertie " + nb(c[1].J, 0) + " t.m² (" + c[1].txt + "), moment ajouté " + nb(c[1].M, 1) + " kN.m" + (pont ? " ; vent et paquets de mer comptés à leur hauteur." : "."));
    });
    ["TB", "BD"].forEach(function (D) {
      var cap = o.b[D] * o.P, capI = cap, manque = [];
      S.forEach(function (s) {
        if (s.nature === "couvrante" || s.retient.indexOf(D) < 0) return;
        if (s.cT !== null) capI += s.n * s.CSi * s.cT;
        if (s.alpha < 45 && s.beta > 45) { noter(s, "à moins de 45 degrés et trop en long : écartée contre le basculement en travers (§ 7.3)"); return; }
        if (s.cT === null) { if (s.beta < 90) manque.push(s.repere); return; }
        cap += 0.9 * s.n * s.CSa * s.cT;
      });
      var q = verif(r, { sens: D, nature: "basculement", effort: MT, capacite: cap, unite: "kN.m", ref: "annexe 13, § 7.3" });
      sansBras(q, manque, r, "en travers");
      verif(r, { sens: D, nature: "basculement", effort: MT, capacite: capI, unite: "kN.m", ref: "annexe 13, § 7.2.5", liste: r.initiale });
    });
    ["AV", "AR"].forEach(function (D) {
      var fzb = interp(o.b[D] / o.hG, FZ_BA[0], FZ_BA[1]);
      var cap = o.b[D] * Math.max(0, o.P - fzb * Fz), manque = [];
      S.forEach(function (s) {
        if (s.nature === "couvrante" || s.retient.indexOf(D) < 0) return;
        if (s.alpha < 45 && s.beta < 45) { noter(s, "à moins de 45 degrés et trop en travers : écartée contre le basculement en long, par symétrie avec le § 7.3"); return; }
        if (s.cL === null) { if (s.beta > 0) manque.push(s.repere); return; }
        cap += s.n * s.CSi * s.cL;
      });
      var q = verif(r, { sens: D, nature: "basculement", effort: ML, capacite: cap, unite: "kN.m", ref: "annexe 13, appendice 3, § 1" });
      sansBras(q, manque, r, "en long");
    });
    if (S.some(function (s) { return s.nature === "butee" && s.F > 0; })) r.journal.push("Butées : comptées à plein dans leur sens, angle nul.");
    r.journal.push("Verdict rendu avec la méthode qui tient compte des angles horizontaux (§ 7.3, coefficient 1,35) ; la première méthode (§ 7.2, coefficient 1,5) est donnée à côté.");
    var loin = S.filter(function (s) { return s.nature === "directe" && s.beta > 30 && s.beta < 90; }).map(function (s) { return s.repere; });
    if (loin.length) r.journal.push("La première méthode ne compte pas en travers les saisines à plus de 30 degrés de cet axe (§ 7.2.4.3) : " + loin.join(", ") + ". D'où son taux plus bas.");
  }
  function noter(s, t) { if (s.exclusions.indexOf(t) < 0) s.exclusions.push(t); }
  // Un bras manquant ne change rien si le colis tient sans la saisine.
  function sansBras(q, manque, r, axe) {
    if (!manque.length || q.etat === "suffisant") return;
    q.etat = "non_determine";
    q.motif = "bras de levier " + axe + " non saisi : " + manque.join(", ");
  }

  function frottement(e, r) {
    var mu = lire(e.mu);
    if (mu === null || mu < 0) { r.bloquants.push("Coefficient de frottement à saisir"); return null; }
    if (mu > 1) { r.bloquants.push("Coefficient de frottement de " + nb(mu, 2) + " : à vérifier, il ne dépasse pas 1"); return null; }
    if (vide(e.muSource)) r.alertes.push("Frottement de " + nb(mu, 2) + " : dire d'où il vient (surfaces en contact, certificat ou essai).");
    return mu;
  }

  // =====================================================================================
  // ROUTE, RAIL, MER SUR ENGIN, FLEUVE, AVION
  // =====================================================================================

  // c = { AV, AR, T, zL, zT } ; opt = { mu, liste, ref, fs }
  function glissements(o, e, S, r, c, opt) {
    ["AV", "AR", "BD", "TB"].forEach(function (D) {
      var t = enTravers(D), ch = t ? c.T : c[D], cz = t ? c.zT : c.zL, mu = opt.mu;
      if (ch === null) return;
      var fs = D === "AV" || (opt.fsLong && !t) ? 1.25 : 1.1;
      var T1 = 0, T2 = 0, directe = false;
      S.forEach(function (s) {
        if (s.nature === "couvrante") { if (opt.couvrantes) T1 += s.n * 2 * mu * sin(s.alpha) * s.pretension / fs; return; }
        if (s.retient.indexOf(D) < 0) return;
        if (s.nature === "butee") { T1 += s.n * s.F; return; }
        directe = true;
        T2 += s.n * s.F * (0.75 * mu * sin(s.alpha) + cos(s.alpha) * (t ? cos(s.beta) : sin(s.beta)));
      });
      // Masses tenues par chaque methode, ajoutees comme au § 6.1.4 du guide europeen :
      // frottement entier pour ce que tiennent couvrantes et butees, 75 % pour le reste.
      var m1 = !directe ? o.m : ch > mu * cz ? Math.min(o.m, T1 / (G * (ch - mu * cz))) : (T1 > 0 ? o.m : 0);
      var cap = mu * cz * m1 * G + 0.75 * mu * cz * (o.m - m1) * G + T1 + T2;
      var q = verif(r, { sens: D, nature: "glissement", effort: o.P * ch, capacite: cap, unite: "kN", ref: opt.ref, liste: opt.liste });
      if (!opt.liste && !directe && T1 === 0 && q.etat === "suffisant") q.motif = "tenu par le seul frottement ; le texte demande quand même un assujettissement (code CTU, § 5.4)";
    });
  }

  function retenuPar(S, D) { return S.some(function (s) { return s.nature !== "couvrante" && s.retient.indexOf(D) >= 0; }); }

  function basculements(o, e, S, r, c, opt) {
    ["AV", "AR", "BD", "TB"].forEach(function (D) {
      var t = enTravers(D), ch = t ? c.T : c[D], cz = t ? c.zT : c.zL;
      if (ch === null) return;
      var eff = o.P * ch * o.hG, cap = o.P * cz * o.b[D], ref = opt.ref + (opt.refStable || "");
      var q = { sens: D, nature: "basculement", effort: eff, capacite: cap, unite: "kN.m", ref: ref, liste: opt.liste };
      if (atteint(cap, eff)) {
        if (t && opt.lateral6 && o.P * 0.6 * o.hG > cap) q.motif = "stable à 0,5 g, pas à 0,6 g, valeur du guide européen s'il existe un risque de basculement";
        verif(r, q); return;
      }
      var C = S.filter(function (s) { return s.nature === "couvrante"; });
      if (t && C.length && opt.couvrantes) {
        // la sangle appuie sur les deux aretes du colis : son moment depend de l'appui, pas de la place du centre de gravite
        var bras = (o.b.BD + o.b.TB) / 2;
        // equation 16, ecrite pour un colis centre : le plus severe de 0,5 g avec la pretension et 0,6 g avec la moitie de la capacite
        var pire = null;
        [[ch, "pretension"], [opt.lateral6 ? 0.6 : ch, "demi"]].forEach(function (k) {
          var T = 0; C.forEach(function (s) { T += s.n * 2 * sin(s.alpha) * (k[1] === "demi" ? 0.5 * s.F : s.pretension); });
          var x = { eff: o.P * k[0] * o.hG, cap: cap + T * bras / 1.1 };
          if (!pire || x.cap / x.eff < pire.cap / pire.eff) pire = x;
        });
        q.effort = pire.eff; q.capacite = pire.cap;
        if (atteint(pire.cap, pire.eff)) { verif(r, q); return; }
      }
      if (retenuPar(S, D)) {
        q.etat = "non_determine";
        q.motif = "le colis bascule sans ses saisines : " + nb((q.effort - q.capacite), 0) + " kN.m à reprendre par les saisines directes. Aucun texte en notre possession ne donne la formule (norme EN 12195-1, payante)";
      }
      verif(r, q);
    });
  }

  function preparerCouvrantes(S, r, admises, motif) {
    S.forEach(function (s) {
      if (s.nature !== "couvrante") return;
      if (!admises) { s.exclusions.push(motif); s.pretension = 0; return; }
      if (s.pretension === null || s.pretension <= 0) { r.bloquants.push("Saisine " + s.repere + " : prétension à saisir, en kN (celle de la sangle, marquée STF)"); return; }
      if (s.pretension > 0.5 * s.F) r.alertes.push("Saisine " + s.repere + " : prétension de " + nb(s.pretension, 1) + " kN, plus de la moitié de sa capacité (code CTU, annexe 7, § 2.4.4).");
    });
  }
  function anglesTerre(S, r) {
    var L = S.filter(function (s) { return s.nature === "directe" && (s.alpha < 30 || s.alpha > 60); }).map(function (s) { return s.repere; });
    if (L.length) r.alertes.push("Angle vertical hors de 30 à 60 degrés, plage conseillée contre le glissement (code CTU, annexe 7, § 4.3.2.2) : " + L.join(", ") + ".");
  }

  function route(o, e, S, r) {
    var mu = frottement(e, r); preparerCouvrantes(S, r, true);
    if (r.bloquants.length) return;
    anglesTerre(S, r); alerteMu(mu, r);
    var c = { AV: 0.8, AR: 0.5, T: 0.5, zL: 1, zT: 1 };
    coefficients(r, c);
    glissements(o, e, S, r, c, { mu: mu, couvrantes: true, ref: "code CTU, § 5.3 ; EN 12195-1, éq. 10 et 35" });
    basculements(o, e, S, r, c, { couvrantes: true, lateral6: true, ref: "EN 12195-1, éq. 3 et 16" });
    r.journal.push("Coefficients de sécurité des saisines couvrantes : 1,25 vers l'avant, 1,1 ailleurs ; frottement pris à 75 % avec des saisines directes.");
  }

  function merCtu(o, e, S, r) {
    var z = CTU_MER[e.zone], mu = frottement(e, r);
    if (!z) r.bloquants.push("Zone de mer à choisir");
    preparerCouvrantes(S, r, true);
    if (r.bloquants.length) return;
    anglesTerre(S, r); alerteMu(mu, r);
    var c = { AV: z.cx, AR: z.cx, T: z.cy, zL: z.czx, zT: 1 };
    coefficients(r, c);
    r.journal.push(z.libelle + ".");
    glissements(o, e, S, r, c, { mu: mu, couvrantes: true, fsLong: true, ref: "code CTU, § 5.3 et annexe 7" });
    basculements(o, e, S, r, c, { couvrantes: true, ref: "code CTU, § 5.3 et annexe 7" });
  }

  function rail(o, e, S, r) {
    var mu = frottement(e, r);
    if (e.triage !== "isole" && e.triage !== "bloc") r.bloquants.push("Type d'acheminement ferroviaire à choisir");
    if (e.triage === "isole" && e.fixation !== "tenu" && e.fixation !== "glisse") r.bloquants.push("Dire si le colis est tenu en long, ou laissé libre de glisser");
    preparerCouvrantes(S, r, true);
    if (r.bloquants.length) return;
    anglesTerre(S, r); alerteMu(mu, r);
    var isole = e.triage === "isole", glisse = isole && e.fixation === "glisse";
    var cl = isole && !glisse ? 4 : 1;
    if (glisse && (retenuPar(S, "AV") || retenuPar(S, "AR"))) r.alertes.push("Colis dit libre de glisser, mais des saisines ou des butées le tiennent en long : c'est alors 4 g qui s'applique (§ 1.3).");
    if (glisse) r.alertes.push("Glissement admis : jeu à laisser à chaque bout, de 30 à 150 cm selon le colis et son support (§ 5.5.2). Interdit à l'intérieur d'un engin de transport combiné (§ 1.4).");
    var c = { AV: cl, AR: cl, T: 0.5, zL: 0.7, zT: 0.7 };
    coefficients(r, c);
    glissements(o, e, S, r, c, { mu: mu, couvrantes: true, fsLong: true, ref: "UIC, vol. 1, § 1.3" });
    // § 5.7 : a assujettir contre le basculement si b/k est sous le seuil
    var leger = !!e.wagonPlat && o.m / (o.l * o.h) < 1;
    ["AV", "AR", "BD", "TB"].forEach(function (D) {
      var t = enTravers(D), seuil = t ? (leger ? 0.7 : 0.5) : (isole ? 0.7 : 0.6);
      var q = { sens: D, nature: "basculement", effort: seuil, capacite: o.b[D] / o.hG, unite: "", ref: "UIC, vol. 1, § 5.7" };
      if (!atteint(q.capacite, seuil)) {
        if (S.length) {
          q.etat = "non_determine";
          q.motif = "sous le seuil de l'UIC, le colis doit être assujetti contre le basculement ; le guide ne donne pas de formule pour le vérifier";
        } else q.motif = "sous le seuil de l'UIC, et aucune saisine";
      }
      verif(r, q);
    });
    // § 5.4.4 : regle propre aux attaches directes, donnee a cote
    var parT = isole ? 32 : 10;
    if (!glisse && S.some(function (s) { return s.nature === "directe" && s.beta > 0; })) ["AV", "AR"].forEach(function (D) {
      var A = S.filter(function (s) { return s.nature === "directe" && s.beta > 0 && s.retient.indexOf(D) >= 0; }), R = 0, n = 0;
      A.forEach(function (s) { R += s.n * (s.rupture || 2 * s.F); n += s.n; });
      verif(r, { sens: D, nature: "règle des attaches directes", effort: parT * o.m, capacite: R, unite: "kN", ref: "UIC, vol. 1, § 5.4.4", liste: r.compare,
        etat: R >= parT * o.m && n >= 2 ? "suffisant" : "insuffisant" });
    });
    // le code CTU, donne a cote, ne vaut que pour le transport combine
    if (!isole) {
      var c2 = { AV: 0.5, AR: 0.5, T: 0.5, zL: 1, zT: 1 };
      glissements(o, e, S, r, c2, { mu: mu, couvrantes: true, fsLong: true, ref: "code CTU, § 5.3", liste: r.compare });
    }
    var calc = r.verifs.filter(function (v) { return v.nature === "glissement" && v.axe === "long"; }), regle = r.compare.filter(function (v) { return /règle/.test(v.nature); });
    if (regle.length && calc.some(function (v) { return v.etat === "insuffisant"; }) && regle.every(function (v) { return v.etat === "suffisant"; }))
      r.alertes.push("Le guide de l'UIC admet deux voies en long : le calcul (§ 1.3), insuffisant ici, et une règle sur la rupture des attaches directes (§ 5.4.4), remplie ici. Le résultat retient la plus sévère ; suivre l'autre est un choix de l'expert, à motiver.");
    r.journal.push((isole ? "Wagon isolé, triage normal, colis " + (glisse ? "libre de glisser" : "tenu en long") : "Train bloc, transport combiné ou wagon à amortisseurs à longue course") + " : " + nb(cl, 0) + " g en long, 0,5 g en travers, 0,3 g vers le haut.");
  }

  function libre(o, e, S, r) {
    var c = {}, champs = [["AV", "cAV", "vers l'avant"], ["AR", "cAR", "vers l'arrière"], ["T", "cT", "en travers"]];
    if (String(e.source || "").trim().length < 4) r.bloquants.push("Aucune valeur publiée pour ce mode : saisir les accélérations avec leur source (note de calcul, compagnie, armateur). Sans source, aucun résultat.");
    champs.forEach(function (k) {
      var v = lire(e[k[1]]);
      if (v === null || v <= 0) r.bloquants.push("Accélération " + k[2] + " à saisir, en g");
      c[k[0]] = v;
    });
    var z = vide(e.cZ) ? null : lire(e.cZ);
    if (z === null || z < 0 || z > 1) r.bloquants.push("Part du poids gardée vers le bas à saisir, de 0 à 1 (1 : poids entier)");
    c.zL = z; c.zT = z;
    var up = 0;
    if (!vide(e.cH)) { up = lire(e.cH); if (up === null || up < 0) r.bloquants.push("Accélération vers le haut illisible"); }
    else if (e.mode === "air") r.bloquants.push("Accélération vers le haut à saisir, en g (0 si la source n'en donne pas)");
    var mu = e.frottementCompte ? frottement(e, r) : 0;
    preparerCouvrantes(S, r, !!e.frottementCompte, "passe par-dessus le colis : ne sert que par le frottement, qui n'est pas compté");
    if (r.bloquants.length) return;
    if (!e.frottementCompte) r.journal.push("Frottement non compté.");
    coefficients(r, c);
    r.journal.push("Source des valeurs : " + String(e.source).trim() + ".");
    glissements(o, e, S, r, c, { mu: mu, couvrantes: !!e.frottementCompte, fsLong: true, ref: "source saisie" });
    basculements(o, e, S, r, c, { couvrantes: false, ref: "source saisie" });
    if (up > 0) {
      var T = 0; S.forEach(function (s) { if (s.nature === "directe") T += s.n * s.F * Math.max(0, sin(s.alpha)); if (s.nature === "couvrante") T += 2 * s.n * s.F * sin(s.alpha); });
      verif(r, { sens: "HAUT", nature: "soulèvement", effort: up * o.P, capacite: T, unite: "kN", ref: "source saisie" });
    }
  }

  function alerteMu(mu, r) { if (mu > 0.6) r.alertes.push("Frottement de " + nb(mu, 2) + " : au-dessus de 0,6, il doit être certifié ou essayé (code CTU, annexe 7, appendice 2)."); }
  function coefficients(r, c) {
    r.coefficients = c;
    r.journal.push("Accélérations retenues : " + nb(c.AV, 2) + " g vers l'avant, " + nb(c.AR, 2) + " g vers l'arrière, " + nb(c.T, 2) + " g en travers ; part du poids gardée : " + nb(c.zL, 2) + " en long, " + nb(c.zT, 2) + " en travers.");
  }

  // =====================================================================================
  // Une etape, puis le trajet
  // =====================================================================================

  function calculerEtape(colis, etape) {
    var M = MODES[etape.mode];
    var r = { mode: etape.mode, libelleMode: M ? M.libelle : "", texte: M ? M.texte : "", bloquants: [], alertes: [], journal: [], verifs: [], initiale: [], compare: [], saisines: [], etat: "sans_resultat", pire: null };
    if (!M) { r.bloquants.push("Mode de transport à choisir"); return r; }
    if (etape.mode === "mer_ctu" && etape.objet === "engin") r.bloquants.push("Le code CTU juge le colis sur son engin ; l'engin saisi au navire se juge avec l'annexe 13");
    var o = objet(colis, etape, r), S = lireSaisines(etape, r);
    if (o) ({ mer_css: merCss, mer_ctu: merCtu, route: route, rail: rail, fleuve: libre, air: libre })[etape.mode](o, etape, S, r);
    r.objet = o; r.saisines = S;
    if (r.bloquants.length) { r.verifs = []; r.initiale = []; r.compare = []; return r; }
    if (!S.length) r.alertes.push("Aucune saisine saisie.");
    var est = S.filter(function (s) { return s.statut !== "mesure"; }).map(function (s) { return s.repere; });
    if (est.length) r.alertes.push("Angles ou capacités non mesurés par l'expert : " + est.join(", ") + ".");
    r.verifs.forEach(function (v) {
      v.libelle = v.nature.charAt(0).toUpperCase() + v.nature.slice(1) + " " + (v.sens === "HAUT" ? "vers le haut" : vers(etape, v.sens));
      if (v.taux !== null && (!r.pire || v.taux < r.pire.taux)) r.pire = v;
    });
    r.initiale.concat(r.compare).forEach(function (v) { v.libelle = v.nature.charAt(0).toUpperCase() + v.nature.slice(1) + " " + vers(etape, v.sens); });
    r.etat = r.verifs.some(function (v) { return v.etat === "insuffisant"; }) ? "insuffisant"
      : r.verifs.some(function (v) { return v.etat === "non_determine"; }) ? "non_determine" : "suffisant";
    if (r.etat === "insuffisant") r.pire = r.verifs.filter(function (v) { return v.etat === "insuffisant"; }).sort(function (a, b) { return a.taux - b.taux; })[0];
    return r;
  }

  function calculerTrajet(d) {
    var E = (d.etapes || []).map(function (e) { return calculerEtape(d.colis || {}, e); });
    var out = { version: VERSION, etapes: E, alertes: [], plusSevere: null, sansResultat: [] };
    E.forEach(function (r, i) {
      if (r.etat === "sans_resultat") { out.sansResultat.push(i); return; }
      if (r.pire && (out.plusSevere === null || r.pire.taux < E[out.plusSevere].pire.taux)) out.plusSevere = i;
    });
    var dE = d.etapes || [];
    var engin = dE.some(function (e) { return e.mode === "mer_css" && e.objet === "engin"; });
    var surEngin = dE.filter(function (e) { return e.mode === "mer_ctu"; });
    if (surEngin.length && !engin && surEngin.some(function (e) { return !e.porteConteneurs; })) out.alertes.push("Colis embarqué sur son engin : il manque la seconde attache, l'engin saisi au navire (code CSS, annexe 13).");
    if (engin && !surEngin.length) out.alertes.push("Engin embarqué : il manque la première attache, le colis saisi sur son engin (code CTU).");
    if (surEngin.some(function (e) { return e.porteConteneurs; })) out.alertes.push("Engin verrouillé sur un porte-conteneurs : hors de l'annexe 13 (§ 1.1). L'attache de l'engin au navire se vérifie au manuel d'assujettissement du navire.");
    return out;
  }

  // Phrase bornee au calcul : jamais « sur » ni « conforme ».
  var ETATS = { suffisant: "suffisant", insuffisant: "insuffisant", non_determine: "non déterminé", sans_resultat: "sans résultat" };
  function phrase(r) {
    if (r.etat === "sans_resultat") return "Aucun résultat : " + r.bloquants.join(" ; ") + ".";
    var p = r.pire, u = p.unite ? " " + p.unite : "";
    var d = p.unite === "" ? 2 : 0;
    var base = p.libelle + " : " + (p.unite === "" ? "rapport de " + nb(p.capacite, d) + " pour un seuil de " + nb(p.effort, d) : "capacité de " + nb(p.capacite, d) + u + " pour un effort de " + nb(p.effort, d) + u) + " (" + nb(Math.floor(p.taux * 100 + 1e-9), 0) + " %).";
    if (r.etat === "non_determine") {
      var q = r.verifs.filter(function (v) { return v.etat === "non_determine"; });
      return "Saisissage non déterminé : " + q.map(function (v) { return v.libelle.toLowerCase() + ", " + v.motif; }).join(" ; ") + ".";
    }
    return "Saisissage " + ETATS[r.etat] + " selon le texte appliqué. " + (r.etat === "insuffisant" ? "Point le plus faible : " : "Point le plus chargé : ") + base.charAt(0).toLowerCase() + base.slice(1);
  }

  var API = {
    VERSION: VERSION, G: G, MODES: MODES, NIVEAUX: NIVEAUX, MATERIELS: MATERIELS, FROTTEMENTS: FROTTEMENTS, CTU_MER: CTU_MER, ETATS: ETATS,
    lire: lire, nb: nb, calculerEtape: calculerEtape, calculerTrajet: calculerTrajet, phrase: phrase
  };
  global.MoteurSaisissage = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
