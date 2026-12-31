// Einwilligung (Google Analytics 4 und Google Ads) – der Google-Tag wird erst nach Einwilligung geladen
var GA_MEASUREMENT_ID = 'G-8TN4KR48EF';
var ADS_ID = 'AW-17775235346';
// Conversion-Label der Google-Ads-Conversion (aus dem Ereignis-Snippet: send_to 'AW-17775235346/LABEL').
// Solange das Label leer ist, wird keine Ads-Conversion gesendet.
var ADS_FORM_LABEL = 'CvcnCMfjn-0bEJKi8ptC';
var ADS_WHATSAPP_LABEL = 'mh6tCPvr4rsdEJKi8ptC';
// Anruf-Klicks: Label der eigenen Conversion-Aktion eintragen. Solange es leer ist, wird nichts an Ads gemeldet.
var ADS_PHONE_LABEL = '7DcNCKXiwNYdEJKi8ptC';
var CONSENT_KEY = 'frobel_consent_v2';

// Aktuelle Auswahl der Besucher (Standard: nichts erlaubt)
var frobelConsent = { stat: false, ads: false };
var frobelDecided = false;    // haben die Besucher schon gewählt?
var frobelPending = null;     // Anfrage, die vor der Wahl abgeschickt wurde (nur im Speicher dieser Seite)
var frobelAskConsent = null;  // zeigt den Hinweis (wird unten gesetzt)

// Ereignis senden. Tut nichts, solange gtag nicht geladen ist (also ohne Einwilligung).
function trackEvent(name, params) {
  try {
    // Anfrage ohne Auswahl: merken, Hinweis zeigen und erst nach Zustimmung melden
    if (name === 'contact_form_submit' && !frobelDecided) {
      frobelPending = { name: name, params: params };
      if (frobelAskConsent) frobelAskConsent();
      return;
    }
    if (typeof window.gtag !== 'function') return;
    if (frobelConsent.stat) {
      // send_to: Ereignisse nur an GA4 senden, nicht an weitere mit dem Google-Tag verbundene Ziele
      window.gtag('event', name, Object.assign({ send_to: GA_MEASUREMENT_ID }, params || {}));
    }
    // Google-Ads-Conversion: nur mit Werbe-Einwilligung, nur bei WhatsApp-Klick, Anruf-Klick und Anfrage
    var label = name === 'contact_form_submit' ? ADS_FORM_LABEL :
      name === 'whatsapp_click' ? ADS_WHATSAPP_LABEL :
      name === 'phone_click' ? ADS_PHONE_LABEL : '';
    if (frobelConsent.ads && label) {
      window.gtag('event', 'conversion', {
        send_to: ADS_ID + '/' + label,
        transport_type: 'beacon'
      });
    }
  } catch (e) { /* Tracking darf die Seite nie stören */ }
}

