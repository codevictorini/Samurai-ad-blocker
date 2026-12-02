<p align="center"><img src="branding/logo.svg" width="160" alt="Samurai Ad Blocker"></p>

# Samurai Ad Blocker

Chrome/Edge/Brave-extensie die advertenties, trackers, pop-ups en YouTube-reclame blokkeert.

## Installeren
1. Open `chrome://extensions` en zet **Ontwikkelaarsmodus** aan.
2. Klik **Uitgepakte extensie laden** en kies deze map.
3. Open de popup en klik zo nodig op **Filterlijsten nu bijwerken**.

## Hoe het werkt
- `rules/ads.json`: ingebouwde basisregels (werken direct, ook offline).
- `lists.js`: downloadt EasyList, EasyPrivacy, EasyList Nederland, Peter Lowe en uBlock filters en zet ze om naar `declarativeNetRequest`-regels (max. 25.000) en element-verbergregels. Automatisch om de 3 dagen.
- `content.js`: verbergt advertentie-elementen.
- `main-popup.js`: blokkeert pop-ups zonder gebruikersactie.
- `main-yt.js` + `youtube.js`: verwijdert YouTube-advertentiedata en slaat resterende advertenties over.
- Popup: globale aan/uit, pauze per site, teller en lijst-update.

## Ontwikkelen
`python3 tools/gen.py` genereert `rules/ads.json` en de iconen opnieuw. `node tools/test.js` test de filterparser.
