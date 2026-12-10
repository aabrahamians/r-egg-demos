/* R–egg client analytics: GA4 + PostHog, one tiny fan-out.
   - Only runs on r-egg.com (never on previews, localhost or GitHub Pages).
   - Honours Do Not Track and Global Privacy Control.
   - Trackers load asynchronously and never block or shift the page.
   - Never throws: if either tracker is blocked, the site behaves exactly the same.
   - Sends no personal data: event names + small anonymous parameters only. */
(function () {
  'use strict';
  var GA_ID = 'G-MPWMCE18Q3';
  var PH_KEY = 'phc_Ui8dPR3d9p7RnweDz4AjcjMPck9G2vnkGIan52cX4R3', PH_HOST = 'https://us.i.posthog.com';
  var log = [];
  var testRun = !!window.__REGG_TEST__;   // set by my end-to-end tests only; lets PostHog accept headless Chrome and tags the traffic
  var automated = !!navigator.webdriver || testRun;
  var variant = (/[?&]calm=1(&|$)/.test(location.search) && !/[?&]exp=1(&|$)/.test(location.search)) ? 'winter-calm' : 'winter-ice';   // design variant: winter-ice is the default (aurora, blizzard, ice-sealed egg); ?calm=1 is the calmer winter look; ?exp=1 is an alias of the default
  var enabled = /^(www\.)?r-egg\.com$/.test(location.hostname) &&
    navigator.doNotTrack !== '1' && window.doNotTrack !== '1' && !navigator.globalPrivacyControl;

  function clean(p) {
    var o = {}; if (!p) return o;
    for (var k in p) { var v = p[k]; if (v == null) continue; var t = typeof v;
      if (t === 'number') { if (isFinite(v)) o[k] = Math.round(v * 100) / 100; }
      else if (t === 'boolean') o[k] = v;
      else if (t === 'string') o[k] = v.slice(0, 60); }
    return o;
  }
  function track(name, params) {
    try {
      var p = clean(params); log.push({ t: Date.now(), name: name, params: p }); if (log.length > 300) log.shift();
      if (!enabled) return;
      try { window.gtag && window.gtag('event', name, p); } catch (e) {}
      try { window.posthog && window.posthog.capture(name, p); } catch (e) {}
    } catch (e) {}
  }
  window.REGG_A = { track: track, log: log, enabled: enabled };

  // ---- time on page: visible seconds only, milestones 15/30/60/120 ----
  var MILESTONES = [15, 30, 60, 120], seen = 0, shown = 0, lastT = performance.now();
  var tick = setInterval(function () {
    var now = performance.now(), dt = now - lastT; lastT = now;
    if (document.visibilityState !== 'visible') return;
    shown += Math.min(dt, 10000) / 1000;   // robust to timer throttling
    while (seen < MILESTONES.length && shown >= MILESTONES[seen]) { track('time_on_page', { seconds: MILESTONES[seen] }); seen++; }
    if (seen >= MILESTONES.length) clearInterval(tick);
  }, 1000);

  if (!enabled) return;

  // ---- trackers: queue-safe stubs first; real libraries arrive asynchronously ----
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('set', automated ? { site: 'r-egg', variant: variant, traffic_type: 'automated' } : { site: 'r-egg', variant: variant });
  gtag('config', GA_ID, { transport_type: 'beacon' });

  (function (t, e) { var o, n, p, r; e.__SV || (window.posthog = e, e._i = [], e.init = function (i, s, a) { function g(t, e) { var o = e.split("."); 2 == o.length && (t = t[o[0]], e = o[1]), t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; } (p = t.createElement("script")).type = "text/javascript", p.crossOrigin = "anonymous", p.async = !0, p.src = s.api_host.replace(".i.posthog.com", "-assets.i.posthog.com") + "/static/array.js", (r = t.getElementsByTagName("script")[0]).parentNode.insertBefore(p, r); var u = e; for (void 0 !== a ? u = e[a] = [] : a = "posthog", u.people = u.people || [], u.toString = function (t) { var e = "posthog"; return "posthog" !== a && (e += "." + a), t || (e += " (stub)"), e; }, u.people.toString = function () { return u.toString(1) + ".people (stub)"; }, o = "init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag isFeatureEnabled reloadFeatureFlags on onFeatureFlags onSessionId identify setPersonProperties reset get_distinct_id get_session_id set_config startSessionRecording stopSessionRecording captureException opt_in_capturing opt_out_capturing".split(" "), n = 0; n < o.length; n++) g(u, o[n]); e._i.push([i, s, a]); }, e.__SV = 1); })(document, window.posthog || []);
  try {
    window.posthog.init(PH_KEY, {
      api_host: PH_HOST,
      defaults: '2025-05-24',
      person_profiles: 'identified_only',   // anonymous events only; no person profiles are ever created
      capture_dead_clicks: true,            // dead-click capture for r-egg only (client-side, not project-wide)
      capture_performance: { web_vitals: true },
      enable_heatmaps: true,
      disable_session_recording: false,     // the project only records URLs matching r-egg.com
      session_recording: { maskAllInputs: true },
      respect_dnt: true,
      opt_out_useragent_filter: testRun    // real visitors: PostHog's bot filter stays on
    });
    window.posthog.register({ site: 'r-egg', automated: automated, variant: variant });
  } catch (e) {}

  function loadGA() { try { var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID; document.head.appendChild(s); } catch (e) {} }
  var go = function () { loadGA(); };
  if ('requestIdleCallback' in window) { if (document.readyState === 'complete') requestIdleCallback(go, { timeout: 2500 }); else addEventListener('load', function () { requestIdleCallback(go, { timeout: 2500 }); }); }
  else addEventListener('load', function () { setTimeout(go, 300); });
})();