(function () {
  var banner = null;

  function readConsent() {
    try {
      var raw = window.localStorage.getItem(CONSENT_KEY);
      if (!raw) return null;
      var c = JSON.parse(raw);
      return { stat: c.stat === true, ads: c.ads === true };
    } catch (e) { return null; }
  }
  function writeConsent(c) {
    try { window.localStorage.setItem(CONSENT_KEY, JSON.stringify(c)); } catch (e) { /* ohne Speicher: Hinweis erscheint erneut */ }
  }

  function ensureGtag(firstId) {
    if (window.__frobelGtagLoaded) return;
    window.__frobelGtagLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    // Standard: alles verweigert; erst die Auswahl der Besucher schaltet Bereiche frei
    window.gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied'
    });
    window.gtag('js', new Date());
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(firstId);
    document.head.appendChild(s);
  }

  // Bereits gesetzte Cookies der abgewählten Bereiche entfernen
  function removeCookies(c) {
    var host = window.location.hostname;
    var parts = host.split('.');
    var domains = ['', host, '.' + host];
    if (parts.length > 2) domains.push('.' + parts.slice(-2).join('.'));
    document.cookie.split(';').forEach(function (cookie) {
      var name = cookie.split('=')[0].trim();
      var isStat = name === '_ga' || name === '_gid' || name.indexOf('_ga_') === 0 || name.indexOf('_gat') === 0;
      var isAds = name.indexOf('_gcl_') === 0;
      if ((isStat && !c.stat) || (isAds && !c.ads)) {
        domains.forEach(function (d) {
          document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : '');
        });
      }
    });
  }

  function applyConsent(c) {
    frobelConsent = c;
    window['ga-disable-' + GA_MEASUREMENT_ID] = !c.stat;
    if (c.stat || c.ads) {
      ensureGtag(c.stat ? GA_MEASUREMENT_ID : ADS_ID);
      window.gtag('consent', 'update', {
        analytics_storage: c.stat ? 'granted' : 'denied',
        ad_storage: c.ads ? 'granted' : 'denied',
        ad_user_data: c.ads ? 'granted' : 'denied',
        ad_personalization: 'denied' // keine personalisierte Werbung, nur Erfolgsmessung
      });
      if (c.stat && !window.__frobelGaConfigured) {
        window.__frobelGaConfigured = true;
        window.gtag('config', GA_MEASUREMENT_ID, {
          allow_google_signals: false,
          allow_ad_personalization_signals: false
        });
      }
      if (c.ads && !window.__frobelAdsConfigured) {
        window.__frobelAdsConfigured = true;
        window.gtag('config', ADS_ID, { allow_ad_personalization_signals: false });
      }
    } else if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
    }
    if (!c.stat || !c.ads) removeCookies(c);
    frobelDecided = true;
    if (frobelPending) {
      var p = frobelPending;
      frobelPending = null;
      trackEvent(p.name, p.params); // bei Ablehnung passiert hier nichts
    }
  }

  function buildBanner() {
    var el = document.createElement('div');
    el.className = 'consent';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Datenschutz-Einstellungen');
    el.innerHTML =
      '<p>Cookies für Google Analytics &amp; Ads. ' +
      '<a href="datenschutz.html#statistik">Datenschutz</a></p>' +
      '<div class="consent-opts" hidden>' +
      '<label class="consent-opt"><input type="checkbox" data-opt="stat">' +
      '<span><strong>Statistik (Google Analytics)</strong>Welche Seiten und Kontaktwege (WhatsApp, Telefon, Anfrage) genutzt werden.</span></label>' +
      '<label class="consent-opt"><input type="checkbox" data-opt="ads">' +
      '<span><strong>Werbung (Google Ads)</strong>Messung, ob eine Anzeige zu einer Anfrage geführt hat. Keine personalisierte Werbung.</span></label>' +
      '</div>' +
      '<div class="consent-actions">' +
      '<button type="button" class="btn consent-btn" data-consent="all">Zustimmen</button>' +
      '<button type="button" class="btn consent-btn" data-consent="more">Einstellungen</button>' +
      '<button type="button" class="btn consent-btn" data-consent="none">Ablehnen</button>' +
      '</div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-consent]');
      if (!b) return;
      var v = b.getAttribute('data-consent');
      if (v === 'more') { expandBanner(el); return; }
      var c;
      if (v === 'all') c = { stat: true, ads: true };
      else if (v === 'none') c = { stat: false, ads: false };
      else c = {
        stat: !!el.querySelector('[data-opt="stat"]').checked,
        ads: !!el.querySelector('[data-opt="ads"]').checked
      };
      writeConsent(c);
      applyConsent(c);
      el.hidden = true;
    });
    document.body.appendChild(el);
    return el;
  }

  function expandBanner(el) {
    el.querySelector('.consent-opts').hidden = false;
    var m = el.querySelector('[data-consent="more"]');
    if (m) { m.setAttribute('data-consent', 'custom'); m.textContent = 'Auswahl speichern'; }
    el.classList.add('consent-open');
  }

  function showBanner(focus) {
    if (!banner) banner = buildBanner();
    // Haken zeigen die aktuelle Auswahl (bei erstem Besuch: nichts angehakt)
    banner.querySelector('[data-opt="stat"]').checked = frobelConsent.stat;
    banner.querySelector('[data-opt="ads"]').checked = frobelConsent.ads;
    banner.hidden = false;
    if (focus) expandBanner(banner);
    if (focus) {
      var first = banner.querySelector('button');
      if (first) first.focus();
    }
  }

  // Hinweis beim ersten Besuch sofort zeigen (oben unter der Kopfzeile, siehe styles.css).
  // Nur solange das PU-Kurzformular offen ist, bleibt er ausgeblendet.
  function showBannerNow() {
    showBanner(false);
    var quick = document.getElementById('pu-quick-check');
    if (!quick || !window.MutationObserver) return;
    new MutationObserver(function () {
      if (readConsent() || frobelPending) return;
      if (!banner.classList.contains('consent-open')) banner.hidden = !quick.hidden;
    }).observe(quick, { attributes: true, attributeFilter: ['hidden'] });
  }

  function init() {
    frobelAskConsent = function () { showBanner(false); };
    var consent = readConsent();
    if (consent) applyConsent(consent);
    else showBannerNow();

    document.querySelectorAll('[data-cookie-settings]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        showBanner(true);
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

// Kommt der Besuch über eine Google-Anzeige, steht das im vorbereiteten WhatsApp-Text.
// Gelesen wird nur die Adresse der aktuellen Seite; es wird nichts gespeichert oder an Google gesendet.
(function () {
  if (!/[?&](gclid|gbraid|wbraid)=/i.test(window.location.search)) return;
  if (document.body && document.body.getAttribute('data-page') === 'jobs') return;
  var HINWEIS = '(über Google-Anzeige)';
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="https://wa.me/"]');
    if (!a) return;
    try {
      var url = new URL(a.href);
      var text = url.searchParams.get('text') || '';
      if (text.indexOf(HINWEIS) !== -1) return;
      text = /:\s*$/.test(text) ? text.replace(/:\s*$/, ' ' + HINWEIS + ':') : (text + ' ' + HINWEIS).trim();
      a.href = url.origin + url.pathname + '?text=' + encodeURIComponent(text);
    } catch (err) { /* Link bleibt unverändert */ }
  }, true);
})();

// Klicks auf Telefon- und WhatsApp-Links
(function () {
  function linkLocation(el) {
    if (el.classList.contains('wa-float')) return 'floating_button';
    if (el.id === 'wa-quick') return 'kontakt_schnellweg';
    if (el.closest('header')) return 'header';
    if (el.closest('footer')) return 'footer';
    if (el.closest('.hero, .page-hero, .hero-d, .hero-d-wa')) return 'hero';
    if (el.closest('.cta-band')) return 'cta_band';
    return 'content';
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';

    // Jobseite: Bewerber zählen nicht als Kundenanfrage (keine Ads-Conversion)
    if (document.body.getAttribute('data-page') === 'jobs') {
      if (/^(tel:|https?:\/\/wa\.me)/i.test(href)) {
        trackEvent('bewerbung_click', { link_url: href.split('?')[0], transport_type: 'beacon' });
      }
      return;
    }

    if (/^tel:/i.test(href)) {
      trackEvent('phone_click', {
        link_url: href,
        link_location: linkLocation(a),
        transport_type: 'beacon'
      });
    } else if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\b/i.test(href) || /^whatsapp:/i.test(href)) {
      // Nur die Adresse ohne Query senden (der Nachrichtentext kann Eingaben aus dem Formular enthalten).
      trackEvent('whatsapp_click', {
        link_url: href.split('?')[0],
        link_location: linkLocation(a),
        transport_type: 'beacon'
      });
    }
  });
})();

