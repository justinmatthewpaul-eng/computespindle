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

    /* ---- Form stubs ----
     * <form data-event="..." data-provider="..." data-thanks="id" data-track-fields="a,b">
     * Only fields listed in data-track-fields go to analytics (never name/email).
     * Forms hand off to a prefilled email (see sendToProvider). To move to a
     * silent background submit, point sendToProvider at an activated form
     * backend and keep the email path as the fallback.
     */
    function sendToProvider(form, data) {
      /* Delivers by handing the visitor a prefilled email to hello@computespindle.com.
         No third-party form service and no account needed, and it never
         reports success for something that was not actually sent. Swap this
         for a POST to a form backend when one is activated. */
      var ev = form.getAttribute('data-event');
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
      return Promise.resolve({ ok: true, provider: 'email' });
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

        sendToProvider(form, data).then(function () {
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
