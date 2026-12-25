// =============================================================================
// LA HUNE - Generateur .docx sans dependance, a la charte unique de LA HUNE
// =============================================================================
// L'ecriture de l'archive est celle de l'outil de pesee. La forme suit
// charte_documents.py : bandeau du certificat, filets horizontaux, texte 10 pt,
// tableaux 9 pt, logo en premiere page seulement, signature sur trois lignes.
// =============================================================================

(function (global) {
  "use strict";

  // --- CRC-32, exige par l'en-tete ZIP ------------------------------------
  var TABLE_CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(octets) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < octets.length; i++) {
      c = TABLE_CRC[(c ^ octets[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8(texte) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(texte);
    // repli pour environnements anciens
    var s = unescape(encodeURIComponent(texte));
    var a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }

  // --- ecriture de l'archive ----------------------------------------------

  function ecrireZip(entrees) {
    var blocs = [], central = [], offset = 0;

    function u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
    function u32(v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }

    // horodatage MS-DOS
    var d = new Date();
    var heureDos = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() / 2) & 31);
    var dateDos = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);

    entrees.forEach(function (e) {
      var nom = utf8(e.nom);
      var data = typeof e.contenu === "string" ? utf8(e.contenu) : e.contenu;
      var crc = crc32(data);

      var local = [].concat(
        u32(0x04034B50),          // signature d'en-tete local
        u16(20),                  // version requise
        u16(0x0800),              // drapeau : nom de fichier en UTF-8
        u16(0),                   // methode 0 : stocke, sans compression
        u16(heureDos), u16(dateDos),
        u32(crc), u32(data.length), u32(data.length),
        u16(nom.length), u16(0)
      );
      blocs.push(new Uint8Array(local), nom, data);

      central.push([].concat(
        u32(0x02014B50),          // signature d'entree centrale
        u16(20), u16(20), u16(0x0800), u16(0),
        u16(heureDos), u16(dateDos),
        u32(crc), u32(data.length), u32(data.length),
        u16(nom.length), u16(0), u16(0),
        u16(0), u16(0), u32(0),
        u32(offset)
      ).concat(Array.from(nom)));

      offset += local.length + nom.length + data.length;
    });

    var debutCentral = offset, tailleCentral = 0;
    central.forEach(function (c) { tailleCentral += c.length; blocs.push(new Uint8Array(c)); });

    blocs.push(new Uint8Array([].concat(
      u32(0x06054B50), u16(0), u16(0),
      u16(entrees.length), u16(entrees.length),
      u32(tailleCentral), u32(debutCentral), u16(0)
    )));

    var total = blocs.reduce(function (n, b) { return n + b.length; }, 0);
    var sortie = new Uint8Array(total), p = 0;
    blocs.forEach(function (b) { sortie.set(b, p); p += b.length; });
    return sortie;
  }

  // --- echappement XML ----------------------------------------------------

  function esc(v) {
    if (v === null || v === undefined) return "";
    return String(v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&apos;")
      // caracteres de controle interdits en XML 1.0
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  }

  // --- charte -----------------------------------------------------------------

  var NAVY = "415079", TERRACOTTA = "D36415", GRIS = "8A8A8A", FOND = "F7F8FB", FILET = "E2E5EC", ACIER = "A9B4C8", ALERTE = "C00000";
  var LARGEUR = 9026;
  var LOGO = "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";
  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

  // espaces insecables de la typographie francaise
  function typo(t) {
    return String(t === null || t === undefined ? "" : t)
      .replace(/ ([:;!?»%])/g, "\u00A0$1").replace(/« /g, "«\u00A0")
      .replace(/(\d) (kN\.m|kN|t|m²|m|g|degrés|nœuds)(?![\wàâéèêîôûç])/g, "$1\u00A0$2").replace(/n° (\d)/g, "n°\u00A0$1").replace(/§ (\d)/g, "§\u00A0$1");
  }
  // Noms de navires en italique dans le texte et les tableaux, jamais dans les titres (charte).
  var NOMS = [];
  function run(texte, o) {
    o = o || {};
    if (!o.couleur && !o.italique && NOMS.length) {
      var s = String(texte === null || texte === undefined ? "" : texte), n = NOMS.filter(function (x) { return s.indexOf(x) >= 0; })[0];
      if (n) {
        var i = s.indexOf(n), avant = s.slice(0, i), suite = s.slice(i + n.length);
        return (avant ? run(avant, o) : "") + run(n, Object.assign({}, o, { italique: true })) + (suite ? run(suite, o) : "");
      }
    }
    var p = (o.gras ? "<w:b/>" : "") + (o.italique ? "<w:i/>" : "") + (o.couleur ? '<w:color w:val="' + o.couleur + '"/>' : "") +
      (o.espacement ? '<w:spacing w:val="' + o.espacement + '"/>' : "") + '<w:sz w:val="' + (o.taille || 20) + '"/><w:szCs w:val="' + (o.taille || 20) + '"/>';
    return "<w:r><w:rPr>" + p + '</w:rPr><w:t xml:space="preserve">' + esc(typo(texte)) + "</w:t></w:r>";
  }
  function para(contenu, o) {
    o = o || {};
    return "<w:p><w:pPr>" + (o.solidaire ? "<w:keepNext/>" : "") + (o.lignes ? "<w:keepLines/>" : "") +
      (o.bordure ? '<w:pBdr><w:' + o.bordure[0] + ' w:val="single" w:sz="' + o.bordure[1] + '" w:space="' + o.bordure[2] + '" w:color="' + o.bordure[3] + '"/></w:pBdr>' : "") +
      '<w:spacing w:before="' + (o.avant || 0) + '" w:after="' + (o.apres || 0) + '"' + (o.ligne ? ' w:line="' + o.ligne + '" w:lineRule="atLeast"' : "") + "/>" +
      (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : "") + "</w:pPr>" + contenu + "</w:p>";
  }
  function bords(o) {
    return ["top", "left", "bottom", "right", "insideH", "insideV"].map(function (c) {
      return o[c] ? '<w:' + c + ' w:val="single" w:sz="' + o[c][0] + '" w:space="0" w:color="' + o[c][1] + '"/>' : '<w:' + c + ' w:val="nil"/>';
    }).join("");
  }
  function marges(h, g) { return '<w:tcMar><w:top w:w="' + h + '" w:type="dxa"/><w:left w:w="' + g + '" w:type="dxa"/><w:bottom w:w="' + h + '" w:type="dxa"/><w:right w:w="' + g + '" w:type="dxa"/></w:tcMar>'; }
  function table(largeurs, bordures, lignes) {
    return '<w:tbl><w:tblPr><w:tblW w:w="' + largeurs.reduce(function (a, b) { return a + b; }, 0) + '" w:type="dxa"/><w:tblBorders>' + bords(bordures) + '</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' +
      largeurs.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join("") + "</w:tblGrid>" + lignes + "</w:tbl>";
  }
  function cell(w, contenu, fond, h, g) {
    return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (fond ? '<w:shd w:val="clear" w:color="auto" w:fill="' + fond + '"/>' : "") + marges(h, g) + "</w:tcPr>" + contenu + "</w:tc>";
  }

  function bandeau(o) {
    var a = Math.round(LARGEUR * 0.6), b = LARGEUR - a;
    return table([a, b], {}, "<w:tr>" +
      cell(a, para(run(o.titre, { gras: true, couleur: NAVY, espacement: 18, taille: 22 })) + para(run(o.nature, { couleur: GRIS, taille: 19 }), { avant: 60 }), FOND, 200, 200) +
      cell(b, (o.droite || []).map(function (x, i) { return para(run(x, { gras: i === 0, couleur: i === 0 ? NAVY : null, taille: 19 }), { jc: "right", apres: 40 }); }).join(""), FOND, 200, 200) + "</w:tr>");
  }
  function titre(t) { return para(run(t, { gras: true, couleur: NAVY, taille: 22 }), { solidaire: true, avant: 320, apres: 140, bordure: ["bottom", 6, 4, NAVY] }); }
  function soustitre(t) { return para(run(t, { gras: true, couleur: NAVY, taille: 20 }), { solidaire: true, avant: 180, apres: 80 }); }
  function texte(t, o) { o = o || {}; return para(run(t, { taille: o.petit ? 18 : 20, gras: o.gras, couleur: o.couleur }), { apres: o.petit ? 50 : 100, avant: o.avant || 0, ligne: o.petit ? 240 : 280, jc: o.gauche ? "left" : "both", solidaire: o.solidaire, lignes: o.petit }); }

  // { entetes, lignes, largeurs (parts), droite: [colonnes a droite] } ; une cellule peut etre { t, gras, couleur }
  function tableau(b) {
    var somme = b.largeurs.reduce(function (x, y) { return x + y; }, 0), W = b.largeurs.map(function (x) { return Math.floor(x * LARGEUR / somme); });
    W[0] += LARGEUR - W.reduce(function (x, y) { return x + y; }, 0);
    var droite = b.droite || [], fin = [4, FILET], x = "";
    if (b.entetes) x += "<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>" + b.entetes.map(function (e, i) {
      return cell(W[i], para(run(e, { gras: true, couleur: NAVY, taille: 18 }), { jc: droite.indexOf(i) >= 0 ? "right" : "left", solidaire: true }), null, 60, 90);
    }).join("") + "</w:tr>";
    b.lignes.forEach(function (l, k) {
      var lie = b.lignes.length <= 10 && k < b.lignes.length - 1;   // un petit tableau ne se coupe pas
      x += "<w:tr><w:trPr><w:cantSplit/></w:trPr>" + l.map(function (c, i) {
        var o = c && typeof c === "object" ? c : { t: c }, lib = !b.entetes && i === 0;
        return cell(W[i], para(run(o.t, { taille: 18, gras: o.gras || lib, couleur: o.couleur || (lib ? NAVY : null) }), { jc: droite.indexOf(i) >= 0 ? "right" : "left", solidaire: lie }), lib ? FOND : null, 60, 90);
      }).join("") + "</w:tr>";
    });
    return table(W, { top: fin, bottom: fin, insideH: fin }, x) + para("", { apres: 80 });
  }
  function encadre(t) {
    var fin = [4, FILET];
    return table([LARGEUR], { top: fin, bottom: fin, right: fin, left: [12, TERRACOTTA] }, "<w:tr><w:trPr><w:cantSplit/></w:trPr>" + cell(LARGEUR, (Array.isArray(t) ? t : [t]).map(function (l, i) { return para(run(l, { taille: 19, gras: i === 0 && Array.isArray(t) }), { apres: 40 }); }).join(""), FOND, 100, 140) + "</w:tr>") + para("", { apres: 80 });
  }
  function signature(l) {
    return para(run(l[0], {}), { avant: 300, apres: 60, solidaire: true }) + para(run(l[1], { gras: true, couleur: NAVY }), { solidaire: true }) + para(run(l[2], {}));
  }

  // --- parties de l'archive ------------------------------------------------------

  var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  function champ(c) {
    var p = '<w:rPr><w:color w:val="' + GRIS + '"/><w:sz w:val="14"/><w:szCs w:val="14"/></w:rPr>';
    return "<w:r>" + p + '<w:fldChar w:fldCharType="begin"/></w:r><w:r>' + p + "<w:instrText>" + c + "</w:instrText></w:r><w:r>" + p + '<w:fldChar w:fldCharType="separate"/></w:r><w:r>' + p + '<w:t>1</w:t></w:r><w:r>' + p + '<w:fldChar w:fldCharType="end"/></w:r>';
  }
  function pied(t) {
    return X + "<w:ftr " + NS + ">" + para("", { apres: 40, bordure: ["top", 4, 0, ACIER] }) +
      para(run("LA HUNE - SASU - 100 041 318 R.C.S. Brest - 175 Keravel - 29870 Landéda - lahune.org", { couleur: GRIS, taille: 14 })) +
      para(run(t + "   ·   ", { couleur: GRIS, taille: 14 }) + champ("PAGE") + run(" / ", { couleur: GRIS, taille: 14 }) + champ("NUMPAGES"), { jc: "right" }) + "</w:ftr>";
  }
  function enteteLogo() {
    return X + "<w:hdr " + NS + ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:p><w:pPr><w:spacing w:after="325"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="1466850" cy="495300"/><wp:docPr id="1" name="Logo LA HUNE" descr="Logo LA HUNE"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="logo.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1466850" cy="495300"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p></w:hdr>';
  }
  function enteteSuite() {
    return X + "<w:hdr " + NS + ">" + para(run("LA HUNE", { gras: true, couleur: NAVY, espacement: 20, taille: 17 }) + run("   ·   Cabinet d'expertise maritime indépendant", { couleur: GRIS, taille: 17 }), { apres: 220, bordure: ["bottom", 4, 6, FILET] }) + "</w:hdr>";
  }
  function styles() {
    return X + "<w:styles " + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="TT Norms Pro" w:eastAsia="TT Norms Pro" w:hAnsi="TT Norms Pro" w:cs="TT Norms Pro"/><w:color w:val="000000"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
  }
  function rels(l) {
    return X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + l.map(function (r, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + r[0] + '" Target="' + r[1] + '"/>'; }).join("") + "</Relationships>";
  }
  var RO = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/", CT = "application/vnd.openxmlformats-officedocument.wordprocessingml.";

  // blocs : { bandeau } { titre } { soustitre } { texte, petit, gauche } { tableau } { encadre } { signature } { saut }
  function construire(o) {
    var corps = "";
    NOMS = (o.navires || []).filter(function (x) { return String(x).trim().length > 2; });
    (o.blocs || []).forEach(function (b) {
      if (b.bandeau) corps += bandeau(b.bandeau);
      else if (b.titre) corps += titre(b.titre);
      else if (b.soustitre) corps += soustitre(b.soustitre);
      else if (b.texte) corps += texte(b.texte, b);
      else if (b.tableau) corps += tableau(b.tableau);
      else if (b.encadre) corps += encadre(b.encadre);
      else if (b.signature) corps += signature(b.signature);
    });
    var doc = X + "<w:document " + NS + "><w:body>" + corps + '<w:sectPr><w:headerReference w:type="first" r:id="rId2"/><w:headerReference w:type="default" r:id="rId3"/><w:footerReference w:type="first" r:id="rId4"/><w:footerReference w:type="default" r:id="rId4"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1298" w:right="1440" w:bottom="1298" w:left="1440" w:header="567" w:footer="500" w:gutter="0"/><w:titlePg/></w:sectPr></w:body></w:document>';
    var iso = new Date().toISOString().replace(/\.\d+Z$/, "Z"), bin = atob(LOGO), png = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) png[i] = bin.charCodeAt(i);
    return ecrireZip([
      { nom: "[Content_Types].xml", contenu: X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="' + CT + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + CT + 'styles+xml"/><Override PartName="/word/header1.xml" ContentType="' + CT + 'header+xml"/><Override PartName="/word/header2.xml" ContentType="' + CT + 'header+xml"/><Override PartName="/word/footer1.xml" ContentType="' + CT + 'footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
      { nom: "_rels/.rels", contenu: rels([[RO + "officeDocument", "word/document.xml"], ["http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml"]]) },
      { nom: "word/document.xml", contenu: doc },
      { nom: "word/_rels/document.xml.rels", contenu: rels([[RO + "styles", "styles.xml"], [RO + "header", "header1.xml"], [RO + "header", "header2.xml"], [RO + "footer", "footer1.xml"]]) },
      { nom: "word/styles.xml", contenu: styles() }, { nom: "word/header1.xml", contenu: enteteLogo() }, { nom: "word/header2.xml", contenu: enteteSuite() }, { nom: "word/footer1.xml", contenu: pied(o.pied || "") },
      { nom: "word/_rels/header1.xml.rels", contenu: rels([[RO + "image", "media/logo.png"]]) }, { nom: "word/media/logo.png", contenu: png },
      { nom: "docProps/core.xml", contenu: X + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + esc(o.titre || "") + "</dc:title><dc:creator>LA HUNE</dc:creator><cp:lastModifiedBy>LA HUNE</cp:lastModifiedBy><dcterms:created xsi:type=\"dcterms:W3CDTF\">" + iso + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + iso + "</dcterms:modified></cp:coreProperties>" }
    ]);
  }

  global.DocxLaHune = { version: "2.0.0", construire: construire, ALERTE: ALERTE, NAVY: NAVY };
  if (typeof module !== "undefined" && module.exports) module.exports = global.DocxLaHune;
})(typeof window !== "undefined" ? window : globalThis);
