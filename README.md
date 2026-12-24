# Loopcoach 2

Eigen hardloopcoach als webapp, met data van een Garmin-horloge via intervals.icu. Live op https://folkertduxx.github.io/loopcoach-v2/

De eerste versie staat in de repository `loopcoach`.

## Opbouw
Geen bouwstap: `index.html` laadt de bestanden in `js/` op volgorde.

| Bestand | Wat |
|---|---|
| 01-basis | hulpjes, instellingen, overnemen uit versie 1 |
| 02-data | intervals.icu, opslag op de telefoon, data per run |
| 03-fit | rondes en stappen uit het originele Garmin-bestand |
| 04-tempo | VDOT, zones, zones die meegroeien |
| 05-training | trainingen bouwen, als tekst versturen en teruglezen |
| 06-status | status 0-100 |
| 07-plan | blokken, doelen, vakantie, versturen, vergelijken |
| 08-analyse | uitvoering en inspanning |
| 09-fiets | gymfiets |
| 10-scherm, 11-detail, 12-uitleg | schermen |
| 13-bediening | knoppen, instellingen, opstarten |
| 14-demo | voorbeelddata |
| 15-baan | de atletiekbaan bovenaan: training, score of doel als rondje |

De stijl staat in `css/app.css` (stijl Glas), het lettertype Onest in `font/` (vrije licentie).

## Wijzigen
1. `node tests/test.js` moet slagen.
2. Verhoog het nummer achter `?v=` in `index.html`, anders gebruikt de telefoon oude bestanden.
3. De API key staat alleen op de telefoon, nooit in de code.
