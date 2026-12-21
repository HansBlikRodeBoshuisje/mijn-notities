# Mijn Notities

Een kleine PWA voor korte notities, zonder account, synchronisatie, advertenties of tracking.

## Gebruik op Android

Publiceer de statische bestanden via GitHub Pages (bron: main, /root). Open de Pages-URL in Chrome, laat de app één keer volledig laden en kies **Installeren** of **Toevoegen aan startscherm**. Wacht tot onderaan “Offline beschikbaar” staat. Daarna is de app ook in vliegtuigstand te gebruiken.

## Functionaliteit

- Nieuwe notitie met één tik, automatische opslag bij elke wijziging.
- Zoek op tekst, inclusief tekst in de rest van de notitie.
- Vastzetten, losmaken, verwijderen en verwijderen binnen acht seconden ongedaan maken.
- Opnieuw openen zonder account; licht en donker thema volgens het toestel.

## Privacy

Notitie-inhoud wordt alleen opgeslagen in localStorage onder de app-eigen sleutel `nl.hansblik.mijn-notities.v1`. De app maakt geen gebruik van een backend, analytics, synchronisatie of externe assets. Een Content Security Policy blokkeert netwerkverbindingen vanuit de pagina; alleen de statische appbestanden worden vanuit de eigen origin geladen. Het installeren en automatisch controleren op een app-update vereist soms GitHub-verkeer; daarbij wordt geen notitie-inhoud meegestuurd.

Let op: GitHub Pages-projecten onder dezelfde account delen doorgaans dezelfde browser-origin. Een andere app op diezelfde origin kan technisch ook browseropslag lezen. De opslag is daarom niet geschikt voor gevoelige of langdurig te bewaren informatie. Browsergegevens wissen, opslag automatisch laten opruimen of de browser verwijderen kan lokale notities wissen. Geen automatische back-ups.

## Ontwikkeling

Geen runtime-dependencies. Voor lokaal gebruik: `python3 -m http.server 8000`, vervolgens open localhost. Test model en opslag met `node --test tests/store.test.js tests/sw.test.cjs`. Elke wijziging van appbestanden voor een uitgave vereist verhogen van de cacheversie in sw.js en het zichtbare versienummer.

GitHub Actions voert daarnaast de volledige browsertest uit met Chromium en Playwright. De app vereist zelf geen Node of npm.
