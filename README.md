# LA HUNE - Saisissage

Calcul du saisissage d'un colis sur tout son trajet : route, rail, fleuve, mer, avion. Chaque étape est jugée avec son propre texte, et l'outil dit la plus sévère. Page unique, sans dépendance, utilisable sans réseau ; les données restent sur l'appareil.

## Fichiers
- `engine.js` : le calcul, sans affichage.
- `bench.js`, `banc-bv.js` : bancs d'essai (circulaire MSC.1/Circ.1623, tableur du Bureau Veritas, Japan P&I Club, LashCon du DNV, guide européen, UIC).
- `app.js`, `style.css`, `index.html` : l'écran. `docx.js` : la note Word. `sw.js` : le mode sans réseau.

## Contrôles
- `node run-node.js` : bancs d'essai.
- `node cassures.js` : erreurs volontaires, que les bancs doivent voir.
- `node verifier.js` : version, fichiers du mode sans réseau, aucune ressource distante, rien d'interne.

Ces trois contrôles tournent à chaque dépôt (`.github/workflows/validation.yml`) : si un seul échoue, rien n'est mis en ligne.

À chaque nouvelle version, changer le numéro dans `engine.js` et dans `sw.js`.

## Limites
- Navire de 50 à 300 m, B/GM d'au moins 3, houle de 12 m au plus en zone restreinte : hors de là, aucun résultat.
- Fleuve et avion : valeurs saisies avec leur source ; sans source, aucun résultat.
- À terre, basculement retenu par des saisines directes : « non déterminé » (norme EN 12195-1, payante).
- Conteneurs sur porte-conteneurs, résistance du plancher et du colis : non traités.
