document.addEventListener('click', function (e) {
  var o = e.target.closest('[data-open-menu]');
  if (o) { document.querySelector('.drawer').hidden = false; document.body.style.overflow = 'hidden'; return; }
  var c = e.target.closest('[data-close-menu]');
  if (c) { document.querySelector('.drawer').hidden = true; document.body.style.overflow = ''; return; }
  var b = e.target.closest('[data-slide]');
  if (b) {
    e.preventDefault();
    var box = b.closest('[data-slider]');
    var track = box.querySelector('[data-track]');
    var n = track.children.length;
    var i = (parseInt(box.dataset.i || '0', 10) + parseInt(b.dataset.slide, 10) + n) % n;
    box.dataset.i = i;
    track.style.transform = 'translateX(-' + (i * 100) + '%)';
    var count = box.querySelector('[data-count]');
    if (count) count.textContent = (i + 1) + ' / ' + n;
  }
});
(function () {
  var ov = null, fr = null, last = null;
  function build() {
    ov = document.createElement('div'); ov.className = 'mb-ov'; ov.hidden = true;
    var ta = document.documentElement.lang, lb = ta === 'de' ? 'Buchen und anfragen' : ta === 'en' ? 'Book and enquire' : 'Boeken en aanvragen', cl = ta === 'de' ? 'Schließen' : ta === 'en' ? 'Close' : 'Sluiten';
    ov.innerHTML = '<div class="mb-box" role="dialog" aria-modal="true" aria-label="' + lb + '"><button type="button" class="mb-x" aria-label="' + cl + '">&times;</button><iframe title="' + lb + '"></iframe></div>';
    document.body.appendChild(ov); fr = ov.querySelector('iframe');
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('.mb-x')) close(); });
  }
  function open(url) {
    if (!ov) build();
    last = document.activeElement;
    fr.style.height = '260px';
    /* Vanaf een appartementpagina (prefer=…): neem de eerder gekozen data en gasten mee, dan staan de prijzen direct klaar. */
    try {
      if (url.indexOf('prefer=') > -1 && url.indexOf('arrival=') < 0) {
        var z = JSON.parse(sessionStorage.getItem('mallnbach_zoek') || 'null');
        if (z && z.arrival && z.departure && z.arrival >= new Date().toISOString().slice(0, 10)) {
          url += '&arrival=' + encodeURIComponent(z.arrival) + '&departure=' + encodeURIComponent(z.departure) + '&guests=' + (parseInt(z.guests, 10) || 2) + '&children=' + (parseInt(z.children, 10) || 0);
        }
      }
    } catch (x) {}
    fr.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'popup=1';
    ov.hidden = false; document.body.style.overflow = 'hidden';
    ov.querySelector('.mb-x').focus();
  }
  function close() {
    ov.hidden = true; fr.src = 'about:blank'; document.body.style.overflow = '';
    if (last) last.focus();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-popup]');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); open(a.getAttribute('href')); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov && !ov.hidden) close(); });
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && d.type === 'mallnbach-zoek') {
      try { if (d.arrival && d.departure) sessionStorage.setItem('mallnbach_zoek', JSON.stringify({ arrival: d.arrival, departure: d.departure, guests: d.guests, children: d.children || 0 })); } catch (x) {}
    }
    if (!e.data || e.data.type !== 'mallnbach-height') return;
    var h = Math.ceil(e.data.height) + 'px';
    if (fr && e.source === fr.contentWindow) fr.style.height = h;
    document.querySelectorAll('iframe[data-autoheight]').forEach(function (f) { if (e.source === f.contentWindow) f.style.height = h; });
  });
  /* De zoekbalk kan eerder klaar zijn dan dit script: vraag de hoogte daarom zelf op. */
  document.querySelectorAll('iframe[data-autoheight]').forEach(function (f) {
    function vraag() { if (f.contentWindow) f.contentWindow.postMessage({ type: 'mallnbach-height-vraag' }, '*'); }
    f.addEventListener('load', vraag); vraag();
  });
})();
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { var d = document.querySelector('.drawer'); if (d && !d.hidden) { d.hidden = true; document.body.style.overflow = ''; } }
});
/* Bezoekersmeting (public/meting.js). Niet op de testwebsite op github.io. */
(function () {
  if (/github\.io$/.test(location.hostname)) return;
  var s = document.createElement('script'); s.src = '/meting.js'; s.async = true; document.head.appendChild(s);
})();
