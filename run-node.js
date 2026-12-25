// Bancs d'essai en ligne de commande : node run-node.js
var M = require(process.env.MOTEUR || "./engine.js"), BV = require("./banc-bv.js"), B = require("./bench.js");
var o = B.lancer(M, BV), g = "";
o.lignes.forEach(function (l) { if (l.groupe !== g) { g = l.groupe; if (!process.env.COURT) console.log("\n" + g); } if (!l.ok || !process.env.COURT) console.log((l.ok ? "  ok  " : "  KO  ") + l.nom + " : attendu " + l.attendu + ", obtenu " + (typeof l.obtenu === "number" ? Math.round(l.obtenu * 1000) / 1000 : l.obtenu)); });
console.log("\n" + o.ok + " conformes, " + o.ko + " en échec"); process.exit(o.ko ? 1 : 0);