// Beschriftung "WhatsApp" neben das Icon im schwebenden Knopf (ohne jede HTML-Seite anzufassen)
(function () {
  function label() {
    document.querySelectorAll('a.wa-float').forEach(function (a) {
      if (a.querySelector('.wa-float-label')) return;
      var span = document.createElement('span');
      span.className = 'wa-float-label';
      span.textContent = 'WhatsApp';
      a.appendChild(span);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', label);
  else label();
})();

// Mobile Navigation
(function () {
  var btn = document.querySelector('.nav-toggle');
  var links = document.querySelector('.nav-links');
  if (!btn || !links) return;

  function setOpen(open) {
    links.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    setOpen(!links.classList.contains('open'));
  });

  // Tippen/Klicken außerhalb schließt das Menü
  document.addEventListener('click', function (e) {
    if (links.classList.contains('open') && !links.contains(e.target) && e.target !== btn) {
      setOpen(false);
    }
  });

  // Esc schließt das Menü
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && links.classList.contains('open')) {
      setOpen(false);
      btn.focus();
    }
  });

  // Klick auf einen Link im Menü schließt es (z. B. Anker/Reload derselben Seite)
  links.querySelectorAll('a').forEach(function (a) {
    a.addEventListener('click', function () { setOpen(false); });
  });
})();

// Rotierendes Hero-Wort (21st.dev "Animated Hero"-Muster)
(function () {
  var el = document.querySelector('.rotator');
  if (!el) return;
  var words;
  try { words = JSON.parse(el.dataset.words || '[]'); } catch (e) { words = []; }
  if (words.length < 2) return;
  // Bei "Bewegung reduzieren" bleibt das erste Wort stehen (kein automatischer Wechsel)
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var i = 0;
  setInterval(function () {
    i = (i + 1) % words.length;
    el.innerHTML = '<span class="word">' + words[i] + '</span>';
  }, 2600);
})();

// Kopier-Buttons
document.querySelectorAll('.copy-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var text = btn.dataset.copy || '';
    function done() {
      var old = btn.textContent;
      btn.textContent = 'Kopiert ✓';
      setTimeout(function () { btn.textContent = old; }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var row = btn.closest('.contact-row');
      var val = row && row.querySelector('.val');
      if (val) {
        var r = document.createRange();
        r.selectNodeContents(val);
        var s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
      }
    }
  });
});

