// Mallnbach – zoekbalk als Wix "Custom Element" die automatisch meegroeit.
//
// Wix: Toevoegen › Insluitcode › Custom Element (Aangepast element)
//   Bron:      Server-URL  https://mallnbach-apartments.github.io/quote/zoekbalk-element.js
//   Tagnaam:   mallnbach-zoekbalk
//
// Het element laadt zoekbalk-compact.html en past zijn hoogte aan zodra de inhoud
// groter of kleiner wordt (zoekresultaten, offerteformulier), zodat er geen schuifbalk is.
// Optioneel attribuut: src="..." om een andere pagina te laden.

(function () {
  if (customElements.get('mallnbach-zoekbalk')) return;
  var DEFAULT_SRC = 'https://mallnbach-apartments.github.io/quote/zoekbalk-compact.html';

  class MallnbachZoekbalk extends HTMLElement {
    connectedCallback() {
      if (this._frame) return;
      this.style.display = 'block';
      this.style.width = '100%';
      var frame = document.createElement('iframe');
      frame.src = this.getAttribute('src') || DEFAULT_SRC;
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
