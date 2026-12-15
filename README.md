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
- `zoekbalk-element.js` – Wix Custom Element `mallnbach-zoekbalk` dat `zoekbalk-compact.html` laadt en
  automatisch meegroeit (geen schuifbalk). Wix › Insluitcode › Custom Element › Server-URL:
  `https://mallnbach-apartments.github.io/quote/zoekbalk-element.js`, tagnaam `mallnbach-zoekbalk`.
- Talen: `?lang=nl|de|en` achter de link van `zoekbalk-compact.html` of `zoekbalk-element.js`.
  Lettertype: Poppins (zoals mallnbach.com); ander lettertype met `&font=Naam` (Google Fonts-naam).
  Zonder taal volgt het Custom Element de link van de Wix-pagina (/de/, /en/, de.…, ?lang=); hoofdtaal = Nederlands.
- Appartementpagina: `?apt=dosen` (of het kamernummer, bijv. `?apt=43535`) achter de link van
  `zoekbalk-element.js` of `zoekbalk-compact.html`: alleen data + knop, opent direct dat appartement in Lighthouse.
- Offerteformulier direct openen: `?view=quote` achter de link van `zoekbalk-compact.html`
  (met `&apt=dosen` staat het appartement al in de aanvraag). Voor de knoppen Aanvraag / Vrijblijvende offerte.