// Kontaktformular: Versand per E-Mail über den Formular-Dienst (Web3Forms), mit Dankesmeldung
(function () {
  var form = document.getElementById('anfrage-form');
  if (!form) return;
  if (new URLSearchParams(window.location.search).get('leistung') === 'pu') {
    form.querySelector('input[name="leistung"][value="Fugenloser PU-Boden"]').checked = true;
  }
  var status = document.getElementById('form-status');
  var btn = form.querySelector('button[type="submit"]');
  var started = false;

  function say(msg, ok) {
    if (!status) return;
    status.textContent = msg;
    status.className = 'form-status ' + (ok ? 'ok' : 'err');
    status.hidden = false;
  }

  form.addEventListener('input', function () {
    if (started) return;
    started = true;
    trackEvent('form_start', { form_id: 'anfrage-form' });
  });

  // Schritt für Schritt: erst die Leistung, dann öffnet sich jeweils das nächste Feld
  var stepEls = form.querySelectorAll('[data-step]');
  // Detailfeld passend zur gewählten Leistung (Boden heute, Wand heute, Trockenbau, Belag)
  var details = form.querySelectorAll('.svc-detail');
  var detailPh = form.querySelector('.detail-ph');
  function syncDetails() {
    var any = false;
    Array.prototype.forEach.call(details, function (d) {
      var cb = form.querySelector('input[name="leistung"][value="' + d.getAttribute('data-svc') + '"]');
      var on = !!(cb && cb.checked);
      any = any || on;
      d.style.display = on ? '' : 'none';
      Array.prototype.forEach.call(d.querySelectorAll('input, select'), function (el) {
        el.disabled = !on;
        if (!on) el.value = '';
      });
    });
    if (detailPh) detailPh.style.display = any ? 'none' : '';
    // Bei mehreren Leistungen steht über jedem Block, wofür er gilt
    var count = form.querySelectorAll('input[name="leistung"]:checked').length;
    form.classList.toggle('multi-svc', count > 1);
  }
  function getOrder() {
    return Array.prototype.filter.call(
      form.querySelectorAll('.form-grid input:not([type=checkbox]), .form-grid select, .form-grid textarea'),
      function (el) { return !el.disabled && el.id && el.offsetParent !== null; }
    ).map(function (el) { return el.id; });
  }
  var maxStep = 1;
  var bar = document.getElementById('form-progress-bar');
  function setBar() { if (bar) bar.style.width = Math.round(((maxStep - 1) / 6) * 100) + '%'; }
  function reveal(n) {
    if (n <= maxStep) return;
    maxStep = n;
    setBar();
    Array.prototype.forEach.call(stepEls, function (el) {
      var s = +el.getAttribute('data-step');
      if (s <= n && el.classList.contains('step-hidden')) {
        el.classList.remove('step-hidden');
        el.classList.add('step-in');
      }
    });
  }
  function stepOf(el) { var f = el && el.closest('[data-step]'); return f ? +f.getAttribute('data-step') : 0; }
  function goNext(fromId) {
    var order = getOrder();
    var i = order.indexOf(fromId);
    var nextId = i < 0 ? null : order[i + 1];
    var next = nextId ? document.getElementById(nextId) : null;
    if (next) {
      reveal(stepOf(next));
      setTimeout(function () { next.focus({ preventScroll: true }); next.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
    } else {
      reveal(7);
      setTimeout(function () { btn.scrollIntoView({ behavior: 'smooth', block: 'center' }); btn.classList.add('step-pulse'); }, 60);
    }
  }
  if (stepEls.length) {
    form.classList.add('guided');
    Array.prototype.forEach.call(stepEls, function (el) {
      if (+el.getAttribute('data-step') > 1) el.classList.add('step-hidden');
    });
    syncDetails();
    if (form.querySelector('input[name="leistung"]:checked')) reveal(2);
    form.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name === 'leistung') {
        syncDetails();
        if (t.checked) {
          reveal(2);
          var grp = form.querySelector('.svc-detail[data-svc="' + t.value + '"]');
          var f = grp && grp.querySelector('input, select');
          if (f) setTimeout(function () {
            f.focus({ preventScroll: true });
            grp.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 120);
        }
        return;
      }
      if (t.tagName === 'SELECT' && t.value) goNext(t.id);
    });
    form.addEventListener('keydown', function (e) {
      var t = e.target;
      if (e.key === 'Enter' && t.tagName === 'INPUT' && getOrder().indexOf(t.id) >= 0) { e.preventDefault(); goNext(t.id); }
    });
    form.addEventListener('focusin', function (e) {
      var s = stepOf(e.target);
      if (s > maxStep) reveal(s);
    });
    form.addEventListener('focusout', function (e) {
      var t = e.target;
      if (getOrder().indexOf(t.id) >= 0) reveal(stepOf(t) + 1);
    });
  }

  var tileGrid = form.querySelector('.svc-list');
  var tileErr = document.getElementById('leistung-err');
  function showTileErr(on) {
    if (!tileGrid || !tileErr) return;
    tileErr.hidden = !on;
    tileGrid.classList.toggle('is-err', on);
  }
  form.addEventListener('change', function (e) {
    if (e.target && e.target.name === 'leistung' && form.querySelector('input[name="leistung"]:checked')) showTileErr(false);
  });

  // Nach dem Absenden: die eingegebenen Angaben als Übersicht zeigen
  function buildSummary() {
    var groups = form.querySelectorAll('.form-group');
    if (!groups.length) return null;
    var box = document.createElement('div');
    box.className = 'form-summary';
    Array.prototype.forEach.call(groups, function (g) {
      var rows = [];
      var title = ((g.querySelector('.group-title') || {}).textContent || '').replace(/\s*\*\s*$/, '');
      var picked = Array.prototype.map.call(g.querySelectorAll('input[name="leistung"]:checked'), function (c) {
        return c.parentNode.textContent.trim();
      });
      if (picked.length) rows.push(['', picked.join(', ')]);
      Array.prototype.forEach.call(g.querySelectorAll('input:not([type=checkbox]), select, textarea'), function (el) {
        if (el.disabled || !el.value.trim()) return;
        var lab = form.querySelector('label[for="' + el.id + '"]');
        var name = lab ? lab.childNodes[0].textContent.replace(/\s*\*\s*$/, '').trim() : '';
        var grp = el.closest('.svc-detail');
        if (grp && form.classList.contains('multi-svc')) name = grp.getAttribute('data-svc') + ': ' + name;
        rows.push([name, el.value.trim()]);
      });
      if (!rows.length) return;
      var sec = document.createElement('section');
      var h = document.createElement('h3');
      h.textContent = title;
      sec.appendChild(h);
      var dl = document.createElement('dl');
      rows.forEach(function (r) {
        if (r[0]) { var dt = document.createElement('dt'); dt.textContent = r[0]; dl.appendChild(dt); }
        var dd = document.createElement('dd'); dd.textContent = r[1]; dl.appendChild(dd);
      });
      sec.appendChild(dl);
      box.appendChild(sec);
    });
    return box;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = form.elements['message'];
    var tel = form.elements['Telefon'];
    var mail = form.elements['email'];
    var hint = document.getElementById('kontakt-hint');
    var checked = form.querySelectorAll('input[name="leistung"]:checked');
    if (tileGrid && !checked.length) {
      showTileErr(true);
      tileGrid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (tel && mail && !tel.value.trim() && !mail.value.trim()) {
      if (hint) { hint.textContent = 'Bitte Telefon oder E-Mail eintragen, damit wir Sie erreichen.'; hint.classList.add('is-err'); hint.style.display = ''; }
      tel.focus({ preventScroll: true });
      tel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (hint) { hint.style.display = 'none'; }
    var leistungen = Array.prototype.map.call(checked, function (c) { return c.value; }).join(', ');
    var data = new FormData();
    data.append('Leistung', leistungen || '(keine Angabe)');
    new FormData(form).forEach(function (v, k) { if (k !== 'leistung') data.append(k, v); });
    var kundeName = (form.elements['name'] && form.elements['name'].value.trim()) || '';
    btn.disabled = true;
    btn.textContent = 'Wird gesendet …';
    fetch(form.action, { method: 'POST', body: data, headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok && j.success, j: j }; }); })
      .then(function (res) {
        if (res.ok) {
          trackEvent('contact_form_submit', { form_id: 'anfrage-form', method: 'mail', herkunft: (form.elements['Gefunden über'] || {}).value || '', transport_type: 'beacon' });
          var summary = buildSummary();
          form.reset();
          say('Danke, Ihre Anfrage ist angekommen! Jetzt noch Fotos schicken, dann können wir Ihr Projekt schneller einschätzen.', true);
          var waText = 'Hallo, ich habe gerade das Formular auf Ihrer Website ausgefüllt' +
            (kundeName ? ' (' + kundeName + ')' : '') + '. Hier meine Fotos:';
          var wa = document.createElement('a');
          wa.className = 'btn btn-wa';
          wa.id = 'wa-fotos';
          wa.href = 'https://wa.me/4915142814446?text=' + encodeURIComponent(waText);
          wa.rel = 'noopener';
          wa.textContent = 'Fotos per WhatsApp senden';
          status.appendChild(document.createElement('br'));
          status.appendChild(wa);
          btn.textContent = 'Gesendet';
          Array.prototype.forEach.call(form.querySelectorAll('.form-groups, .form-grid, .form-actions, .form-note:not(.form-status)'),
            function (el) { el.style.display = 'none'; });
          if (summary) status.insertAdjacentElement('afterend', summary);
          if (bar) bar.style.width = '100%';
          status.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          throw new Error('send failed');
        }
      })
      .catch(function () {
        btn.disabled = false;
        btn.textContent = 'Anfrage senden';
        say('Das hat leider nicht geklappt. Bitte schreiben Sie uns per WhatsApp oder an info@handwerkfrobel.de.', false);
      });
  });
})();

