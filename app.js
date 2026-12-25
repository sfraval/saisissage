// =============================================================================
// LA HUNE - Saisissage : application
// =============================================================================
// Aucune dependance, aucun envoi : tout reste sur l'appareil. Aucun calcul ici,
// les chiffres viennent tous du moteur (engine.js).
// =============================================================================
(function () {
  "use strict";
  var M = window.MoteurSaisissage, nb = M.nb;
  var CLE = "lahune-saisissage-v1", FORMAT = 1;
  var ecritureOk = true, message = null;

  // --- etat ---------------------------------------------------------------------

  function id() { return Math.random().toString(36).slice(2, 9); }
  function aujourdhui() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function etatVide() {
    return { vue: "colis", ouvertes: {}, dossier: { reference: "", affaire: "", lieu: "", date: aujourdhui(), observations: "" }, colis: { designation: "", marques: "" }, etapes: [] };
  }
  function saisineVide(modele) {
    var s = modele ? JSON.parse(JSON.stringify(modele)) : { nature: "directe", n: "1", type: "", origine: "marquee", statut: "mesure", trans: "BD", longi: "AV" };
    s.id = id(); return s;
  }
  function etapeVide(mode) {
    var e = { id: id(), mode: mode, nom: "", saisines: [] };
    if (mode === "mer_css") { e.objet = "colis"; e.navire = {}; e.niveau = "tween_deck"; e.position = "0,5"; }
    if (mode === "mer_ctu") e.zone = "C";
    if (mode === "rail") { e.triage = "bloc"; e.fixation = "tenu"; }
    if (mode === "fleuve") e.cZ = "1";
    return e;
  }
  var S;
  try { S = JSON.parse(window.localStorage.getItem(CLE)); } catch (e) { S = null; }
  if (!S || !S.etapes || !S.colis || !S.dossier) S = etatVide();
  if (!S.ouvertes) S.ouvertes = {};
  function sauver() { try { window.localStorage.setItem(CLE, JSON.stringify(S)); ecritureOk = true; } catch (e) { ecritureOk = false; } }
  function etape(i) { return S.etapes.filter(function (e) { return e.id === i; })[0]; }
  function titreEtape(e, i) { return "Étape " + (i + 1) + ", " + M.MODES[e.mode].libelle.charAt(0).toLowerCase() + M.MODES[e.mode].libelle.slice(1) + (e.nom ? " : " + e.nom : ""); }

  // --- fragments ------------------------------------------------------------------

  function ech(s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function champ(lib, chemin, v, o) {
    o = o || {};
    return '<label class="champ"><span class="champ-tete"><span class="champ-lbl">' + ech(lib) + "</span>" + (o.u ? '<span class="champ-unite">' + ech(o.u) + "</span>" : "") + "</span>" +
      '<input type="' + (o.type || "text") + '"' + (o.texte ? ' class="texte"' : ' inputmode="decimal"') + ' data-set="' + chemin + '" value="' + ech(v) + '"' + (o.ph ? ' placeholder="' + ech(o.ph) + '"' : "") + (o.liste ? ' list="' + o.liste + '"' : "") + ' autocomplete="off" />' +
      (o.note ? '<span class="champ-note">' + ech(o.note) + "</span>" : "") + "</label>";
  }
  function choix(lib, chemin, v, opts, note) {
    return '<label class="champ"><span class="champ-tete"><span class="champ-lbl">' + ech(lib) + '</span></span><select data-set="' + chemin + '">' +
      opts.map(function (x) { return '<option value="' + ech(x[0]) + '"' + (String(v || "") === x[0] ? " selected" : "") + ">" + ech(x[1]) + "</option>"; }).join("") + "</select>" + (note ? '<span class="champ-note">' + ech(note) + "</span>" : "") + "</label>";
  }
  function caseCochee(lib, chemin, v) { return '<label class="case"><input type="checkbox" data-set="' + chemin + '"' + (v ? " checked" : "") + " /><span>" + ech(lib) + "</span></label>"; }
  function msg(classe, titre, L) { return L.length ? '<div class="msg ' + classe + '"><strong>' + ech(titre) + "</strong><ul>" + L.map(function (x) { return "<li>" + ech(x) + "</li>"; }).join("") + "</ul></div>" : ""; }
  var CLASSE = { suffisant: "ok", insuffisant: "ko", non_determine: "att", sans_resultat: "neutre" };
  function pastille(etat) { return '<span class="pastille ' + CLASSE[etat] + '">' + M.ETATS[etat] + "</span>"; }
  function pct(v) { return v.taux === null ? "-" : v.taux > 9.99 ? "> 999 %" : nb(Math.floor(v.taux * 100 + 1e-9), 0) + " %"; }
  function valeur(x, u) { return u === "" ? nb(x, 2) : nb(x, 0) + " " + u; }

  function champsObjet(o, p) {
    return '<div class="grille g4">' +
      champ("Masse", p + ".m", o.m, { u: "t" }) + champ("Longueur", p + ".l", o.l, { u: "m" }) + champ("Largeur", p + ".w", o.w, { u: "m" }) + champ("Hauteur", p + ".h", o.h, { u: "m" }) +
      "</div>" + '<h3 class="champ-lbl" style="margin:16px 0 6px">Centre de gravité</h3><div class="grille g3">' + champ("Hauteur au-dessus de l'appui", p + ".hG", o.hG, { u: "m" }) + "</div>" +
      '<p class="aide" style="margin:12px 0 8px">Distance à plat du centre de gravité à chaque bord de l\'appui. Laisser vide si le colis est centré : la moitié des dimensions est prise, et le calcul le dit.</p>' +
      '<div class="grille g4">' + champ("Au bord avant", p + ".bAV", o.bAV, { u: "m" }) + champ("Au bord arrière", p + ".bAR", o.bAR, { u: "m" }) + champ("Au bord bâbord ou gauche", p + ".bBD", o.bBD, { u: "m" }) + champ("Au bord tribord ou droit", p + ".bTB", o.bTB, { u: "m" }) + "</div>";
  }

  // --- colis -------------------------------------------------------------------------

  function vueColis() {
    var c = S.colis;
    return '<h2 class="section">Colis</h2><div class="carte"><div class="grille g2">' + champ("Désignation", "colis.designation", c.designation, { texte: true, ph: "Transformateur, cuve, yacht sur ber" }) + champ("Marques et numéros", "colis.marques", c.marques, { texte: true }) + "</div></div>" +
      '<div class="carte">' + champsObjet(c, "colis") + '<div class="grille" style="margin-top:12px">' + champ("Source de la masse et du centre de gravité", "colis.source", c.source, { texte: true, ph: "Plan de levage du fabricant, pesée, estimation" }) + "</div></div>" +
      '<div class="barre-actions"><button class="act" data-aller="trajet">Passer au trajet</button>' + (S.etapes.length || c.m ? "" : '<button class="act sec" data-exemple="1">Charger un exemple fictif</button>') + "</div>";
  }

  // --- trajet ------------------------------------------------------------------------

  function champsMode(e, p) {
    var h = "", n = e.navire || {};
    var fam = M.MODES[e.mode].famille === "mer" ? "mer" : "terre";
    var mu = '<div class="grille g2" style="margin-top:12px">' + champ("Coefficient de frottement", p + ".mu", e.mu, { note: "0 à 1" }) + champ("D'où vient ce frottement", p + ".muSource", e.muSource, { texte: true, ph: "Choisir ou écrire", liste: "mu-" + fam }) + "</div>";
    if (e.mode === "mer_css") {
      h += '<div class="grille g2">' + choix("Ce qui est saisi au navire", p + ".objet", e.objet, [["colis", "Le colis, directement"], ["engin", "L'engin chargé (remorque, flat, conteneur)"]]) + "</div>";
      if (e.objet === "engin") h += '<h3>Engin chargé</h3><p class="aide">Masse et centre de gravité de l\'ensemble, engin et colis.</p>' + champ("Désignation", p + ".engin.designation", (e.engin || {}).designation, { texte: true }) + '<div style="height:12px"></div>' + champsObjet(e.engin || {}, p + ".engin");
      h += '<h3>Navire</h3><div class="grille g3">' + champ("Nom", p + ".navire.nom", n.nom, { texte: true }) + champ("Longueur entre perpendiculaires", p + ".navire.L", n.L, { u: "m" }) + champ("Largeur hors membres", p + ".navire.B", n.B, { u: "m" }) +
        champ("Vitesse de service", p + ".navire.V", n.V, { u: "nœuds" }) + champ("GM au départ", p + ".navire.GM", n.GM, { u: "m" }) + "</div>";
      h += '<h3>Position à bord</h3><div class="grille g3">' + choix("Niveau", p + ".niveau", e.niveau, Object.keys(M.NIVEAUX).map(function (k) { return [k, M.NIVEAUX[k]]; })) + champ("Position en long", p + ".position", e.position, { u: "x / L", note: "0 à l'arrière, 1 à l'avant" }) + "</div>";
      h += '<h3>Zone de navigation</h3><div class="grille g2">' + champ("Houle retenue", p + ".Hs", e.Hs, { u: "m", note: "Vide : navigation sans restriction" }) + champ("Source de la houle", p + ".HsSource", e.HsSource, { texte: true, ph: "Prévision à 72 h, statistique sur 20 ans" }) + "</div>";
      if (e.niveau === "deck_high" || e.niveau === "deck_low") {
        h += caseCochee("Paquets de mer négligés : zone restreinte, aucun embarquement prévu", p + ".sansPaquets", e.sansPaquets) +
          '<details class="repli" data-repli="' + e.id + '-aires"' + (S.ouvertes[e.id + "-aires"] ? " open" : "") + '><summary>Surfaces exposées, si elles diffèrent des dimensions</summary><div class="grille g4">' +
          champ("Vent, face avant", p + ".ventLong", e.ventLong, { u: "m²" }) + champ("Vent, côté", p + ".ventTrav", e.ventTrav, { u: "m²" }) + champ("Mer, face avant", p + ".merLong", e.merLong, { u: "m²" }) + champ("Mer, côté", p + ".merTrav", e.merTrav, { u: "m²" }) + "</div></details>";
      }
      h += '<details class="repli" data-repli="' + e.id + '-J"' + (S.ouvertes[e.id + "-J"] ? " open" : "") + '><summary>Grand colis : inertie donnée par le chargeur</summary><p class="aide" style="margin-top:0">Vide : l\'inertie est estimée d\'après les dimensions, comme le permet l\'appendice 3.</p><div class="grille g2">' +
        champ("Inertie en travers", p + ".JT", e.JT, { u: "t.m²" }) + champ("Inertie en long", p + ".JL", e.JL, { u: "t.m²" }) + "</div>" + caseCochee("Masse concentrée en périphérie (cuve, coque, caisse vide)", p + ".massePeripherique", e.massePeripherique) + "</details>";
      h += "<h3>Frottement</h3>" + mu;
    } else if (e.mode === "mer_ctu") {
      h += '<div class="grille g2">' + choix("Zone de mer", p + ".zone", e.zone, Object.keys(M.CTU_MER).map(function (k) { return [k, M.CTU_MER[k].libelle]; })) + "</div>" + caseCochee("L'engin est verrouillé sur un porte-conteneurs", p + ".porteConteneurs", e.porteConteneurs) + mu;
    } else if (e.mode === "route") h += mu;
    else if (e.mode === "rail") {
      h += '<div class="grille g2">' + choix("Acheminement", p + ".triage", e.triage, [["bloc", "Transport combiné, train bloc, ou wagon « j »"], ["isole", "Wagon isolé, avec triage"]]) +
        (e.triage === "isole" ? choix("Colis en long", p + ".fixation", e.fixation, [["tenu", "Tenu : 4 g"], ["glisse", "Libre de glisser, jeu laissé : 1 g"]]) : "") + "</div>" + caseCochee("Wagon plat ou surbaissé", p + ".wagonPlat", e.wagonPlat) + mu;
    } else {
      h += '<div class="msg">' + (e.mode === "fleuve" ? "Aucune règle libre et à jour ne chiffre le fleuve. Repère, à vérifier avant emploi : GL Noble Denton 0030/ND (2010, remplacé par DNV-ST-N001) donne 0,1 g, ou la gîte du bateau si elle est plus sévère, sans compter le frottement."
        : "Les valeurs dépendent de l'appareil et de son équipement : elles se demandent à la compagnie (manuel de masse et centrage).") + "</div>";
      h += champ("Source des valeurs, obligatoire", p + ".source", e.source, { texte: true, ph: "Note de calcul, compagnie, armateur, avec sa date" }) +
        '<div class="grille g4" style="margin-top:12px">' + champ("Vers l'avant", p + ".cAV", e.cAV, { u: "g" }) + champ("Vers l'arrière", p + ".cAR", e.cAR, { u: "g" }) + champ("En travers", p + ".cT", e.cT, { u: "g" }) + champ("Vers le haut", p + ".cH", e.cH, { u: "g" }) +
        champ("Part du poids gardée", p + ".cZ", e.cZ, { note: "1 : poids entier" }) + "</div>" + caseCochee("La source permet de compter le frottement", p + ".frottementCompte", e.frottementCompte) + (e.frottementCompte ? mu : "");
    }
    if (e.objet !== "engin") h += caseCochee("Colis tourné d'un quart de tour : son avant regarde " + (fam === "mer" ? "tribord" : "la droite"), p + ".tourne", e.tourne);
    return h;
  }

  function blocSaisine(e, s, k) {
    var p = "sais." + e.id + "." + s.id, mer = M.MODES[e.mode].famille === "mer", BD = mer ? "Bâbord" : "Gauche", TB = mer ? "Tribord" : "Droite";
    var h = '<div class="saisine"><div class="grille g4">' + champ("Repère", p + ".repere", s.repere, { texte: true, ph: "n° " + (k + 1) }) +
      choix("Nature", p + ".nature", s.nature, [["directe", "Saisine directe"], ["couvrante", "Par-dessus le colis"], ["butee", "Butée ou accore"]]) + champ("Nombre identique", p + ".n", s.n) +
      choix("Relevé", p + ".statut", s.statut, [["mesure", "Mesuré"], ["estime", "Estimé"], ["declare", "Déclaré"]]) + "</div>";
    h += '<div class="grille g4" style="margin-top:10px">' + choix("Matériel", p + ".type", s.type, Object.keys(M.MATERIELS).map(function (x) { return [x, M.MATERIELS[x].libelle]; })) +
      choix("Capacité connue par", p + ".origine", s.origine, [["marquee", mer ? "La MSL marquée" : "La LC marquée"], ["rupture", "La charge de rupture"]]) +
      (s.origine === "rupture" ? champ("Charge de rupture", p + ".rupture", s.rupture, { u: "kN" }) : champ(mer ? "MSL" : "LC", p + ".capacite", s.capacite, { u: "kN", note: "Le plus faible de la chaîne" })) +
      (s.nature === "couvrante" && !mer ? champ("Prétension", p + ".pretension", s.pretension, { u: "kN", note: "STF de la sangle" }) : "") + "</div>";
    if (s.nature === "butee") h += '<div class="grille g4" style="margin-top:10px">' + choix("Placée", p + ".cote", s.trans || s.longi, [["BD", "Côté " + BD.toLowerCase()], ["TB", "Côté " + TB.toLowerCase()], ["AV", "Devant"], ["AR", "Derrière"]]) + champ("Hauteur de contact", p + ".cButee", s.trans ? s.cT : s.cL, { u: "m" }) + "</div>";
    else h += '<div class="grille g4" style="margin-top:10px">' + (s.nature === "directe" ? choix("Fixée côté", p + ".trans", s.trans, [["BD", BD], ["TB", TB], ["", "Ni l'un ni l'autre"]]) + choix("Fixée vers", p + ".longi", s.longi, [["AV", "L'avant"], ["AR", "L'arrière"], ["", "Ni l'un ni l'autre"]]) : "") +
      champ("Angle vertical", p + ".alpha", s.alpha, { u: "degrés", note: "Avec le plancher" }) + (s.nature === "directe" ? champ("Angle horizontal", p + ".beta", s.beta, { u: "degrés", note: "0 en travers, 90 en long" }) : "") + "</div>";
    if (s.nature === "directe" && mer) h += '<div class="grille g4" style="margin-top:10px">' + champ("Bras de levier, travers", p + ".cT", s.cT, { u: "m" }) + champ("Bras de levier, long", p + ".cL", s.cL, { u: "m" }) + "</div>";
    if (s.nature === "directe" && mer && M.lire(s.alpha) > 60) h += caseCochee("Prétension tenue pendant tout le voyage", p + ".pretTenue", s.pretTenue) + (s.pretTenue ? champ("Preuve de la prétension", p + ".preuve", s.preuve, { texte: true, ph: "Rondes de resserrage au journal de bord" }) : "");
    return h + '<div class="saisine-pied"><span class="effet" id="effet-' + s.id + '"></span><button class="act sec mini" data-copier="' + e.id + "|" + s.id + '">Copier</button><button class="act danger mini" data-oter="' + e.id + "|" + s.id + '">Retirer</button></div></div>';
  }

  // Vue de dessus : pour voir tout de suite une saisine mise du mauvais bord.
  function plan(e, r) {
    if (!r.objet || !r.saisines.length) return "";
    var o = r.objet, k = Math.min(200 / o.l, 90 / o.w), L = o.l * k, W = o.w * k, X = 230, Y = 120, mer = M.MODES[e.mode].famille === "mer", vues = {};
    var h = '<svg class="plan" viewBox="0 0 460 240" role="img" aria-label="Vue de dessus des saisines"><rect x="' + (X - L / 2) + '" y="' + (Y - W / 2) + '" width="' + L + '" height="' + W + '" fill="#F6F5F1" stroke="#415079" stroke-width="1.5"/>';
    r.saisines.forEach(function (s) {
      var sy = s.trans === "BD" ? -1 : 1, sx = s.longi === "AV" ? 1 : s.longi === "AR" ? -1 : 0;
      var cle = s.nature + s.trans + s.longi, j = vues[cle] = (vues[cle] || 0) + 1, dec = (j - 1) * 13;
      if (s.nature === "couvrante") { var cx = X - L / 2 + 14 + dec * 1.6; h += '<line x1="' + cx + '" y1="' + (Y - W / 2 - 16) + '" x2="' + cx + '" y2="' + (Y + W / 2 + 16) + '" stroke="#D36415" stroke-width="2.5"/><text x="' + cx + '" y="' + (Y + W / 2 + 28) + '" text-anchor="middle">' + ech(s.repere) + "</text>"; return; }
      if (s.nature === "butee") {
        h += s.trans ? '<rect x="' + (X - 10 + dec * 2) + '" y="' + (sy < 0 ? Y - W / 2 - 9 : Y + W / 2 + 1) + '" width="20" height="8" fill="#D36415"/>' : '<rect x="' + (sx > 0 ? X + L / 2 + 1 : X - L / 2 - 9) + '" y="' + (Y - 10 + dec * 2) + '" width="8" height="20" fill="#D36415"/>'; return;
      }
      var b = s.beta * Math.PI / 180, x0 = X + sx * (L / 2 - dec), y0 = s.trans ? Y + sy * W / 2 : Y + dec, dx = Math.sin(b) * sx * 52, dy = s.trans ? Math.cos(b) * sy * 52 : 0;
      if (!sx) x0 = X - L / 4 + dec * 1.6;
      h += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + (x0 + dx) + '" y2="' + (y0 + dy) + '" stroke="#D36415" stroke-width="2.5"/><circle cx="' + (x0 + dx) + '" cy="' + (y0 + dy) + '" r="3" fill="#D36415"/><text x="' + (x0 + dx * 1.2) + '" y="' + (y0 + dy * 1.2 + 4) + '" text-anchor="' + (dx > 3 ? "start" : dx < -3 ? "end" : "middle") + '">' + ech(s.repere) + (s.n > 1 ? " (x" + s.n + ")" : "") + "</text>";
    });
    return h.replace(/<text /g, '<text font-size="11" fill="#0F1A36" ') + '<g font-size="11" fill="#5F6672"><text x="452" y="124" text-anchor="end">Avant</text><text x="8" y="124">Arrière</text><text x="230" y="12" text-anchor="middle">' + (mer ? "Bâbord" : "Gauche") + '</text><text x="230" y="235" text-anchor="middle">' + (mer ? "Tribord" : "Droite") + "</text></g></svg>";
  }

  function tableVerifs(L) {
    return '<div class="tab-defile"><table class="res"><thead><tr><th>Vérification</th><th>Effort</th><th>Capacité</th><th>Taux</th><th class="etat">Résultat</th></tr></thead><tbody>' + L.map(function (v) {
      return "<tr><td>" + ech(v.libelle) + '<div class="champ-note">' + ech(v.ref + (v.motif ? " ; " + v.motif : "")) + "</div></td><td>" + valeur(v.effort, v.unite) + "</td><td>" + valeur(v.capacite, v.unite) + "</td><td class=\"t-" + CLASSE[v.etat] + "\">" + pct(v) + "</td><td class=\"etat\">" + pastille(v.etat) + "</td></tr>";
    }).join("") + "</tbody></table></div>";
  }
  function barre(r) { var t = Math.min(r.pire.taux, 2) * 50; return '<div class="barre ' + (r.etat === "insuffisant" ? "ko" : r.etat === "non_determine" ? "att" : "") + '" aria-hidden="true"><i style="width:' + t + '%"></i></div>'; }
  function panneau(e, r) {
    var h = plan(e, r);
    if (r.bloquants.length) return h + msg("bloquant", "Pas encore de résultat", r.bloquants);
    h += '<div class="msg ' + ({ suffisant: "ok", insuffisant: "bloquant", non_determine: "alerte" })[r.etat] + '">' + ech(M.phrase(r)) + "</div>" + msg("alerte", "À savoir", r.alertes) + '<div class="carte plate">' + tableVerifs(r.verifs) + "</div>";
    if (r.initiale.length) h += '<details class="repli" data-repli="' + e.id + '-init"' + (S.ouvertes[e.id + "-init"] ? " open" : "") + '><summary>Première méthode du texte (§ 7.2), pour comparer</summary><div class="carte plate">' + tableVerifs(r.initiale) + "</div></details>";
    if (r.compare.length) h += '<details class="repli" data-repli="' + e.id + '-comp"' + (S.ouvertes[e.id + "-comp"] ? " open" : "") + '><summary>Autres règles, pour comparer</summary><div class="carte plate">' + tableVerifs(r.compare) + "</div></details>";
    h += '<details class="repli" data-repli="' + e.id + '-jour"' + (S.ouvertes[e.id + "-jour"] ? " open" : "") + '><summary>Détail du calcul</summary><pre class="journal">' + ech(r.journal.join("\n")) + "</pre></details>";
    return h + '<p class="source">Texte appliqué : ' + ech(r.texte) + ".</p>";
  }
  function etatEtape(r) { return (r.pire && r.etat !== "sans_resultat" ? '<span class="taux">' + pct(r.pire) + "</span>" : "") + pastille(r.etat); }
  function effet(e, s) {
    if (!s) return "Saisie incomplète.";
    var mer = M.MODES[e.mode].famille === "mer", N = mer ? { AV: "l'avant", AR: "l'arrière", BD: "bâbord", TB: "tribord" } : { AV: "l'avant", AR: "l'arrière", BD: "la gauche", TB: "la droite" };
    return (s.retient.length ? "Retient un mouvement vers " + s.retient.map(function (x) { return N[x]; }).join(" et vers ") + ". " : "") + "Capacité " + nb(s.F, 1) + " kN" + (s.n > 1 ? " chacune" : "") + "." + (s.exclusions.length ? " " + s.exclusions.map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1) + "."; }).join(" ") : "");
  }
  function parId(e, r) { var k = 0, o = {}; e.saisines.forEach(function (s) { var x = r.saisines[k]; if (x && x.repere === (String(s.repere || "").trim() || "n° " + (e.saisines.indexOf(s) + 1))) { o[s.id] = x; k++; } }); return o; }

  function vueTrajet() {
    var h = '<h2 class="section">Trajet du colis</h2><p class="aide">Une étape par mode de transport. Chacune est jugée avec son propre texte. Avant, arrière, gauche et droite sont ceux de l\'engin ou du navire.</p>';
    ["mer", "terre"].forEach(function (f) { h += '<datalist id="mu-' + f + '">' + M.FROTTEMENTS[f].map(function (x) { return '<option value="' + ech(x[0] + " (" + nb(x[1], 2).replace(/0$/, "") + ")") + '"></option>'; }).join("") + "</datalist>"; });
    S.etapes.forEach(function (e, i) {
      var p = "etape." + e.id;
      h += '<details class="etape" data-repli="' + e.id + '"' + (S.ouvertes[e.id] ? " open" : "") + '><summary><span class="etape-num">' + (i + 1) + '</span><span class="etape-nom">' + ech(M.MODES[e.mode].libelle + (e.nom ? " : " + e.nom : "")) + '</span><span class="etape-etat" id="etat-' + e.id + '"></span></summary><div class="etape-corps">' +
        champ("Nom de l'étape", p + ".nom", e.nom, { texte: true, ph: "Usine de Lannion à quai de Brest" }) + '<div style="height:14px"></div>' + champsMode(e, p) + "<h3>Saisines</h3>" +
        e.saisines.map(function (s, k) { return blocSaisine(e, s, k); }).join("") +
        '<div class="barre-actions"><button class="act sec" data-saisine="' + e.id + '">Ajouter une saisine</button>' + (e.saisines.length === 1 && e.saisines[0].nature === "directe" ? '<button class="act sec" data-symetrie="' + e.id + '">Reporter aux quatre coins</button>' : "") +
        (!e.saisines.length && i > 0 && S.etapes[i - 1].saisines.length ? '<button class="act sec" data-reprendre="' + e.id + '">Reprendre celles de l\'étape ' + i + "</button>" : "") + "</div>" +
        '<h3>Résultat de l\'étape</h3><div id="res-' + e.id + '"></div>' +
        '<div class="barre-actions">' + (i > 0 ? '<button class="act sec mini" data-monter="' + e.id + '">Monter</button>' : "") + '<button class="act danger mini" data-suppr="' + e.id + '">Supprimer l\'étape</button></div></div></details>';
    });
    if (!S.etapes.length) h += '<div class="carte vide">Aucune étape pour l\'instant.</div>';
    return h + '<h2 class="section">Ajouter une étape</h2><div class="barre-actions">' + Object.keys(M.MODES).map(function (m) { return '<button class="act sec" data-ajout="' + m + '">' + ech(M.MODES[m].libelle) + "</button>"; }).join("") + "</div>";
  }
  function rafraichir() {
    var T = M.calculerTrajet(S);
    S.etapes.forEach(function (e, i) {
      var r = T.etapes[i], z = document.getElementById("res-" + e.id), t = document.getElementById("etat-" + e.id), P = parId(e, r);
      if (z) z.innerHTML = panneau(e, r); if (t) t.innerHTML = etatEtape(r);
      e.saisines.forEach(function (s) { var x = document.getElementById("effet-" + s.id); if (x) x.textContent = effet(e, P[s.id]); });
    });
    majBandeau();
  }

  // --- resultats ------------------------------------------------------------------------

  function phraseTrajet(T) {
    if (T.plusSevere === null) return "Aucune étape n'a de résultat pour l'instant.";
    var r = T.etapes[T.plusSevere];
    return "Étape la plus sévère : " + titreEtape(S.etapes[T.plusSevere], T.plusSevere).replace(/^É/, "é") + ". " + M.phrase(r);
  }
  function vueResultats() {
    if (!S.etapes.length) return '<h2 class="section">Résultats</h2><div class="carte vide">Ajouter d\'abord une étape au trajet.</div>';
    var T = M.calculerTrajet(S), h = '<h2 class="section">Résultats du trajet</h2>';
    h += '<div class="msg ' + (T.plusSevere === null ? "" : ({ suffisant: "ok", insuffisant: "bloquant", non_determine: "alerte" })[T.etapes[T.plusSevere].etat]) + '">' + ech(phraseTrajet(T)) + "</div>" + msg("alerte", "Trajet", T.alertes.concat(T.sansResultat.length ? ["Sans résultat, donc hors de la comparaison : " + T.sansResultat.map(function (i) { return "étape " + (i + 1); }).join(", ") + "."] : []));
    h += '<div class="carte plate"><div class="tab-defile"><table class="res"><thead><tr><th>Étape</th><th class="txt">Point décisif</th><th>Taux</th><th></th><th>Résultat</th></tr></thead><tbody>' + S.etapes.map(function (e, i) {
      var r = T.etapes[i];
      return "<tr" + (i === T.plusSevere ? ' class="pivot"' : "") + "><td>" + ech(titreEtape(e, i)) + '</td><td class="txt">' + ech(r.pire ? r.pire.libelle : r.bloquants[0] || "") + "</td><td>" + (r.pire ? pct(r.pire) : "-") + "</td><td>" + (r.pire ? barre(r) : "") + "</td><td>" + pastille(r.etat) + "</td></tr>";
    }).join("") + '</tbody></table></div></div><p class="aide">Taux : capacité du saisissage rapportée à l\'effort. Sous 100 %, la capacité ne suffit pas. Le trait de la barre marque 100 %.</p>';
    return h + '<div class="barre-actions"><button class="act" data-aller="dossier">Préparer la note Word</button></div>';
  }

  // --- dossier ----------------------------------------------------------------------------

  function vueDossier() {
    var d = S.dossier, pret = S.etapes.length > 0 && M.calculerTrajet(S).plusSevere !== null;
    return '<h2 class="section">Dossier</h2><div class="carte"><div class="grille g2">' + champ("Référence de mission", "dossier.reference", d.reference, { texte: true, ph: "LH•2026•F•000" }) + champ("Affaire", "dossier.affaire", d.affaire, { texte: true }) + champ("Fait à", "dossier.lieu", d.lieu, { texte: true, ph: "Landéda" }) + champ("Date", "dossier.date", d.date, { type: "date", texte: true }) + "</div>" +
      '<label class="champ" style="margin-top:12px"><span class="champ-lbl">Observations de l\'expert</span><textarea data-set="dossier.observations" rows="4">' + ech(d.observations) + "</textarea></label></div>" +
      '<h2 class="section">Note de calcul</h2><p class="aide">Hypothèses, saisines, efforts, capacités et résultat de chaque étape. La cause d\'un dommage n\'y figure pas : elle reste dans ton analyse.</p><div class="barre-actions"><button class="act" data-word="1"' + (pret ? "" : " disabled") + ">Note Word</button></div>" + (pret ? "" : '<p class="aide">Il faut au moins une étape avec un résultat.</p>') +
      '<h2 class="section">Sauvegarde</h2><p class="aide">À joindre à l\'opération « Contrôle du saisissage » dans l\'ERP, et à garder avec le dossier.</p><div class="barre-actions"><button class="act" data-exporter="1">Enregistrer la sauvegarde</button><button class="act sec" data-ouvrir="1">Ouvrir une sauvegarde</button><button class="act danger" data-nouveau="1">Nouveau calcul</button></div><input type="file" id="fichier" accept=".json,application/json" hidden />' +
      (message ? '<div class="msg ' + message[0] + '" role="status">' + ech(message[1]) + "</div>" : "");
  }
  function resume(v) { return { nature: v.nature, sens: v.sens, effort: +v.effort.toFixed(4), capacite: +v.capacite.toFixed(4), unite: v.unite, etat: v.etat, ref: v.ref }; }
  function sauvegarde() {
    var T = M.calculerTrajet(S), d = JSON.parse(JSON.stringify({ dossier: S.dossier, colis: S.colis, etapes: S.etapes }));
    return { outil: "LA HUNE - Saisissage", format: FORMAT, version: M.VERSION, enregistre: new Date().toISOString(), donnees: d,
      resultats: { plusSevere: T.plusSevere, etapes: T.etapes.map(function (r) { return { mode: r.mode, etat: r.etat, texte: r.texte, bloquants: r.bloquants, alertes: r.alertes, efforts: r.efforts ? { Fx: r.efforts.Fx, Fy: r.efforts.Fy, Fz: r.efforts.Fz } : null, verifications: r.verifs.map(resume), comparaison: r.initiale.concat(r.compare).map(resume) }; }) } };
  }
  function charger(txt) {
    var o; try { o = JSON.parse(txt); } catch (e) { return "Ce fichier n'est pas une sauvegarde de l'outil."; }
    if (!o || o.outil !== "LA HUNE - Saisissage" || !o.donnees || !Array.isArray(o.donnees.etapes)) return "Ce fichier n'est pas une sauvegarde de l'outil de saisissage.";
    if (o.format > FORMAT) return "Sauvegarde faite avec une version plus récente de l'outil : le mettre à jour d'abord.";
    if (o.donnees.etapes.some(function (e) { return !e || !M.MODES[e.mode]; })) return "Sauvegarde illisible : mode de transport inconnu.";
    var n = etatVide(); n.vue = "dossier"; Object.assign(n.dossier, o.donnees.dossier); Object.assign(n.colis, o.donnees.colis);
    n.etapes = o.donnees.etapes.map(function (e) { e.id = /^[a-z0-9]+$/.test(e.id) ? e.id : id(); e.saisines = (e.saisines || []).map(function (s) { s.id = /^[a-z0-9]+$/.test(s.id) ? s.id : id(); return s; }); return e; });
    S = n; sauver(); return null;
  }

  // --- note Word -----------------------------------------------------------------------------

  function dateFr(d) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ""); if (!m) return ""; var N = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]; return (+m[3] === 1 ? "1er" : +m[3]) + " " + N[m[2] - 1] + " " + m[1]; }
  function blocsNote() {
    var T = M.calculerTrajet(S), c = S.colis, d = S.dossier, B = [], D = window.DocxLaHune, lire = M.lire;
    var ou = function (v, u, k) { return lire(v) === null ? "non communiqué" : nb(lire(v), k === undefined ? 2 : k) + (u ? " " + u : ""); };
    var etat = function (e) { return { t: M.ETATS[e].charAt(0).toUpperCase() + M.ETATS[e].slice(1), gras: e !== "suffisant", couleur: e === "insuffisant" ? D.ALERTE : null }; };
    var STATUT = { mesure: "mesuré", estime: "estimé", declare: "déclaré" };
    B.push({ bandeau: { titre: "NOTE DE CALCUL DE SAISISSAGE", nature: "Vérification par le calcul, étape par étape", droite: ["Réf. : " + (d.reference || "à compléter")].concat(d.affaire ? [d.affaire] : [], dateFr(d.date) ? [dateFr(d.date)] : []) } });
    B.push({ titre: "1. Colis" });
    B.push({ tableau: { largeurs: [35, 65], lignes: [["Désignation", c.designation || "non communiqué"]].concat(c.marques ? [["Marques et numéros", c.marques]] : [], [["Masse", ou(c.m, "t")], ["Longueur, largeur, hauteur", ou(c.l, "m") + ", " + ou(c.w, "m") + ", " + ou(c.h, "m")], ["Hauteur du centre de gravité", ou(c.hG, "m")], ["Source de ces données", c.source || "non communiqué"]]) } });
    B.push({ titre: "2. Résultat du trajet" });
    B.push({ encadre: phraseTrajet(T) });
    B.push({ tableau: { entetes: ["Étape", "Point décisif", "Taux", "Résultat"], largeurs: [38, 32, 11, 19], droite: [2], lignes: S.etapes.map(function (e, i) { var r = T.etapes[i]; return [titreEtape(e, i), r.pire ? r.pire.libelle : "Donnée manquante", r.pire ? pct(r.pire) : "-", etat(r.etat)]; }) } });
    B.push({ texte: "Le taux rapporte la capacité du saisissage à l'effort que le texte demande de reprendre. Sous 100 %, la capacité ne suffit pas selon ce texte." });
    T.alertes.forEach(function (a) { B.push({ texte: a }); });
    S.etapes.forEach(function (e, i) {
      var r = T.etapes[i], n = e.navire || {}, H = [["Texte appliqué", r.texte]];
      B.push({ titre: (i + 3) + ". " + titreEtape(e, i) });
      if (e.mode === "mer_css") {
        if (e.objet === "engin") { var g = e.engin || {}; H.push(["Objet saisi", "Engin chargé" + (g.designation ? ", " + g.designation : "") + " : " + ou(g.m, "t") + " ; " + ou(g.l, "m") + " x " + ou(g.w, "m") + " x " + ou(g.h, "m") + " ; centre de gravité à " + ou(g.hG, "m")]); }
        H.push(["Navire", (n.nom ? n.nom + ", " : "") + "longueur " + ou(n.L, "m") + ", largeur " + ou(n.B, "m") + ", vitesse " + ou(n.V, "nœuds", 1) + ", GM " + ou(n.GM, "m")], ["Position à bord", (M.NIVEAUX[e.niveau] || "non communiqué") + ", à " + ou(e.position, "") + " L de l'arrière"],
          ["Navigation", lire(e.Hs) === null ? "Sans restriction" : "Zone restreinte, houle de " + ou(e.Hs, "m", 1) + (e.HsSource ? " (" + e.HsSource + ")" : "")]);
      }
      if (e.mode === "mer_ctu") H.push(["Zone de mer", M.CTU_MER[e.zone].libelle]);
      if (e.mode === "rail") H.push(["Acheminement", e.triage === "isole" ? "Wagon isolé avec triage, colis " + (e.fixation === "glisse" ? "libre de glisser en long" : "tenu en long") : "Transport combiné, train bloc ou wagon à amortisseurs à longue course"]);
      if (e.mode === "fleuve" || e.mode === "air") H.push(["Source des valeurs", e.source || "non communiqué"]);
      if (r.coefficients) H.push(["Accélérations retenues", nb(r.coefficients.AV, 2) + " g vers l'avant, " + nb(r.coefficients.AR, 2) + " g vers l'arrière, " + nb(r.coefficients.T, 2) + " g en travers"]);
      if (r.efforts) H.push(["Efforts", "En long " + nb(r.efforts.Fx, 0) + " kN, en travers " + nb(r.efforts.Fy, 0) + " kN, vertical " + nb(r.efforts.Fz, 0) + " kN"]);
      H.push(["Frottement", (e.mode === "fleuve" || e.mode === "air") && !e.frottementCompte ? "Non compté" : ou(e.mu, "") + (e.muSource ? " : " + e.muSource : "")]);
      if (e.tourne && e.objet !== "engin") H.push(["Orientation", "Colis tourné d'un quart de tour"]);
      B.push({ tableau: { largeurs: [27, 73], lignes: H } });
      if (r.saisines.length) {
        var mer = M.MODES[e.mode].famille === "mer", N = { BD: mer ? "bâbord" : "gauche", TB: mer ? "tribord" : "droite", AV: "avant", AR: "arrière" };
        B.push({ soustitre: "Saisines" });
        B.push({ tableau: { entetes: ["Repère", "Nature", "Nb", "Côté", (mer ? "MSL" : "LC") + " (kN)", "Angle vert.", "Angle horiz.", "Relevé"], largeurs: [11, 15, 6, 20, 12, 13, 14, 12], droite: [2, 4, 5, 6], lignes: r.saisines.map(function (s) {
          return [s.repere, { directe: "Directe", couvrante: "Par-dessus", butee: "Butée" }[s.nature], String(s.n), [s.trans, s.longi].filter(Boolean).map(function (x) { return N[x]; }).join(", ") || "-", nb(s.F, 1), s.nature === "butee" ? "-" : nb(s.alpha, 0) + "°", s.nature === "directe" ? nb(s.beta, 0) + "°" : "-", STATUT[s.statut]];
        }) } });
        var ex = r.saisines.filter(function (s) { return s.exclusions.length; });
        ex.forEach(function (s) { B.push({ texte: "Saisine " + s.repere + " : " + s.exclusions.join(" ; ") + ".", petit: true, gauche: true }); });
      }
      if (r.verifs.length) {
        B.push({ soustitre: "Vérifications" });
        B.push({ tableau: { entetes: ["Vérification", "Effort", "Capacité", "Taux", "Résultat"], largeurs: [40, 16, 16, 11, 17], droite: [1, 2, 3], lignes: r.verifs.map(function (v) { return [v.libelle, valeur(v.effort, v.unite), valeur(v.capacite, v.unite), pct(v), etat(v.etat)]; }) } });
      }
      B.push({ texte: M.phrase(r), gras: true });
      var cote = r.initiale.concat(r.compare);
      if (cote.length) {
        B.push({ soustitre: "Autres règles, pour comparer" });
        B.push({ tableau: { entetes: ["Règle", "Texte", "Effort", "Capacité", "Taux"], largeurs: [36, 24, 14, 15, 11], droite: [2, 3, 4], lignes: cote.map(function (v) { return [v.libelle, v.ref, valeur(v.effort, v.unite), valeur(v.capacite, v.unite), pct(v)]; }) } });
      }
      if (r.alertes.length) { B.push({ soustitre: "Réserves" }); r.alertes.forEach(function (a) { B.push({ texte: "• " + a, gauche: true }); }); }
      if (r.journal.length) { B.push({ soustitre: "Détail du calcul" }); r.journal.forEach(function (a) { B.push({ texte: a, petit: true, gauche: true }); }); }
    });
    var k = S.etapes.length + 3;
    if (String(d.observations || "").trim()) { B.push({ titre: k++ + ". Observations" }); d.observations.trim().split(/\n+/).forEach(function (l) { B.push({ texte: l }); }); }
    B.push({ titre: k + ". Portée du calcul" });
    B.push({ texte: "Ce calcul compare des efforts forfaitaires, fixés par les textes cités, à la capacité des saisines relevées. Il suppose le matériel en bon état, les points d'attache du colis et du support au moins aussi résistants que les saisines, et une charge répartie entre elles." });
    B.push({ texte: "Il ne vérifie ni la résistance du plancher ou du pont, ni celle du colis lui-même. Un résultat insuffisant n'établit pas à lui seul la cause d'un dommage." });
    B.push({ signature: [(d.lieu || "Landéda") + ", le " + (dateFr(d.date) || dateFr(aujourdhui())) + ",", "Samy FRAVAL", "Expert maritime indépendant"] });
    return B;
  }
  function note() { return window.DocxLaHune.construire({ titre: "Note de calcul de saisissage", pied: "Note de calcul de saisissage" + (S.dossier.reference ? " " + S.dossier.reference : "") + "   ·   outil Saisissage " + M.VERSION, navires: S.etapes.map(function (e) { return (e.navire || {}).nom || ""; }), blocs: blocsNote() }); }
  function nomFichier(debut, ext) { var b = String(S.dossier.reference || S.colis.designation || "sans-reference").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); return debut + "_" + b + "_" + (S.dossier.date || aujourdhui()) + "." + ext; }
  function telecharger(donnees, type, nom) {
    var u = URL.createObjectURL(new Blob([donnees], { type: type })), a = document.createElement("a");
    a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }

  // --- controle ---------------------------------------------------------------------------------

  function vueControle() {
    var o = window.BancSaisissage.lancer(M, window.CAS_BUREAU_VERITAS), G = [], h = '<h2 class="section">Contrôle du moteur</h2><p class="aide">Le moteur refait ici des calculs publiés par d\'autres. À lancer avant une mission, ou après une mise à jour.</p>';
    o.lignes.forEach(function (l) { if (!G.length || G[G.length - 1].nom !== l.groupe) G.push({ nom: l.groupe, L: [] }); G[G.length - 1].L.push(l); });
    h += '<div class="msg ' + (o.ko ? "bloquant" : "ok") + '"><strong>' + (o.ko ? "Écart détecté : ne pas se servir de l'outil." : "Conforme.") + "</strong> " + o.ok + " essais conformes, " + o.ko + " en échec. Moteur " + ech(M.VERSION) + ".</div>";
    G.forEach(function (g) {
      var ko = g.L.filter(function (l) { return !l.ok; }).length;
      h += '<details class="repli"' + (ko ? " open" : "") + "><summary>" + ech(g.nom) + " : " + (ko ? ko + " en échec" : g.L.length + " conformes") + '</summary><div class="carte plate"><div class="tab-defile"><table class="res"><thead><tr><th>Essai</th><th>Attendu</th><th>Obtenu</th><th></th></tr></thead><tbody>' +
        g.L.map(function (l) { var f = function (x) { return typeof x === "number" ? nb(x, x % 1 ? 1 : 0) : ech(x); }; return "<tr><td>" + ech(l.nom) + "</td><td>" + f(l.attendu) + "</td><td>" + (typeof l.obtenu === "number" ? nb(l.obtenu, 1) : ech(l.obtenu)) + '</td><td><span class="pastille ' + (l.ok ? "ok" : "ko") + '">' + (l.ok ? "conforme" : "écart") + "</span></td></tr>"; }).join("") + "</tbody></table></div></div></details>";
    });
    return h + '<p class="source">Les exemples publiés sont imprimés avec des coefficients arrondis : jusqu\'à 1 % d\'écart est admis. Les 640 valeurs du tableur du Bureau Veritas doivent être retrouvées sans écart.</p>';
  }

  // --- rendu et evenements --------------------------------------------------------------------------

  var VUES = { colis: vueColis, trajet: vueTrajet, resultats: vueResultats, dossier: vueDossier, controle: vueControle };
  function majBandeau() { document.getElementById("ref-dossier").textContent = [S.dossier.reference, S.colis.designation].filter(Boolean).join(" · "); }
  function rendre() {
    if (!VUES[S.vue]) S.vue = "colis";
    var a = document.activeElement, garde = a && a.dataset ? a.dataset.set : null;
    document.getElementById("vue").innerHTML = VUES[S.vue]();
    [].forEach.call(document.getElementById("onglets").children, function (b) { if (b.dataset.vue === S.vue) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    if (S.vue === "trajet") rafraichir();
    if (garde) { var z = document.querySelector('[data-set="' + garde + '"]'); if (z) z.focus({ preventScroll: true }); }
    majBandeau();
    document.getElementById("pied").innerHTML = "Moteur " + ech(M.VERSION) + ". Tout reste sur cet appareil." + (ecritureOk ? "" : " <strong>Enregistrement local impossible : faire une sauvegarde avant de fermer.</strong>");
  }
  function affecter(chemin, v) {
    var p = chemin.split("."), o, k;
    if (p[0] === "sais") {
      o = etape(p[1]).saisines.filter(function (s) { return s.id === p[2]; })[0]; k = p[3];
      if (k === "cote") { var c = o.trans ? o.cT : o.cL; o.trans = o.longi = ""; o.cT = o.cL = ""; if (v === "BD" || v === "TB") { o.trans = v; o.cT = c; } else { o.longi = v; o.cL = c; } return; }
      if (k === "cButee") { if (o.trans) o.cT = v; else o.cL = v; return; }
      if (k === "nature") { if (v === "butee") { o.longi = ""; if (!o.trans) o.trans = "BD"; } if (v === "couvrante") { o.trans = o.longi = ""; } if (v === "directe" && !o.trans && !o.longi) { o.trans = "BD"; o.longi = "AV"; } }
      o[k] = v; return;
    }
    if (p[0] === "etape") {
      o = etape(p[1]); if (p.length === 4) { o = o[p[2]] = o[p[2]] || {}; k = p[3]; } else k = p[2];
      // un frottement choisi dans la liste porte sa valeur : « ... (0,3) »
      if (k === "muSource") { var m = /\((0,\d+|0)\)$/.exec(v); if (m) { o.mu = m[1]; var z = document.querySelector('[data-set="etape.' + p[1] + '.mu"]'); if (z) z.value = m[1]; } }
      o[k] = v; return;
    }
    S[p[0]][p[1]] = v;
  }
  var racine = document.getElementById("vue");
  racine.addEventListener("input", function (ev) {
    var t = ev.target; if (!t.dataset.set || t.type === "checkbox" || t.tagName === "SELECT") return;
    var avant = /\.alpha$/.test(t.dataset.set) ? lireAlpha(t.dataset.set) : null;
    affecter(t.dataset.set, t.value); sauver();
    if (avant !== null && (avant > 60) !== (lireAlpha(t.dataset.set) > 60)) { var pos = t.selectionStart; rendre(); var z = document.querySelector('[data-set="' + t.dataset.set + '"]'); if (z) z.setSelectionRange(pos, pos); return; }
    if (S.vue === "trajet") rafraichir(); else majBandeau();
  });
  function lireAlpha(c) { var p = c.split("."); return M.lire(etape(p[1]).saisines.filter(function (s) { return s.id === p[2]; })[0].alpha) || 0; }
  racine.addEventListener("change", function (ev) {
    var t = ev.target;
    if (t.id === "fichier" && t.files[0]) {
      var f = new FileReader(); f.onload = function () { var e = charger(f.result); message = e ? ["bloquant", e] : ["ok", "Sauvegarde ouverte."]; rendre(); }; f.readAsText(t.files[0]); return;
    }
    if (!t.dataset.set || !(t.type === "checkbox" || t.tagName === "SELECT")) return;
    affecter(t.dataset.set, t.type === "checkbox" ? t.checked : t.value); sauver(); rendre();
  });
  racine.addEventListener("toggle", function (ev) { var k = ev.target.dataset && ev.target.dataset.repli; if (k) { S.ouvertes[k] = ev.target.open; sauver(); } }, true);
  document.getElementById("onglets").addEventListener("click", function (ev) { var b = ev.target.closest("button"); if (b) aller(b.dataset.vue); });
  function aller(v) { S.vue = v; message = null; sauver(); rendre(); window.scrollTo(0, 0); }

  racine.addEventListener("click", function (ev) {
    var b = ev.target.closest("button"); if (!b) return;
    var d = b.dataset, e, q, i;
    if (d.aller) return aller(d.aller);
    if (d.ajout) { e = etapeVide(d.ajout); S.etapes.push(e); S.ouvertes = {}; S.ouvertes[e.id] = true; sauver(); rendre(); q = document.querySelector('[data-repli="' + e.id + '"]'); if (q) q.scrollIntoView({ block: "start" }); return; }
    if (d.saisine) { e = etape(d.saisine); e.saisines.push(saisineVide()); }
    else if (d.copier) { q = d.copier.split("|"); e = etape(q[0]); i = e.saisines.findIndex(function (s) { return s.id === q[1]; }); var n = saisineVide(e.saisines[i]); n.repere = ""; e.saisines.splice(i + 1, 0, n); }
    else if (d.oter) { q = d.oter.split("|"); e = etape(q[0]); e.saisines = e.saisines.filter(function (s) { return s.id !== q[1]; }); }
    else if (d.symetrie) {
      e = etape(d.symetrie); var m = e.saisines[0]; e.saisines = [["BD", "AV"], ["BD", "AR"], ["TB", "AV"], ["TB", "AR"]].map(function (x, k) { var s = saisineVide(m); s.repere = "S" + (k + 1); if (m.trans) s.trans = x[0]; if (m.longi || M.lire(m.beta) > 0) s.longi = x[1]; return s; });
    }
    else if (d.reprendre) { e = etape(d.reprendre); i = S.etapes.indexOf(e); e.saisines = S.etapes[i - 1].saisines.map(function (s) { return saisineVide(s); }); }
    else if (d.monter) { e = etape(d.monter); i = S.etapes.indexOf(e); S.etapes.splice(i, 1); S.etapes.splice(i - 1, 0, e); }
    else if (d.suppr) { if (!window.confirm("Supprimer cette étape et ses saisines ?")) return; S.etapes = S.etapes.filter(function (x) { return x.id !== d.suppr; }); }
    else if (d.nouveau) { if (!window.confirm("Effacer le calcul en cours ? Une sauvegarde déjà enregistrée n'est pas touchée.")) return; S = etatVide(); message = null; }
    else if (d.exemple) exemple();
    else if (d.exporter) { telecharger(JSON.stringify(sauvegarde(), null, 1), "application/json", nomFichier("saisissage", "json")); message = ["ok", "Sauvegarde enregistrée dans les téléchargements."]; }
    else if (d.ouvrir) { document.getElementById("fichier").click(); return; }
    else if (d.word) { telecharger(note(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document", nomFichier("Note_calcul_saisissage", "docx")); message = ["ok", "Note enregistrée dans les téléchargements."]; }
    else return;
    sauver(); rendre();
  });

  // Cuve fictive de l'ERP (TR-01), huit saisines de 20 t, les memes partout.
  function exemple() {
    var L = function () { return [["BD", "AV"], ["BD", "AR"], ["TB", "AV"], ["TB", "AR"]].map(function (x, k) { return { id: id(), repere: "S" + (k + 1), nature: "directe", n: "2", type: "chaine", origine: "marquee", capacite: "196,2", trans: x[0], longi: x[1], alpha: "45", beta: "45", cT: "2", cL: "2", statut: "mesure" }; }); };
    var N = { nom: "TEST ALIZÉ", L: "120", B: "20", V: "15", GM: "1,4" };
    S = etatVide(); S.vue = "resultats"; S.dossier.reference = "EXEMPLE FICTIF"; S.dossier.affaire = "Cuve d'essai, trajet complet";
    S.colis = { designation: "Cuve TR-01 (fictive)", marques: "TR-01", m: "142,5", l: "8,4", w: "3,1", h: "4,25", hG: "1,9", bAV: "4,2", bAR: "4,2", bBD: "1,55", bTB: "1,55", source: "Plan de levage fictif" };
    S.etapes = [
      { mode: "route", nom: "usine à terminal ferroviaire", mu: "0,6", muSource: "Caoutchouc, surfaces propres (0,6)" },
      { mode: "rail", nom: "terminal à port fluvial", triage: "bloc", fixation: "tenu", mu: "0,6", muSource: "Caoutchouc, surfaces propres (0,6)" },
      { mode: "fleuve", nom: "port fluvial à port maritime", cAV: "0,1", cAR: "0,1", cT: "0,1", cZ: "1", source: "Note de calcul fictive du 01/12/2026" },
      { mode: "mer_css", nom: "traversée, en entrepont", objet: "colis", navire: N, niveau: "tween_deck", position: "0,7", mu: "0,3", muSource: "Acier sur bois, ou acier sur caoutchouc (0,3)" },
      { mode: "mer_css", nom: "variante en pontée", objet: "colis", navire: JSON.parse(JSON.stringify(N)), niveau: "deck_low", position: "0,7", mu: "0,3", muSource: "Acier sur bois, ou acier sur caoutchouc (0,3)" }
    ].map(function (e) { e.id = id(); e.saisines = L(); return e; });
  }

  window.AppSaisissage = { note: note, blocsNote: blocsNote, sauvegarde: sauvegarde, charger: charger, etat: function () { return S; }, rendre: rendre };
  rendre();
})();
