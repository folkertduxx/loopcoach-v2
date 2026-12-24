# Loopcoach 2
- Overleg elke wijziging eerst met de gebruiker, in korte punten in het Nederlands, zonder em dashes. Pas daarna bouwen en pushen naar `main` (GitHub Pages).
- Draai `node tests/test.js` en bekijk de app op telefoonformaat (390 px) voor je pusht. Verhoog `?v=` in `index.html`.
- Bestanden zijn gewone scripts met gedeelde namen. Gebruik geen namen die `window` al heeft (zoals `status`).
- Nooit naar de kalender schrijven zonder `S.write` (na de overstap) en `D.ok` (alle data vers).
- Fietsritten gaan nooit naar de kalender of het horloge. Geen kaart in het detailscherm.
- `widget/maak.js` draait op GitHub met de code uit `js/`: hij leest alleen (geen POST, PUT of DELETE) en zet nooit hartslag, naam of andere gegevens in `widget.json` of het logboek, want die zijn openbaar. De widget rekent op de namen van de velden.
- Uitvoering kijkt nooit naar hartslag; hartslag hoort bij Inspanning.
- Stijl Glas: glas alleen voor wat zweeft (menu, status, ronde knoppen), tekst en cijfers op een effen vlak. Geel is snel, groen is gedaan of goed, blauw is rustig. De baan bovenaan toont altijd iets echts: stappen, kilometers, score, weken of vakantiedagen.
- Zet `apple-mobile-web-app-status-bar-style` niet terug: iOS 26 legt dan een waas over de bovenkant. De statusbalk krijgt zijn kleur van `.tint`.
