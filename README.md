<p align="center"><img src="branding/logo.svg" width="160" alt="Samurai Ad Blocker"></p>

# Samurai Ad Blocker

Snelle adblocker-extensie (Manifest V3) voor Chrome, Edge en Brave.

## Installeren
1. Open `chrome://extensions` en zet **Ontwikkelaarsmodus** aan.
2. Klik **Uitgepakte extensie laden** en kies deze map.
3. De filterlijsten worden na een paar minuten automatisch gedownload (of klik in de popup op *Filterlijsten nu bijwerken*).

## Volledig op zichzelf
De extensie hangt van **geen enkele andere extensie** af en laadt geen externe code. Alles draait lokaal:
- `rules/ads.json` zit altijd in het pakket (basisset, werkt direct en offline).
- **Ingebouwde lijsten:** `node tools/build-bundle.js` (internet nodig, Node 18+) bakt EasyList, uBlock, EasyPrivacy enz. in `rules/bundled.json` en `data/`. De extensie gebruikt die zonder ooit iets te downloaden.
- Zet in de opties **Filterlijsten automatisch downloaden** uit: dan maakt de extensie geen enkele verbinding met lijstsites.

## Functies
- **Netwerkblokkering** via `declarativeNetRequest` (native, geen vertraging van het laden): EasyList, uBlock filters, EasyPrivacy, uBlock privacy, uBlock badware, EasyList Nederland/België, Peter Lowe en uBlock-uitzonderingen. Optioneel: Fanboy Annoyances (cookiemeldingen) en Social.
- **Elementen verbergen** (cosmetische filters) met per-domein opzoeken, zodat een pagina alleen de selectors laadt die nodig zijn.
- **YouTube-advertenties**: advertentiedata wordt uit de spelerrespons gehaald; resterende advertenties worden gebeurtenisgestuurd overgeslagen.
- **Pop-ups blokkeren** zonder gebruikersactie.
- **Volgparameters verwijderen** (`utm_*`, `fbclid`, `gclid`, ...) uit adressen.
- **Element-kiezer**: klik op een element om het voortaan te verbergen (popup of rechtermuisknopmenu).
- **Eigen filters en eigen lijst-URL's** in Adblock Plus-syntax.
- **Pauzeren**: per site, globaal, of tijdelijk 15 minuten. Sneltoets `Alt+Shift+S` voor de huidige site.
- **Statistieken** (vandaag, 30 dagen, totaal), **back-up/import** van instellingen en een volledige **opties-pagina**.

## Bestanden
| Bestand | Rol |
|---|---|
| `rules/ads.json` | ingebouwde basisregels (direct actief, ook offline) |
| `rules/bundled.json`, `data/` | ingebakken filterlijsten (gemaakt met `tools/build-bundle.js`) |
| `lists.js` | lijsten downloaden en omzetten naar DNR- en verbergregels |
| `background.js` | regels, pauze, alarmen, statistieken, menu en sneltoets |
| `content.js` | verbergt elementen (ingebouwd + lijsten + eigen) |
| `main-popup.js`, `main-yt.js`, `youtube.js` | pop-upblokkering en YouTube |
| `picker.js` | element-kiezer |
| `popup.*`, `options.*` | gebruikersinterface |

## Ontwikkelen
- `python3 tools/gen.py` genereert `rules/ads.json` opnieuw.
- `node tools/test.js` test de filterparser.
- Beperking: Chrome staat maximaal 30.000 dynamische regels toe; er worden er 25.000 gebruikt. Domeinregels worden gegroepeerd, zodat bijna alles past.
