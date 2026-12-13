// Mallnbach – zoekbalk als Wix "Custom Element" die automatisch meegroeit.
//
// Wix: Toevoegen › Insluitcode › Custom Element (Aangepast element)
//   Bron:      Server-URL  https://mallnbach-apartments.github.io/quote/zoekbalk-element.js
//   Tagnaam:   mallnbach-zoekbalk
//
// Het element laadt zoekbalk-compact.html en past zijn hoogte aan zodra de inhoud
// groter of kleiner wordt (zoekresultaten, offerteformulier), zodat er geen schuifbalk is.
// Taal: automatisch uit de link van de Wix-pagina (/de/, /en/, de.…, ?lang=de); Nederlands als hoofdtaal.
// Vast instellen kan met ?lang=de|en achter de script-link.
// Optioneel attribuut: src="..." om een andere pagina te laden.

(function () {
  if (customElements.get('mallnbach-zoekbalk')) return;
  var DEFAULT_SRC = 'https://mallnbach-apartments.github.io/quote/zoekbalk-compact.html';
  // Taal uit de script-link zelf, bijv. .../zoekbalk-element.js?lang=de (voor aparte Duitse/Engelse pagina's).
  var SCRIPT_LANG = '';
  var SCRIPT_EXTRA = '';   // ?apt=dosen (appartementpagina) en ?font=… worden doorgegeven
  try {
    var cs = document.currentScript && document.currentScript.src;
    if (cs) {
      var sp = new URL(cs).searchParams;
      SCRIPT_LANG = sp.get('lang') || '';
      ['apt', 'font'].forEach(function (k) { if (sp.get(k)) SCRIPT_EXTRA += '&' + k + '=' + encodeURIComponent(sp.get(k)); });
    }
  } catch (e) {}

  // Taal van de Wix-pagina. Wix Multilingual zet de taal in de link van de pagina:
  // mallnbach.com/de/..., de.mallnbach.com of ?lang=de. De hoofdtaal (Nederlands) heeft geen toevoeging.
  // <html lang> gebruiken we bewust niet: Wix zet daar vaak "en", ook op een Nederlandse site.
  var LANGS = ['nl', 'de', 'en'];
  function pageLanguage() {
    try {
      var loc = window.location;
      var q = new URLSearchParams(loc.search).get('lang');
      if (q && LANGS.indexOf(q.slice(0, 2).toLowerCase()) >= 0) return q.slice(0, 2).toLowerCase();
      var seg = (loc.pathname.split('/')[1] || '').toLowerCase();
      if (LANGS.indexOf(seg) >= 0) return seg;
      var sub = loc.hostname.split('.')[0].toLowerCase();
      if (LANGS.indexOf(sub) >= 0) return sub;
    } catch (e) {}
    return 'nl';
  }

  class MallnbachZoekbalk extends HTMLElement {
    connectedCallback() {
      if (this._frame) return;
      this.style.display = 'block';
      this.style.width = '100%';
      this.style.minWidth = '100%';
      this.style.boxSizing = 'border-box';
      var frame = document.createElement('iframe');
      // Taal: attribuut lang="de" op het element, anders de taal van de Wix-pagina (<html lang>), anders Nederlands.
      var lang = (this.getAttribute('lang') || SCRIPT_LANG || pageLanguage() || 'nl').slice(0, 2).toLowerCase();
      if (['nl', 'de', 'en'].indexOf(lang) < 0) lang = 'nl';
      var src = this.getAttribute('src') || DEFAULT_SRC;
      var apt = this.getAttribute('apt');
      frame.src = src + (src.indexOf('?') < 0 ? '?' : '&') + 'lang=' + lang + SCRIPT_EXTRA + (apt ? '&apt=' + encodeURIComponent(apt) : '');
      frame.title = 'Beschikbaarheid zoeken – Mallnbach Apartments';
      frame.setAttribute('scrolling', 'no');
      frame.style.cssText = 'display:block;width:100%;height:120px;border:0;overflow:hidden;background:transparent;';
      frame.allow = 'clipboard-write';
      this._frame = frame;
      this.appendChild(frame);

      // Wix kan het element in een smallere houder zetten: neem dan de breedte van het Wix-blok zelf over.
      var host = this.parentElement;
      if (host && window.ResizeObserver) {
        var self = this;
        this._ro = new ResizeObserver(function () {
          var w = host.getBoundingClientRect().width;
          var px = Math.round(w) + 'px';
          if (w > 0 && self.style.width !== px) self.style.width = px;
        });
        this._ro.observe(host);
      }

      this._onMessage = (e) => {
        if (e.source !== frame.contentWindow) return;
        var d = e.data;
        if (!d || d.type !== 'mallnbach-height' || typeof d.height !== 'number') return;
        var h = Math.max(80, Math.min(4000, Math.ceil(d.height)));
        if (frame.style.height === h + 'px') return;
        frame.style.height = h + 'px';
        this.style.height = h + 'px';
        this.dispatchEvent(new CustomEvent('resize-content', { detail: { height: h }, bubbles: true }));
      };
      window.addEventListener('message', this._onMessage);
    }
    disconnectedCallback() {
      if (this._onMessage) window.removeEventListener('message', this._onMessage);
      if (this._ro) this._ro.disconnect();
    }
  }
  customElements.define('mallnbach-zoekbalk', MallnbachZoekbalk);
})();
