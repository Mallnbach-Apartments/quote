# quote
## Zoekbalk met beschikbaarheid

- `zoekbalk.html` – zoekbalk voor mallnbach.com (Wix › Insluiten › Embed HTML › Website-adres:
  `https://mallnbach-apartments.github.io/quote/zoekbalk.html`).
- `.github/workflows/beschikbaarheid.yml` + `scripts/beschikbaarheid.mjs` – halen elk kwartier de
  iCal-kalenders van Lighthouse op en schrijven `data/bezet.json` (alleen bezette periodes, geen gastgegevens).
- De iCal-links staan als secrets `ICAL_43530` … `ICAL_43537` onder Settings › Secrets and variables › Actions.
- Prijzen en seizoenen: `APARTMENTS` en `SEASONS` in `zoekbalk.html`.
- `zoekbalk-compact.html` – dezelfde zoekbalk zonder foto's, extra strak voor de homepage
  (`https://mallnbach-apartments.github.io/quote/zoekbalk-compact.html`).