// PU-Projektcheck mobil: kompakter Einstieg am bestehenden Formularabschnitt.
(function () {
  var section = document.getElementById('pu-projektfrage');
  var desktop = document.getElementById('pu-desktop-form');
  if (!section || !desktop || !desktop.parentElement) return;
  var styles = document.createElement('style');
  styles.textContent = " #pu-projektfrage.pu-mobile-ready #pu-desktop-form{display:none}\n #pu-projektfrage .pu-check-preview{display:block}\n\n#pu-projektfrage{background:var(--ink);padding-block:26px 34px;text-align:left}\n.pu-check-preview{max-width:470px;margin:0 auto}\n.pu-check-preview summary{display:flex;align-items:center;justify-content:space-between;gap:12px;list-style:none;min-height:48px;color:#B4521F;font-size:19px;font-weight:700;line-height:1.28;text-decoration:underline;text-underline-offset:.2em;cursor:pointer}\n.pu-check-preview summary::-webkit-details-marker{display:none}\n.pu-check-preview summary::after{content:\"\";width:8px;height:8px;margin-right:2px;flex:none;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg)}\n.pu-check-preview[open] summary::after{transform:translateY(2px) rotate(225deg)}\n.project-panel{margin-top:10px;padding:15px;border:1px solid var(--line-inv);border-radius:14px;color:var(--fg-inv)}\n.project-panel [hidden]{display:none}\n.project-panel h3{margin:0;color:var(--fg-inv);font-size:17px}\n.project-panel p{margin:6px 0 12px;color:var(--muted-inv);font-size:15px;line-height:1.4}\n.project-panel textarea{min-height:72px;height:72px;display:block;width:100%;font-size:16px}\n.project-panel form label{font-size:14px}\n.project-panel .field{margin-bottom:10px}\n.project-panel input{min-height:44px}\n.project-panel .btn{min-height:44px;font-size:15px}\n.project-panel .green{color:#fff;background:#1C6849;border:1px solid #388364;gap:8px}\n.project-panel .back{border:0;background:none;color:var(--muted-inv);padding:0 0 9px;min-height:36px;font:inherit;font-size:14px;cursor:pointer}\n.project-panel .return-form{margin-top:12px}\n.project-panel .reply{margin-top:12px}\n.project-panel .or{display:flex;align-items:center;gap:11px;color:var(--muted-inv);font-size:13px;margin:10px 0 8px}\n.project-panel .or::before,.project-panel .or::after{content:\"\";height:1px;background:var(--line-inv);flex:1}\n@media(max-width:680px){.pu-vorteile:has(+ #pu-projektfrage){min-block-size:0;padding-bottom:14px}}\n\n .pu-check-preview .form-actions{margin-top:8px}\n .pu-check-preview .form-status{margin:8px 0 0;padding:10px;border-radius:10px}\n .pu-check-preview .form-status.ok{color:#14532d}\n .pu-check-preview .form-status.err{color:#991b1b}\n\n@media(min-width:681px){#pu-projektfrage.pu-mobile-ready{padding-block:52px}#pu-projektfrage .pu-check-preview{max-width:632px}#pu-projektfrage .project-panel{padding:20px}}";
  document.head.appendChild(styles);
  desktop.insertAdjacentHTML('beforebegin', "<details class=\"pu-check-preview\">\n<summary>Passt ein fugenloser PU-Boden zu meinem Projekt?</summary>\n<div class=\"project-panel\">\n<div class=\"write-view\">\n<h3>Fragen oder Unklarheiten?</h3>\n<p>Ob Untergrund, Ablauf oder Kosten – Ersteinschätzung für Ihr Projekt erhalten.</p>\n<form id=\"pu-mobile-question-form\" method=\"POST\" aria-label=\"Frage zum PU-Boden\"><input type=\"hidden\" name=\"Anfrageweg\" value=\"PU-Projektcheck – Frage\"><input type=\"hidden\" name=\"subject\" value=\"Neue PU-Projektfrage – Handwerk Frobel\"><input type=\"checkbox\" name=\"botcheck\" tabindex=\"-1\" autocomplete=\"off\" hidden aria-hidden=\"true\">\n<div class=\"field\"><textarea id=\"preview-question\" name=\"Projektbeschreibung\" aria-label=\"Ihre Frage\" placeholder=\"Ihre Frage\" required></textarea></div>\n<div class=\"reply\" hidden><div class=\"field\"><label for=\"preview-contact\">Telefon oder E-Mail für die Antwort</label><input id=\"preview-contact\" name=\"Kontakt\" type=\"text\" autocomplete=\"on\" disabled required></div><div class=\"form-actions\"><button class=\"btn btn-primary\" type=\"submit\">Ersteinschätzung erhalten</button></div></div>\n<p class=\"form-status\" role=\"status\" aria-live=\"polite\" hidden></p></form>\n<div class=\"or\">Oder</div>\n<button type=\"button\" class=\"btn green open-call\"><svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 11.2 19a19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-2.9-8.6A2 2 0 0 1 4.3 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8.3 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.4 1.9.6 2.9.7a2 2 0 0 1 1.4 2z\"/></svg>Rückruf vereinbaren</button>\n</div>\n<div class=\"call-view\" hidden>\n<button class=\"back\" type=\"button\">‹ Zurück zur Frage</button><h3>Rückruf vereinbaren</h3>\n<form id=\"pu-mobile-callback-form\" method=\"POST\" class=\"return-form\" aria-label=\"Rückruf\"><input type=\"hidden\" name=\"Anfrageweg\" value=\"PU-Projektcheck – Rückruf\"><input type=\"hidden\" name=\"subject\" value=\"Neue PU-Rückrufanfrage – Handwerk Frobel\"><input type=\"checkbox\" name=\"botcheck\" tabindex=\"-1\" autocomplete=\"off\" hidden aria-hidden=\"true\">\n<div class=\"field\"><label for=\"preview-name\">Ihr Name</label><input id=\"preview-name\" name=\"Name\" type=\"text\" autocomplete=\"name\" required></div>\n<div class=\"field\"><label for=\"preview-phone\">Ihre Telefonnummer</label><input id=\"preview-phone\" name=\"Kontakt\" type=\"tel\" autocomplete=\"tel\" required></div>\n<div class=\"field\"><label for=\"preview-time\">Wann erreichen wir Sie am besten?</label><input id=\"preview-time\" name=\"Bevorzugte Rückrufzeit\" type=\"text\" placeholder=\"z. B. werktags ab 16 Uhr\"></div>\n<div class=\"form-actions\"><button class=\"btn green\" type=\"submit\">Rückruf anfragen</button></div><p class=\"form-status\" role=\"status\" aria-live=\"polite\" hidden></p>\n</form>\n</div>\n</div></details>");
  section.classList.add('pu-mobile-ready');
})();

