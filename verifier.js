// Controle avant mise en ligne : node verifier.js [dossier]
// Meme version partout, liste du mode sans reseau complete, aucune ressource distante, rien d'interne dans un depot public.
var fs = require("fs"), path = require("path"), D = path.resolve(process.argv[2] || __dirname), fautes = [];
function lire(f) { return fs.readFileSync(path.join(D, f), "utf8"); }
function liste(d) { return fs.readdirSync(path.join(D, d), { withFileTypes: true }).reduce(function (a, e) { var p = d ? d + "/" + e.name : e.name; return e.name === ".git" || e.name === "node_modules" || e.name === ".DS_Store" ? a : a.concat(e.isDirectory() ? liste(p) : [p]); }, []); }
var tous = liste(""), sw = lire("sw.js"), html = lire("index.html");
var ve = (lire("engine.js").match(/var VERSION = "([\d.]+)"/) || [])[1], vs = (sw.match(/var VERSION = "([\d.]+)"/) || [])[1];
if (!ve || ve !== vs) fautes.push("version : engine.js " + ve + ", sw.js " + vs);
if (!/n\.indexOf\("lahune-saisissage-"\) === 0\) return caches\.delete/.test(sw)) fautes.push("sw.js : efface d'autres caches que les siens");
var cache = ((sw.match(/var FICHIERS = \[([\s\S]*?)\]/) || [])[1] || "").match(/"\.\/[^"]*"/g) || [];
cache = cache.map(function (x) { return x.slice(3, -1); }).filter(Boolean);
cache.forEach(function (f) { if (tous.indexOf(f) < 0) fautes.push("sw.js : " + f + " absent du dossier"); });
var appeles = (html.match(/(?:src|href)="([^"]+)"/g) || []).map(function (x) { return x.replace(/^.*?"|"$/g, ""); }).concat(JSON.parse(lire("manifest.webmanifest")).icons.map(function (i) { return i.src; }));
appeles.forEach(function (f) { if (/^(https?:)?\/\//.test(f)) fautes.push("index.html : ressource distante " + f); else if (cache.indexOf(f) < 0) fautes.push("sw.js : " + f + " appelé mais absent de la liste"); });
["index.html", "manifest.webmanifest"].forEach(function (f) { if (cache.indexOf(f) < 0) fautes.push("sw.js : " + f + " absent de la liste"); });
var NOMS = /^https?:\/\/(schemas\.openxmlformats\.org|purl\.org\/dc|www\.w3\.org)\//;
var INTERNE = [/\bDS-\d{3}\b/, /\bE\d{3}[a-z]?\b(?![+-]?\d)/, /\bSRC-\d{4}\b/, /\/Users\//, /lhune-import/, /\bLH\W20\d\d\W[A-Z]\W0*[1-9]/, /gith?p_|eyJ[A-Za-z0-9_-]{10}/];
tous.filter(function (f) { return /\.(js|html|css|md|webmanifest|yml)$/.test(f) && f !== "verifier.js"; }).forEach(function (f) {
  lire(f).split("\n").forEach(function (l, i) {
    l = l.replace(/[A-Za-z0-9+\/]{200,}={0,2}/g, "");
    if (/\.(js|html|css)$/.test(f)) (l.match(/https?:\/\/[^\s"'<>)]+/g) || []).forEach(function (u) { if (!NOMS.test(u)) fautes.push(f + ":" + (i + 1) + " : adresse " + u); });
    INTERNE.forEach(function (r) { var m = l.match(r); if (m) fautes.push(f + ":" + (i + 1) + " : mention interne " + m[0]); });
  });
});
fautes.forEach(function (x) { console.log("  KO  " + x); });
console.log(fautes.length ? fautes.length + " défaut(s)" : "conforme : version " + ve + ", " + tous.length + " fichiers lus, " + cache.length + " disponibles sans réseau");
process.exit(fautes.length ? 1 : 0);
