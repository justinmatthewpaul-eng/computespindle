/* Compute Spindle - analytics.
 * One file for all tracking. Loaded in <head> on every page.
 *
 * POSTHOG_KEY is the live Compute Spindle project key (PostHog US region,
 * project 807807, organization "Compute Spindle"). It is a public write-only
 * key: it is meant to ship in client-side code. If it is ever set back to
 * phc_REPLACE_ME, nothing is sent and events only go to the console.
 */
(function () {
  'use strict';

  var POSTHOG_KEY = 'phc_oaNtnMWZvCJPeM2ZTAQWizmU27kU8ZSHmL52Tthkh9DC';
  var POSTHOG_HOST = 'https://us.i.posthog.com';
  var LIVE = POSTHOG_KEY !== 'phc_REPLACE_ME';

  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'rdt_cid'];
  var UTM_STORE = 'ds_utm';
  var CONSENT_STORE = 'ds_cookie_choice';

  function storeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }

  /* ---- UTM capture: keep the latest campaign params seen, plus first landing page ---- */
  function readUtm() {
    var saved = {};
    try { saved = JSON.parse(storeGet(UTM_STORE) || '{}') || {}; } catch (e) { saved = {}; }
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return saved; }
    var found = {};
    var any = false;
    UTM_KEYS.forEach(function (k) {
      var v = params.get(k);
      if (v) { found[k] = v.slice(0, 200); any = true; }
    });
    if (any) {
      found.utm_landing_page = window.location.pathname;
      found.utm_captured_at = new Date().toISOString();
      storeSet(UTM_STORE, JSON.stringify(found));
      return found;
    }
    return saved;
  }
  var utm = readUtm();

  /* ---- PostHog snippet (official loader) ---- */
  /* eslint-disable */
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
  /* eslint-enable */

  if (LIVE) {
    window.posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      person_profiles: 'identified_only',
      autocapture: true,
      capture_pageview: false,          /* fired manually below so UTMs ride along */
      capture_pageleave: true,
      disable_session_recording: false, /* session recording ON */
      session_recording: {
        maskAllInputs: true,            /* never record what people type */
        maskTextSelector: '[data-ph-mask]'
      },
      opt_out_capturing_by_default: storeGet(CONSENT_STORE) === 'declined'
    });
    if (Object.keys(utm).length) { window.posthog.register(utm); }
    window.posthog.capture('$pageview', utm);
  }

  /* ---- Public helpers used by site.js ---- */
  window.DS = window.DS || {};
  window.DS.getUtm = function () { var c = {}; for (var k in utm) { if (Object.prototype.hasOwnProperty.call(utm, k)) { c[k] = utm[k]; } } return c; };
  window.DS.track = function (event, props) {
    props = props || {};
    if (LIVE && window.posthog && typeof window.posthog.capture === 'function') {
      window.posthog.capture(event, props);
    } else if (window.console) {
      window.console.info('[analytics placeholder]', event, props);
    }
  };
  window.DS.consent = function (choice) {
    storeSet(CONSENT_STORE, choice);
    if (!LIVE || !window.posthog) { return; }
    if (choice === 'declined') { window.posthog.opt_out_capturing(); }
    else { window.posthog.opt_in_capturing(); }
  };
  window.DS.consentChoice = function () { return storeGet(CONSENT_STORE); };

  /* =====================================================================
   * AD PLATFORM TAGS - all OFF.
   * Enable only after JP approves ads.
   * Each block also needs a line added to privacy.html before it goes live.
   * ===================================================================== */

  /* --- Google Ads tag (gtag.js) - enable only after JP approves ads ---
  (function () {
    var GOOGLE_ADS_ID = 'AW-XXXXXXXXXX';
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GOOGLE_ADS_ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GOOGLE_ADS_ID);
    // Conversion example (call from site.js on form success):
    // window.gtag('event', 'conversion', { send_to: GOOGLE_ADS_ID + '/CONVERSION_LABEL' });
  })();
  */

  /* --- Meta Pixel - enable only after JP approves ads ---
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
  n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
  document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', 'META_PIXEL_ID');
  fbq('track', 'PageView');
  // On form success: fbq('track', 'Lead');
  */

  /* --- Reddit Pixel - enable only after JP approves ads ---
  !function(w,d){if(!w.rdt){var p=w.rdt=function(){p.sendEvent?p.sendEvent.apply(p,arguments):p.callQueue.push(arguments)};p.callQueue=[];var t=d.createElement("script");t.src="https://www.redditstatic.com/ads/pixel.js",t.async=!0;var s=d.getElementsByTagName("script")[0];s.parentNode.insertBefore(t,s)}}(window,document);
  rdt('init', 'REDDIT_PIXEL_ID');
  rdt('track', 'PageVisit');
  // On form success: rdt('track', 'Lead');
  */
})();