// PU-Check: eigenständige Direktanfrage auf der PU-Seite; alte #pu-check-Links bleiben funktionsfähig.
(function () {
  function initProjectCheck(form, fixed, options) {
  options = options || {};
  var section = fixed ? form : document.getElementById('pu-quick-check');
  if (!form || !section) return;
  var triggers = fixed ? [] : document.querySelectorAll('.pu-check-trigger');
  var close = form.querySelector('.pu-check-close');
  var contact = form.elements['Kontakt'];
  var status = form.querySelector('.form-status');
  var btn = form.querySelector('button[type="submit"]');
  var initialButtonLabel = btn.textContent;
  var lastTrigger = null;
  var title = document.getElementById('pu-quick-title');
  var entryPoint = fixed ? (form.id === 'pu-tile-form' ? 'fliesen' : (options.entryPoint || 'projektfrage')) : 'hero';
  var source = form.elements['Anfrageweg'];
  var started = false;
  var sending = false;
  var delivered = false;

  function setOpen(open, scroll) {
    section.hidden = !open;
    Array.prototype.forEach.call(triggers, function (a) {
      a.setAttribute('aria-expanded', open && a === lastTrigger ? 'true' : 'false');
    });
    if (open && scroll) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (!open && lastTrigger) lastTrigger.focus({ preventScroll: true });
  }
  function openAt(trigger) {
    if (trigger) {
      lastTrigger = trigger;
      var row = trigger.closest('.pu-cta-row');
      if (row) {
        var note = row.nextElementSibling;
        var anchor = note && note.classList.contains('pu-cta-note') ? note : row;
        if (anchor.nextElementSibling !== section) anchor.insertAdjacentElement('afterend', section);
      }
      entryPoint = trigger.getAttribute('data-check-context') || 'hero';
      if (source) source.value = entryPoint === 'fliesen' ? 'Fliesen-Projektcheck' : 'PU-Projektcheck';
      if (title) title.textContent = trigger.getAttribute('data-check-title') || 'Kurzer PU-Projektcheck';
    }
    setOpen(true, true);
  }
  function checkHash() {
    if (location.hash === '#pu-check') {
      var tileForm = document.getElementById('pu-tile-form');
      if (tileForm && tileForm.offsetWidth) {
        tileForm.scrollIntoView({block:'start'});
        return;
      }
      openAt(document.querySelector('.pu-check-trigger[data-check-context="fliesen"]') || triggers[0]);
    } else if (location.hash === '#pu-quick-check') {
      openAt(lastTrigger || triggers[0]);
    }
  }
  Array.prototype.forEach.call(triggers, function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      if (!section.hidden && lastTrigger === a) {
        setOpen(false, false);
        return;
      }
      openAt(a);
      trackEvent('pu_check_open', { form_id: 'pu-check-form', entry_point: entryPoint });
    });
  });
  if (close) close.addEventListener('click', function () { setOpen(false, false); });
  if (!fixed) {
    checkHash();
    window.addEventListener('hashchange', checkHash);
  }

  function say(message, ok) {
    status.textContent = message;
    status.className = 'form-status ' + (ok ? 'ok' : 'err');
    status.hidden = false;
  }
  function contactKind(value) {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'email';
    if (/^[+\d\s()\-./]+$/.test(value) && value.replace(/\D/g, '').length >= 6) return 'Telefon';
    return '';
  }
  contact.addEventListener('input', function () { contact.setCustomValidity(''); });
  form.addEventListener('input', function () {
    if (started) return;
    started = true;
    trackEvent('form_start', { form_id: 'pu-check-form', entry_point: entryPoint });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending || delivered) return;
    var value = contact.value.trim();
    var kind = contactKind(value);
    if (!kind || (options.phoneOnly && kind !== 'Telefon')) {
      contact.setCustomValidity(options.phoneOnly ? 'Bitte geben Sie eine gültige Telefonnummer ein.' : 'Bitte geben Sie eine gültige Telefonnummer oder E-Mail-Adresse ein.');
      contact.reportValidity();
      return;
    }
    contact.setCustomValidity('');
    var data = new FormData(form);
    var delivery = options.useExistingDelivery ? document.getElementById('pu-desktop-form') : form;
    if (!delivery) return;
    if (delivery !== form) {
      // Reuse the already configured recipient and sender of this page.
      ['access_key', 'from_name', 'Leistung'].forEach(function (name) {
        data.set(name, delivery.elements[name].value);
      });
    }
    data.set(kind, value);
    sending = true;
    btn.disabled = true;
    btn.textContent = 'Wird gesendet …';
    status.hidden = true;
    fetch(delivery.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json().then(function (j) { return r.ok && j.success; }); })
      .then(function (ok) {
        if (!ok) throw new Error('send failed');
        delivered = true;
        trackEvent('contact_form_submit', { form_id: 'pu-check-form', method: 'mail', entry_point: entryPoint, transport_type: 'beacon' });
        form.reset();
        btn.textContent = 'Anfrage gesendet';
        Array.prototype.forEach.call(form.querySelectorAll('.field, .pu-check-row, .form-actions, .form-note'), function (el) { el.hidden = true; });
        say(options.successMessage || 'Vielen Dank! Ihre Anfrage ist angekommen. Wir melden uns in der Regel innerhalb von 24 Stunden mit einer ersten Einschätzung oder zur Terminabstimmung.', true);
        status.scrollIntoView({ behavior: 'smooth', block: 'center' });
      })
      .catch(function () {
        sending = false;
        btn.disabled = false;
        btn.textContent = options.keepButtonLabel ? initialButtonLabel : 'Einschätzung anfordern';
        say('Die Anfrage konnte nicht übermittelt werden. Bitte versuchen Sie es erneut oder melden Sie sich direkt per WhatsApp oder Telefon.', false);
        status.scrollIntoView({ behavior: 'smooth', block: 'center' });
        trackEvent('pu_check_error', { form_id: 'pu-check-form', entry_point: entryPoint });
      });
  });
  }
  initProjectCheck(document.getElementById('pu-check-form'), false);
  initProjectCheck(document.getElementById('pu-desktop-form'), true);
  initProjectCheck(document.getElementById('pu-tile-form'), true);
  initProjectCheck(document.getElementById('pu-mobile-question-form'), true, {
    keepButtonLabel: true,
    useExistingDelivery: true
  });
  initProjectCheck(document.getElementById('pu-mobile-callback-form'), true, {
    entryPoint: 'projektfrage-rueckruf',
    phoneOnly: true,
    useExistingDelivery: true,
    keepButtonLabel: true,
    successMessage: 'Vielen Dank! Ihre Rückrufanfrage ist angekommen. Wir melden uns zu Ihrer gewünschten Zeit, wenn es möglich ist.'
  });

})();

