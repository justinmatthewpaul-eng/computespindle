/* Compute Spindle - site behaviour: nav, CTA tracking, form stubs, copy email, cookie notice. */
(function () {
  'use strict';

  var doc = document.documentElement;
  doc.classList.remove('no-js');

  function track(event, props) {
    if (window.DS && typeof window.DS.track === 'function') { window.DS.track(event, props); }
  }
  function utm() {
    return (window.DS && typeof window.DS.getUtm === 'function') ? window.DS.getUtm() : {};
  }
  function assign(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i] || {};
      for (var k in src) { if (Object.prototype.hasOwnProperty.call(src, k)) { target[k] = src[k]; } }
    }
    return target;
  }

  function ready(fn) {
    if (document.readyState !== 'loading') { fn(); } else { document.addEventListener('DOMContentLoaded', fn); }
  }

  ready(function () {
    /* ---- Mobile nav ---- */
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.getElementById('site-nav');
    if (toggle && nav) {
      toggle.addEventListener('click', function () {
        var open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && nav.classList.contains('open')) {
          nav.classList.remove('open');
          toggle.setAttribute('aria-expanded', 'false');
          toggle.focus();
        }
      });
    }

    /* ---- CTA click tracking: every element with data-track ---- */
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-track]') : null;
      if (!el) { return; }
      track('cta_click', assign({
        cta: el.getAttribute('data-track'),
        label: (el.textContent || '').trim().slice(0, 80),
        href: el.getAttribute('href') || null,
        page: window.location.pathname
      }, utm()));
    });

    /* ---- Copy email buttons ---- */
    Array.prototype.forEach.call(document.querySelectorAll('[data-copy-target]'), function (btn) {
      btn.addEventListener('click', function () {
        var target = document.getElementById(btn.getAttribute('data-copy-target'));
        if (!target) { return; }
        var text = target.textContent.trim();
        var label = btn.textContent;
        function done() { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = label; }, 1500); }
        function selectIt() {
          var r = document.createRange(); r.selectNodeContents(target);
          var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        }
        try { navigator.clipboard.writeText(text).then(done, selectIt); } catch (err) { selectIt(); }
      });
    });

    /* ---- Prefill the offer form from the URL ----
     * A link like contact.html?gpus=4&class=40gb&term=monthly now fills the
     * form instead of dropping the params, so a visitor who just read a price
     * tier or clicked an ad does not retype it. Only known values are applied.
     */
    function prefillFromQuery(form) {
      var q;
      try { q = new URLSearchParams(window.location.search); } catch (err) { return; }
      if (!q || q.toString() === '') { return; }
      var gpus = (q.get('gpus') || '').replace(/[^0-9]/g, '').replace(/^0+/, '');
      var n = parseInt(gpus, 10);
      if (n >= 1 && n <= 99) {
        var g = form.querySelector('[name="gpus"]');
        if (g) { g.value = String(n); }
      }
      var cls = (q.get('class') || q.get('card_class') || '').toLowerCase();
      if (cls === '24gb' || cls === '40gb' || cls === 'not_sure') {
        var c = form.querySelector('[name="card_class"][value="' + cls + '"]');
        if (c) { c.checked = true; }
      }
      var lay = (q.get('layout') || '').toLowerCase();
      if (lay === 'one_server' || lay === 'spread_out' || lay === 'no_preference') {
        var l = form.querySelector('[name="layout"][value="' + lay + '"]');
        if (l) { l.checked = true; }
      }
      var term = (q.get('term') || '').toLowerCase();
      if (term === 'monthly' || term === '90_day' || term === 'on_demand') {
        var t = form.querySelector('[name="term"][value="' + term + '"]');
        if (t) { t.checked = true; }
      }
      var start = (q.get('start_date') || q.get('start') || '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(start)) {
        var s = form.querySelector('[name="start_date"]');
        if (s) { s.value = start; }
      }
    }
    Array.prototype.forEach.call(document.querySelectorAll('form.form'), prefillFromQuery);

    /* ---- Form stubs ----
     * <form data-event="..." data-provider="..." data-thanks="id" data-track-fields="a,b">
     * Only fields listed in data-track-fields go to analytics (never name/email).
     * Forms hand off to a prefilled email (see sendToProvider). To move to a
     * silent background submit, point sendToProvider at an activated form
     * backend and keep the email path as the fallback.
     */
    var ENQUIRY_ENDPOINT = 'https://trial.computespindle.com/enquiry';

    function sendToProvider(form, data) {
      /* Posts the enquiry to our own endpoint, which stores it, emails
         hello@computespindle.com and pings the ops channel. A visitor whose
         browser blocks the request still gets the old prefilled-email path, so
         nothing is ever reported as sent when it was not. */
      var ev = form.getAttribute('data-event');

      function byEmail() {
        var subject = ev === 'lead_magnet_signup'
          ? 'Please send me the free LLM guide'
          : 'Request an offer';
        var lines = [];
        data.forEach(function (value, key) {
          if (key === 'website') { return; }   /* honeypot */
          value = String(value).trim();
          if (value) { lines.push(key.replace(/_/g, ' ') + ': ' + value); }
        });
        var body = lines.join('\n') + '\n\nSent from ' + window.location.href;
        window.location.href = 'mailto:hello@computespindle.com'
          + '?subject=' + encodeURIComponent(subject)
          + '&body=' + encodeURIComponent(body);
        return { ok: true, provider: 'email' };
      }

      if (!window.fetch || !window.URLSearchParams) {
        return Promise.resolve(byEmail());
      }
      var payload = new URLSearchParams();
      payload.append('event', ev || 'offer_request');
      data.forEach(function (value, key) {
        value = String(value).trim();
        if (value) { payload.append(key, value); }
      });
      return fetch(ENQUIRY_ENDPOINT, {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: payload.toString()
      }).then(function (res) {
        if (!res.ok) { throw new Error('http ' + res.status); }
        return { ok: true, provider: 'form' };
      }).catch(function () {
        return byEmail();
      });
    }

    Array.prototype.forEach.call(document.querySelectorAll('form[data-event]'), function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (typeof form.checkValidity === 'function' && !form.checkValidity()) {
          if (typeof form.reportValidity === 'function') { form.reportValidity(); }
          return;
        }
        var data = new FormData(form);
        var trap = form.querySelector('.hp input');
        if (trap && trap.value) { return; } /* bot filled the honeypot */

        var props = { page: window.location.pathname, provider: form.getAttribute('data-provider') };
        (form.getAttribute('data-track-fields') || '').split(',').forEach(function (name) {
          name = name.trim();
          if (!name) { return; }
          var all = data.getAll(name).filter(Boolean);
          if (all.length) { props[name] = all.length > 1 ? all.join(', ') : all[0]; }
        });
        assign(props, utm());

        var btn = form.querySelector('[type="submit"]');
        if (btn) { btn.disabled = true; }

        sendToProvider(form, data).then(function (res) {
          track(form.getAttribute('data-event'), props);
          /* Google Ads conversion: a quote request is the action we pay for */
          if (form.getAttribute('data-event') === 'offer_request' && typeof window.gtag === 'function') {
            window.gtag('event', 'conversion', {
              send_to: 'AW-18633031815/Q3fsCJafy8wdEIeB9rRF',
              value: 1.0,
              currency: 'USD'
            });
          }
          var thanks = document.getElementById(form.getAttribute('data-thanks'));
          if (thanks) {
            /* Two truths, one block: say "we have it" only when our endpoint
               took it, and "press send" when the mail app had to be used. */
            var byForm = !res || res.provider !== 'email';
            var got = thanks.querySelector('[data-thanks-form]');
            var mailed = thanks.querySelector('[data-thanks-email]');
            if (got) { got.hidden = !byForm; }
            if (mailed) { mailed.hidden = byForm; }
            form.hidden = true;
            thanks.hidden = false;
            thanks.focus();
          }
        }, function () {
          if (btn) { btn.disabled = false; }
        });
      });
    });

    /* ---- Cookie notice ---- */
    var choice = window.DS && window.DS.consentChoice ? window.DS.consentChoice() : null;
    function showNotice() {
      if (document.querySelector('.cookie-notice')) { return; }
      var box = document.createElement('div');
      box.className = 'cookie-notice';
      box.setAttribute('role', 'region');
      box.setAttribute('aria-label', 'Cookie notice');
      box.innerHTML =
        '<p>We use analytics cookies (PostHog) to see how this site is used and improve it. ' +
        'Typed form fields are masked. <a href="privacy.html">Privacy policy</a>.</p>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn btn-primary btn-sm" data-choice="accepted">OK</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-choice="declined">Decline analytics</button>' +
        '</div>';
      box.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-choice]') : null;
        if (!b) { return; }
        if (window.DS && window.DS.consent) { window.DS.consent(b.getAttribute('data-choice')); }
        box.parentNode.removeChild(box);
      });
      document.body.appendChild(box);
    }
    if (!choice) { showNotice(); }
    Array.prototype.forEach.call(document.querySelectorAll('[data-cookie-settings]'), function (b) {
      b.addEventListener('click', showNotice);
    });
  });
})();
