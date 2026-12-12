// Mallnbach – zoekbalk als Wix "Custom Element" die automatisch meegroeit.
//
// Wix: Toevoegen › Insluitcode › Custom Element (Aangepast element)
//   Bron:      Server-URL  https://mallnbach-apartments.github.io/quote/zoekbalk-element.js
//   Tagnaam:   mallnbach-zoekbalk
//
// Het element laadt zoekbalk-compact.html en past zijn hoogte aan zodra de inhoud
// groter of kleiner wordt (zoekresultaten, offerteformulier), zodat er geen schuifbalk is.
// Taal: ?lang=de|en achter de script-link, anders automatisch de taal van de Wix-pagina, anders Nederlands.
// Optioneel attribuut: src="..." om een andere pagina te laden.

(function () {
  if (customElements.get('mallnbach-zoekbalk')) return;
  var DEFAULT_SRC = 'https://mallnbach-apartments.github.io/quote/zoekbalk-compact.html';
  // Taal uit de script-link zelf, bijv. .../zoekbalk-element.js?lang=de (voor aparte Duitse/Engelse pagina's).
  var SCRIPT_LANG = '';
  try {
    var cs = document.currentScript && document.currentScript.src;
    if (cs) SCRIPT_LANG = new URL(cs).searchParams.get('lang') || '';
  } catch (e) {}

  class MallnbachZoekbalk extends HTMLElement {
    connectedCallback() {
      if (this._frame) return;
      this.style.display = 'block';
      this.style.width = '100%';
      var frame = document.createElement('iframe');
      // Taal: attribuut lang="de" op het element, anders de taal van de Wix-pagina (<html lang>), anders Nederlands.
      var lang = (this.getAttribute('lang') || SCRIPT_LANG || document.documentElement.lang || 'nl').slice(0, 2).toLowerCase();
      if (['nl', 'de', 'en'].indexOf(lang) < 0) lang = 'nl';
      var src = this.getAttribute('src') || DEFAULT_SRC;
      frame.src = src + (src.indexOf('?') < 0 ? '?' : '&') + 'lang=' + lang;
      frame.title = 'Beschikbaarheid zoeken – Mallnbach Apartments';
      frame.setAttribute('scrolling', 'no');
      frame.style.cssText = 'display:block;width:100%;height:120px;border:0;overflow:hidden;background:transparent;';
      frame.allow = 'clipboard-write';
      this._frame = frame;
      this.appendChild(frame);

      this._onMessage = (e) => {
        if (e.source !== frame.contentWindow) return;
        var d = e.data;
        if (!d || d.type !== 'mallnbach-height' || typeof d.height !== 'number') return;
        var h = Math.max(80, Math.min(4000, Math.ceil(d.height)));
        frame.style.height = h + 'px';
        this.style.height = h + 'px';
        this.dispatchEvent(new CustomEvent('resize-content', { detail: { height: h }, bubbles: true }));
      };
      window.addEventListener('message', this._onMessage);
    }
    disconnectedCallback() {
      if (this._onMessage) window.removeEventListener('message', this._onMessage);
    }
  }
  customElements.define('mallnbach-zoekbalk', MallnbachZoekbalk);
})();