// Fußbereich: Social-Media-Zeile, Pflicht-Links immer sichtbar, am Handy Leistungen/Kontakt zum Aufklappen
(function () {
  var grid = document.querySelector('footer .foot-grid');
  var bottom = document.querySelector('footer .foot-bottom');
  if (!grid || !bottom || grid.children.length < 4) return;
  var cols = grid.children;
  var mehr = cols[3];

  // Impressum, Datenschutz, Cookie-Einstellungen in die untere Zeile (Knoten werden verschoben, Klick-Funktionen bleiben)
  var legal = document.createElement('nav');
  legal.className = 'foot-legal';
  legal.setAttribute('aria-label', 'Rechtliches');
  Array.prototype.forEach.call(mehr.querySelectorAll('a'), function (a) {
    if (/jobs|impressum|datenschutz/.test(a.getAttribute('href') || '')) legal.appendChild(a);
  });
  bottom.insertBefore(legal, bottom.children[1] || null);

  // Social Media als Knöpfe
  var tiktok = mehr.querySelector('a[href*="tiktok"]');
  if (tiktok) {
    var soc = document.createElement('div');
    soc.className = 'foot-social';
    var t = document.createElement('p');
    t.className = 'foot-social-title';
    t.textContent = 'Social Media';
    soc.appendChild(t);
    tiktok.className = 'soc soc-tiktok';
    tiktok.setAttribute('aria-label', 'Handwerk Frobel auf TikTok');
    tiktok.setAttribute('target', '_blank');
    tiktok.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg><span>TikTok</span>';
    var row = document.createElement('div');
    row.className = 'foot-social-row';
    row.appendChild(tiktok);
    var fb = document.createElement('a');
    fb.className = 'soc soc-facebook';
    fb.href = 'https://www.facebook.com/profile.php?id=61594608973498';
    fb.rel = 'noopener';
    fb.target = '_blank';
    fb.setAttribute('aria-label', 'Handwerk Frobel auf Facebook');
    fb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fff"/><path fill="#1877F2" d="M13.4 21.9v-7.4h2.5l.4-2.9h-2.9V9.8c0-.8.3-1.4 1.5-1.4h1.5V5.8c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.1H8v2.9h2.5v7.4z"/></svg><span>Facebook</span>';
    row.appendChild(fb);
    var ig = document.createElement('a');
    ig.className = 'soc soc-instagram';
    ig.href = 'https://www.instagram.com/handwerk_frobel/';
    ig.rel = 'noopener';
    ig.target = '_blank';
    ig.setAttribute('aria-label', 'Handwerk Frobel auf Instagram');
    ig.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="#fff" stroke="none"/></svg><span>Instagram</span>';
    row.appendChild(ig);
    row.insertBefore(fb, tiktok); // Reihenfolge: Facebook, TikTok, Instagram
    soc.appendChild(row);
    grid.insertAdjacentElement('afterend', soc);
  }

  // Spalte „Mehr" ist danach leer bis auf „Angebot anfragen" (steht oben im Menü) und fällt weg
  mehr.style.display = 'none';
  grid.classList.add('foot-grid-3');

  // Leistungen und Kontakt: Überschrift als Knopf zum Aufklappen (wirkt nur am Handy)
  [cols[1], cols[2]].forEach(function (col) {
    var h = col.querySelector('h4');
    if (!h) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'foot-toggle';
    b.setAttribute('aria-expanded', 'false');
    b.textContent = h.textContent;
    h.textContent = '';
    h.appendChild(b);
    b.addEventListener('click', function () {
      var open = col.classList.toggle('is-open');
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
})();

// Startseite: Gewerk-Umschalter im Hero und aufklappbares Kurzformular
(function () {
  var img = document.getElementById('hero-d-img');
  var tabs = document.querySelectorAll('.hd-tab');
  Array.prototype.forEach.call(tabs, function (btn) {
    btn.addEventListener('click', function () {
      Array.prototype.forEach.call(tabs, function (b) {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      img.src = btn.getAttribute('data-img');
      img.alt = btn.getAttribute('data-alt');
      var more = document.getElementById('hero-d-more');
      more.setAttribute('href', btn.getAttribute('data-page'));
      more.textContent = btn.querySelector('.hd-tab-label').textContent + ' ansehen →';
    });
  });

  var toggle = document.getElementById('fs-toggle');
  var panel = document.getElementById('fs-panel');
  var form = document.getElementById('start-form');
  if (!toggle || !panel || !form) return;

  toggle.addEventListener('click', function () {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
  });

  var status = document.getElementById('fs-status');
  var submit = form.querySelector('button[type="submit"]');
  var label = submit.textContent;
  var started = false;

  form.addEventListener('input', function () {
    if (started) return;
    started = true;
    trackEvent('form_start', { form_id: 'start-form' });
  });

  function say(msg, ok) {
    status.textContent = msg;
    status.className = 'fs-status' + (ok ? '' : ' err');
    status.hidden = false;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = new FormData(form);
    var contact = form.elements['kontakt'].value.trim();
    if (/@/.test(contact)) data.set('email', contact);
    submit.disabled = true;
    submit.textContent = 'Wird gesendet …';
    fetch(form.action, { method: 'POST', body: data, headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json().then(function (j) { return r.ok && j.success; }); })
      .then(function (ok) {
        if (!ok) throw new Error('send failed');
        trackEvent('contact_form_submit', { form_id: 'start-form', method: 'mail', transport_type: 'beacon' });
        form.reset();
        submit.textContent = 'Gesendet';
        say('Danke, Ihre Anfrage ist angekommen. Wir melden uns in der Regel innerhalb von 24 Stunden.', true);
      })
      .catch(function () {
        submit.disabled = false;
        submit.textContent = label;
        say('Das hat leider nicht geklappt. Bitte schreiben Sie uns per WhatsApp oder an info@handwerkfrobel.de.', false);
      });
  });
})();

// PU-Projektcheck mobil: Schreib- und Rückrufweg im selben Kasten.
(function () {
  var check = document.querySelector('#pu-projektfrage .pu-check-preview');
  if (!check) return;
  var write = check.querySelector('.write-view');
  var call = check.querySelector('.call-view');
  var question = check.querySelector('#preview-question');
  var reply = check.querySelector('.reply');
  var contact = check.querySelector('#preview-contact');
  var callButton = check.querySelector('.open-call');
  var back = check.querySelector('.back');
  question.addEventListener('input', function () {
    if (!question.value.trim()) return;
    reply.hidden = false;
    contact.disabled = false;
  });
  callButton.addEventListener('click', function () {
    write.hidden = true;
    call.hidden = false;
    back.focus({ preventScroll: true });
  });
  back.addEventListener('click', function () {
    write.hidden = false;
    call.hidden = true;
    callButton.focus({ preventScroll: true });
  });
})();
