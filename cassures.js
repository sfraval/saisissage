// La preuve d'un controle est le defaut qu'il voit. Une erreur volontaire a la fois dans le moteur ; les bancs doivent echouer.
var fs = require("fs"), cp = require("child_process"), os = require("os"), path = require("path");
var src = fs.readFileSync(__dirname + "/engine.js", "utf8"), vues = 0, ratees = [];
var C = [
  ["glissement en long d'avril (min de CS.f et 0,5.CS)", "s.n * s.CSi * s.f * (s.beta === 90 ? 1 : 0.5)", "s.n * Math.min(s.CSi * s.f, 0.5 * s.CSi)"],
  ["coefficient 1,5 pris pour 1,35", "s.CSa = s.F / 1.35", "s.CSa = s.F / 1.5"],
  ["cosinus et sinus de l'angle horizontal inversés en travers", "mu * sin(s.alpha) + cos(s.alpha) * cos(s.beta);", "mu * sin(s.alpha) + cos(s.alpha) * sin(s.beta);"],
  ["bord de la saisine inversé", 'var OPPOSE = { AV: "AR", AR: "AV", BD: "TB", TB: "BD" }', 'var OPPOSE = { AV: "AR", AR: "AV", BD: "BD", TB: "TB" }'],
  ["avant et arrière inversés", 'var OPPOSE = { AV: "AR", AR: "AV",', 'var OPPOSE = { AV: "AV", AR: "AR",'],
  ["poids non réduit en long", "o.P - fz * Fz)", "o.P)"],
  ["règle de 2003 (Fz entière)", "o.P - fz * Fz)", "o.P - Fz)"],
  ["0,9 oublié au basculement", "cap += 0.9 * s.n", "cap += s.n"],
  ["précaution 45 degrés oubliée", "if (s.alpha < 45 && s.beta > 45)", "if (false)"],
  ["angle horizontal de plus de 30 degrés compté à la première méthode", "if (s.beta <= 30) capI", "capI"],
  ["correction B/GM oubliée", "* k1 * k2 * fR, az", "* k1 * fR, az"],
  ["réduction de houle fausse", "Math.pow(Hs - 13, 2) / 240", "Math.pow(Hs - 12, 2) / 240"],
  ["valeur du tableau 2 fausse", "[5.9, 5.6, 5.5, 5.4, 5.4, 5.5, 5.6, 5.9, 6.2]", "[5.9, 5.6, 5.5, 5.4, 5.4, 5.5, 5.9, 5.9, 6.2]"],
  ["vent compté en triple", "vT = aire(\"ventTrav\", o.l * o.h) * fR", "vT = aire(\"ventTrav\", 3 * o.l * o.h) * fR"],
  ["paquets de mer sur toute la hauteur", "Math.min(o.h, 2)", "o.h"],
  ["saisine raide comptée d'office", "if (s.pretTenue && s.preuve)", "if (true)"],
  ["prétension sans preuve acceptée", "if (s.pretTenue && s.preuve)", "if (s.pretTenue)"],
  ["saisine par-dessus comptée en mer", 's.compteGliss = false; s.exclusions.push("passe par-dessus', 's.compteGliss = true; s.retient = ["TB"]; s.fy = 1; s.exclusions.push("passe par-dessus'],
  ["inertie d'un grand colis oubliée", "M: k * J, txt", "M: 0, txt"],
  ["fz du basculement en long pris sur le frottement", "interp(o.b[D] / o.hG, FZ_BA[0], FZ_BA[1])", "interp(0.1, FZ_BA[0], FZ_BA[1])"],
  ["limite de 50 m oubliée", "if (L < 50 || L > 300)", "if (L > 300)"], ["limite de 300 m oubliée", "if (L < 50 || L > 300)", "if (L < 50)"],
  ["limite B/GM oubliée", "if (B / GM < 3)", "if (false)"], ["limite de houle oubliée", "else if (Hs > 12)", "else if (false)"],
  ["route : 0,8 g vers l'avant oublié", "var c = { AV: 0.8,", "var c = { AV: 0.5,"],
  ["route : 1,25 pris partout pour 1,1", "? 1.25 : 1.1;", "? 1.1 : 1.1;"],
  ["route : frottement entier avec saisines directes", "T2 += s.n * s.F * (0.75 * mu", "T2 += s.n * s.F * (mu"],
  ["route : une seule branche des couvrantes", "T1 += s.n * 2 * mu", "T1 += s.n * mu"],
  ["route : 0,6 g oublié au basculement", "opt.lateral6 ? 0.6 : ch, \"demi\"", "ch, \"demi\""],
  ["route : basculement déclaré suffisant sans formule", 'q.etat = "non_determine";\n        q.motif = "le colis bascule', 'q.etat = "suffisant";\n        q.motif = "le colis bascule'],
  ["rail : 4 g oublié", "isole && !glisse ? 4 : 1", "isole && !glisse ? 1 : 1"],
  ["rail : 0,3 g vertical oublié", "zL: 0.7, zT: 0.7", "zL: 1, zT: 1"],
  ["rail : rupture demandée fausse", "isole ? 32 : 10", "isole ? 10 : 10"], ["rail : seuil de basculement faux", "(isole ? 0.7 : 0.6)", "(isole ? 0.7 : 0.7)"],
  ["fleuve et avion : source non exigée", "trim().length < 4", "trim().length < 0"], ["avion : valeur vers le haut non exigée", 'else if (e.mode === "air")', "else if (false)"],
  ["colis tourné ignoré", "etape.tourne)", "false)"], ["nombre illisible lu quand même", "if (!/^[-+]?(\\d+\\.?\\d*|\\.\\d+)$/.test(s)) return null;", "if (isNaN(parseFloat(s))) return null;"],
  ["égalité exacte laissée à l'arrondi", "effort * (1 - 1e-9)", "effort"],
  ["sangle par-dessus : bras pris au centre de gravité", "T * bras / 1.1", "T * o.b[D] / 1.1"],
  ["bras manquant d'une saisine écartée, en travers", "if (s.alpha < 45 && s.beta > 45) {", "if (s.cT !== null && s.alpha < 45 && s.beta > 45) {"],
  ["bras manquant d'une saisine écartée, en long", "if (s.alpha < 45 && s.beta < 45) {", "if (s.cL !== null && s.alpha < 45 && s.beta < 45) {"],
  ["bras de stabilité trop grand non signalé", "o.b", "o.b"], ["seconde attache non signalée", "if (surEngin.length && !engin", "if (false && !engin"]
];
C.forEach(function (c) {
  if (c[1] === "o.b") c = [c[0], "if (b.BD + b.TB > o.w * 1.01)", "if (false)"];
  if (src.split(c[1]).length < 2) { ratees.push("REPÈRE ABSENT : " + c[0]); return; }
  var f = path.join(os.tmpdir(), "moteur_casse.js"); fs.writeFileSync(f, src.split(c[1]).join(c[2]));
  var x = cp.spawnSync("node", [__dirname + "/run-node.js"], { env: Object.assign({}, process.env, { MOTEUR: f, COURT: "1" }) });
  if (x.status === 1 && /en échec/.test(String(x.stdout))) vues++; else ratees.push(c[0]);
});
console.log(vues + " erreurs volontaires vues sur " + C.length); ratees.forEach(function (r) { console.log("  NON VUE : " + r); });
process.exit(ratees.length ? 1 : 0);
