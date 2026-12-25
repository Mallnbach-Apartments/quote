/* Bezoekersmeting Mallnbach. Geen cookies, geen opslag van persoonsgegevens; zie worker/README.md.
   Eigen bezoek niet meetellen: open de site één keer met ?meting=uit (weer aan: ?meting=aan). */
(function () {
  if (window.__mbMeting) return; window.__mbMeting = true;
  var sc = document.currentScript;
  var URL_ = new URL('/meting/event', (sc && sc.src) || location.href).href;
  try {
    var m = new URLSearchParams(location.search).get('meting');
    if (m === 'uit') { localStorage.setItem('mb-meting', 'uit'); alert('Bezoeken in deze browser tellen niet meer mee.'); }
    if (m === 'aan') { localStorage.removeItem('mb-meting'); alert('Bezoeken in deze browser tellen weer mee.'); }
    if (localStorage.getItem('mb-meting') === 'uit') return;
  } catch (e) {}
  if (navigator.webdriver && !window.__mbTest) return;

  var pv, path, vis, sent, laatst = 0;
  function send(o) {
    // Eigen oplopende tijd, zodat de volgorde klopt als twee berichten tegelijk aankomen.
    laatst = Math.max(laatst + 1, Date.now());
    o.pv = pv; o.p = path; o.c = laatst;
    var s = JSON.stringify(o);
    try { if (navigator.sendBeacon && navigator.sendBeacon(URL_, s)) return; } catch (e) {}
    fetch(URL_, { method: 'POST', body: s, keepalive: true, mode: 'no-cors' }).catch(function () {});
  }
  function start() {
    pv = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    path = location.pathname; vis = document.visibilityState === 'visible' ? Date.now() : 0; sent = 0;
    var ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
    if (ref === location.hostname) ref = '';
    var q = new URLSearchParams(location.search);
    var adv = q.has('gclid') || q.has('gbraid') || q.has('wbraid') ? 'google-ads' : '';
    send({ t: 'pagina', l: (document.documentElement.lang || 'nl').slice(0, 2), r: ref,
      u: (q.get('utm_source') || '').slice(0, 40), ad: adv, b: Math.round(window.innerWidth) });
  }
  // Alleen de tijd tellen waarin de pagina echt in beeld is.
  var total = 0;
  function duur() {
    if (vis) { total += Date.now() - vis; vis = 0; }
    var s = Math.round(total / 1000);
    if (s > sent) { sent = s; send({ t: 'duur', s: s }); }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') duur(); else vis = Date.now();
  });
  window.addEventListener('pagehide', duur);
  setInterval(function () { if (vis) { duur(); vis = Date.now(); } }, 30000);
  // Teruggehaald uit het geheugen van de browser (terug-knop): nieuwe paginaweergave.
  window.addEventListener('pageshow', function (e) { if (e.persisted) { total = 0; start(); } });
  // Wix wisselt van pagina zonder opnieuw te laden.
  setInterval(function () { if (location.pathname !== path) { duur(); total = 0; start(); } }, 1000);

  function tekst(el) {
    var s = el.getAttribute('aria-label') || el.innerText || el.textContent || '';
    if (!s.trim()) { var i = el.querySelector('img[alt]'); s = i ? i.alt : ''; }
    return s.replace(/\s+/g, ' ').trim().slice(0, 60);
  }
  function plek(el) {
    if (el.closest('.drawer')) return 'menu';
    if (el.closest('header')) return 'bovenbalk';
    if (el.closest('footer')) return 'footer';
    return 'pagina';
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a, button, summary, [role="button"]');
    if (!el || el.closest('.mb-x, [data-close-menu]')) return; // sluitknoppen zeggen niets
    var href = el.getAttribute('href') || '', n = 'klik', apt = '';
    if (/zoekbalk(-compact)?\.html/.test(href)) {
      var q = new URL(href, location.href).searchParams;
      n = q.get('view') === 'quote' ? 'offerte_knop' : 'boek_knop';
      apt = q.get('apt') || q.get('prefer') || '';
    } else if (/cubilis\.eu|mylighthouse\.com/.test(href)) n = 'boek_knop';
    else if (/^tel:/.test(href)) n = 'telefoon';
    else if (/^mailto:/.test(href)) n = 'mail';
    else if (/wa\.me|whatsapp\.com/.test(href)) n = 'whatsapp';
    var doel = '';
    try {
      if (href && !/^(tel|mailto|javascript):/.test(href)) {
        var u = new URL(href, location.href);
        doel = u.hostname === location.hostname ? u.pathname : u.hostname;
      }
    } catch (x) {}
    send({ t: 'klik', n: n, k: tekst(el), w: plek(el), d: doel.slice(0, 120), a: apt });
  }, true);

  // Berichten van de zoekbalk (iframe): zoekopdrachten, boeken en offerte.
  window.addEventListener('message', function (e) {
    if (e.origin !== 'https://mallnbach-apartments.github.io' && e.origin !== location.origin) return;
    var d = e.data;
    if (!d || d.type !== 'mallnbach-meting') return;
    send({ t: 'zoekbalk', n: d.n, av: d.arrival, dv: d.departure, g: d.guests, uit: d.result, vrij: d.free, std: d.std ? 1 : 0, a: d.apt || '' });
  });
  start();
})();
