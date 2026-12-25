/* OCHAGWU Premium + MG Ads (H5 SDK).
   Isaac 25 Dec 2026: EVERY Premium app gets a 7-day FREE trial before the
   one-time payment (PDF $2.99, World Weather $1.99, others $0.99). Trial
   start timestamp persists on-device; expiry re-locks Premium features;
   free features never lock; Premium tap never dead-ends. NOTE for Store:
   also enable the 7-day trial on the durable add-on / paid Premium app
   listing in Partner Center when configuring it (parent/browser step) —
   this in-app trial needs no card and works on Android/EXE too.
   Reasonable ads on FREE version only, never Bible, never Premium/trial.
   Placement rules (anti-annoying): banner at bottom once per session after a
   short delay, never over controls; interstitial only at a natural break,
   after 3 breaks, max 1 per 5 minutes, never on first launch or in the first
   90 seconds; rewarded always user-chosen and grants a real benefit only when
   MG reports completeStatus=1. No consent = no ad SDK loads at all.
   MG H5 docs: https://doc.ad.mguwp.net/en/docs/AdSdkService/Html5UwpSdk/AdIntegrationGuide
   ShowAd(JSON {unitId, adType:3 banner/4 interstitial/6 rewarded, media, comment});
   global AdCloseEvent(param) with completeStatus/rewardId for rewarded;
   ReportAdRewardFulfillment(JSON) after issuing the reward.
   NOTE: MG requires Microsoft Store H5 apps to be ported to UWP for the SDK
   bridge; in a plain browser ShowAd may be absent — then ads simply do not
   show and no reward is faked. Verify fill in the packaged build before
   Store submission (IARC ads=Yes, listing "contains ads"). */
(function (root) {
  'use strict';
  var HOUSE_APPS = [
    { name: 'OCHAGWU Snake', tag: 'Levels, obstacles & golden fruit', id: '9PLC2J6NTM3C' },
    { name: 'OCHAGWU Unit Converter', tag: 'Units & currency, offline', id: '9NQMV59XZJN7' },
    { name: 'OCHAGWU World Weather', tag: 'Weather for the whole world', id: '9N6C6PBFS28T' },
    { name: 'Naija Weather', tag: 'All 774 LGAs covered', id: '9P0XT0TRJ2WD' },
    { name: 'OCHAGWU Calculus Calculator', tag: 'Step-by-step calculus', id: '9NZSJN27N9CV' },
    { name: 'OCHAGWU Pulse Calendar', tag: 'Plan your days, offline', id: '9PFBD8JLTW99' },
    { name: 'OCHAGWU Focus Timer', tag: 'Deep-work timer & stats', id: '9NBM6ZLMX4RF' }
  ];
  var GRACE_MS = 7 * 24 * 3600 * 1000;
  var INTERSTITIAL_COOLDOWN_MS = 5 * 60 * 1000;  // max 1 per 5 minutes
  var SESSION_WARMUP_MS = 90 * 1000;             // none in first 90 seconds
  var BANNER_DELAY_MS = 4000;
  var REWARD_PASS_MS = 24 * 3600 * 1000;
  var TRIAL_MS = 7 * 24 * 3600 * 1000;  // Isaac 25 Dec: 7-day free trial, every Premium app
  var AD_TYPES = { banner: 3, interstitial: 4, rewarded: 6 };

  function pickHouseApp(apps, selfId, dayIndex) {
    var pool = apps.filter(function (a) { return a.id !== selfId; });
    if (!pool.length) return null;
    return pool[Math.abs(dayIndex) % pool.length];
  }
  function entitlementActive(cache, now) {
    if (!cache || !cache.premium) return false;
    return (now - (cache.checkedAt || 0)) <= GRACE_MS;
  }
  function unitsOf(cfg) { return (cfg && cfg.mgUnits) || {}; }
  function canShowAds(cfg, state) {
    var u = unitsOf(cfg);
    return !!(((u.banner || u.interstitial || u.rewarded) || (cfg && cfg.adsJumboAppId)) && state && state.consent &&
              !state.premium && !state.firstLaunch && !state.rewardPass);
  }
  function canReward(cfg, state) { // user-chosen: allowed on first launch, consent still required
    return !!(unitsOf(cfg).rewarded && state && state.consent && !state.premium);
  }
  function interstitialDue(cfg, state, now, sessionStart, breaks, lastAt) {
    if (!unitsOf(cfg).interstitial || !canShowAds(cfg, state)) return false;
    if (breaks < 3) return false;                       // let them enjoy it first
    if (now - sessionStart < SESSION_WARMUP_MS) return false;
    if (lastAt && now - lastAt < INTERSTITIAL_COOLDOWN_MS) return false;
    return true;
  }
  function rewardGranted(closeParam, pendingUnitId) {
    if (!closeParam || !pendingUnitId) return false;
    return closeParam.unitId === pendingUnitId &&
           String(closeParam.completeStatus) === '1' &&
           String(closeParam.advertStatus || '1') === '1';
  }
  function gate(cfg, state, feature) {
    if (state && state.premium) return true;
    return ((cfg && cfg.freeFeatures) || []).indexOf(feature) !== -1;
  }
  function trialState(rec, now) {
    var startedAt = rec && +rec.startedAt ? +rec.startedAt : 0;
    if (!startedAt) return { status: 'none', startedAt: 0, endsAt: 0, msLeft: 0, daysLeft: 0 };
    var endsAt = startedAt + TRIAL_MS, msLeft = endsAt - now;
    if (msLeft <= 0) return { status: 'expired', startedAt: startedAt, endsAt: endsAt, msLeft: 0, daysLeft: 0 };
    return { status: 'active', startedAt: startedAt, endsAt: endsAt, msLeft: msLeft,
             daysLeft: Math.ceil(msLeft / (24 * 3600 * 1000)) };
  }
  function trialActive(rec, now) { return trialState(rec, now).status === 'active'; }
  /* One trial per device/install: starting again never extends an active
     or expired trial. Returns the (possibly unchanged) record. */
  function startTrialRec(rec, now) {
    if (rec && +rec.startedAt) return rec;
    return { startedAt: now };
  }
  function parseHelperOut(out) {
    var lines = String(out || '').trim().split(/\r?\n/);
    for (var i = lines.length - 1; i >= 0; i--) {
      try { var r = JSON.parse(lines[i]); if (r && typeof r.premium === 'boolean') return r; } catch (e) {}
    }
    return null;
  }
  function isSeparatePremium(cfg) { return !!(cfg && cfg.separatePremium); }
  function premiumStoreUrl(cfg) {
    var id = cfg && (cfg.separatePremiumStoreId || cfg.addonStoreId);
    return id ? 'https://apps.microsoft.com/detail/' + id : null;
  }
  var api = { parseHelperOut: parseHelperOut, isSeparatePremium: isSeparatePremium,
    premiumStoreUrl: premiumStoreUrl, HOUSE_APPS: HOUSE_APPS, GRACE_MS: GRACE_MS, AD_TYPES: AD_TYPES,
    INTERSTITIAL_COOLDOWN_MS: INTERSTITIAL_COOLDOWN_MS, SESSION_WARMUP_MS: SESSION_WARMUP_MS,
    REWARD_PASS_MS: REWARD_PASS_MS, pickHouseApp: pickHouseApp,
    entitlementActive: entitlementActive, canShowAds: canShowAds, canReward: canReward,
    interstitialDue: interstitialDue, rewardGranted: rewardGranted, gate: gate, TRIAL_MS: TRIAL_MS,
    trialState: trialState, trialActive: trialActive, startTrialRec: startTrialRec };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  var cfg = root.OCHAGWU_PREMIUM_CONFIG || {};
  cfg.priceUsd = cfg.priceUsd || 0.99;
  cfg.productId = cfg.productId || 'premium';
  cfg.mgUnits = cfg.mgUnits || {};
  cfg.adsJumboAppId = cfg.adsJumboAppId || ''; // AdsJumbo Web SDK fallback (Isaac 25 Dec 2026)
  cfg.freeFeatures = cfg.freeFeatures || [];
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var sessionStart = Date.now();
  var firstLaunch = !store.get('ochagwu_seen');
  store.set('ochagwu_seen', { at: sessionStart });
  var consentRec = store.get('ochagwu_ad_consent');
  var passUntil = (store.get('ochagwu_reward_pass') || {}).until || 0;
  var trialRec = store.get('ochagwu_trial');
  var trial = trialState(trialRec, Date.now());
  var state = { premium: isSeparatePremium(cfg) || entitlementActive(store.get('ochagwu_entitlement'), Date.now()) || trial.status === 'active',
                paidPremium: isSeparatePremium(cfg) || entitlementActive(store.get('ochagwu_entitlement'), Date.now()),
                trial: trial,
                consent: !!(consentRec && consentRec.yes),
                consentSet: !!consentRec, firstLaunch: firstLaunch,
                rewardPass: passUntil > Date.now(), passUntil: passUntil };
  var breaks = 0, bannerShown = false, sdkPromise = null, pendingReward = null;

  function status(msg) { var s = document.getElementById('och-ad-status'); if (s) s.textContent = msg; }

  function loadSdk() {
    if (typeof root.ShowAd === 'function') return Promise.resolve(true);
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise(function (resolve) {
      var done = false;
      var s = document.createElement('script');
      s.src = 'https://ad.mguwp.net/js/h5adsdk.js';
      s.onload = function () { if (!done) { done = true; resolve(typeof root.ShowAd === 'function'); } };
      s.onerror = function () { if (!done) { done = true; resolve(false); } };
      setTimeout(function () { if (!done) { done = true; resolve(typeof root.ShowAd === 'function'); } }, 8000);
      document.head.appendChild(s);
    });
    return sdkPromise;
  }
  function mgHostPresent() {
    return !!(root.chrome && root.chrome.webview && root.chrome.webview.hostObjects && root.chrome.webview.hostObjects.MGADSDK);
  }
  function showAdsJumbo(kind) {
    if (!cfg.adsJumboAppId || kind === 'rewarded') return Promise.resolve(false);
    return new Promise(function (resolve) {
      function go() {
        try {
          if (kind === 'banner') {
            var slot = document.getElementById('och-ad-banner');
            if (!slot) return resolve(false);
            slot.innerHTML = '<div class="adsjumbo-ad" data-app="' + cfg.adsJumboAppId + '" data-size="320x50"></div>';
            if (root.AdsJumbo && (root.AdsJumbo.refresh || root.AdsJumbo.scan)) (root.AdsJumbo.refresh || root.AdsJumbo.scan)();
            slot.addEventListener('adsjumbo:loaded', function () { resolve(true); }, { once: true });
            slot.addEventListener('adsjumbo:noad', function () { slot.style.display = 'none'; resolve(false); }, { once: true });
            setTimeout(function () { resolve(true); }, 6000);
          } else {
            root.AdsJumbo.showInterstitial({ app: cfg.adsJumboAppId, closeAfter: 5, onClose: function () {} });
            resolve(true);
          }
        } catch (e) { resolve(false); }
      }
      if (root.AdsJumbo) return go();
      var s = document.createElement('script');
      s.src = 'https://adsjumbo.com/adsjumbo-ads.js'; s.async = true;
      s.onload = go; s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
  }
  function showAd(kind, comment) {
    var unitId = cfg.mgUnits[kind];
    if (!unitId && !cfg.adsJumboAppId) return Promise.resolve(false);
    if (!mgHostPresent()) return showAdsJumbo(kind); // Neutralino/plain web: MG bridge absent
    if (!unitId) return showAdsJumbo(kind);
    return loadSdk().then(function (ok) {
      if (!ok || typeof root.ShowAd !== 'function') return showAdsJumbo(kind);
      var p = { unitId: unitId, adType: AD_TYPES[kind], media: '' };
      if (comment) p.comment = encodeURIComponent(JSON.stringify(comment));
      try { root.ShowAd(JSON.stringify(p)); return true; } catch (e) { return false; }
    });
  }

  var prevClose = root.AdCloseEvent;
  root.AdCloseEvent = function (param) {
    var obj = {};
    try { obj = typeof param === 'string' ? JSON.parse(param) : (param || {}); } catch (e) {}
    if (pendingReward && obj.unitId === cfg.mgUnits.rewarded) {
      var pending = pendingReward; pendingReward = null; // duplicate-close guard
      if (rewardGranted(obj, cfg.mgUnits.rewarded)) {
        grantReward();
        if (typeof root.ReportAdRewardFulfillment === 'function') {
          try { root.ReportAdRewardFulfillment(JSON.stringify({
            unitId: obj.unitId, rewardId: obj.rewardId || '',
            resourceId: obj.resourceId || '', materialId: obj.materialId || '' })); } catch (e) {}
        }
      } else {
        status('Ad not finished — no reward this time. Nothing lost.');
      }
      if (pending.btn) pending.btn.disabled = false;
    }
    if (typeof prevClose === 'function') { try { prevClose(param); } catch (e) {} }
  };
  root.AdClickEvent = root.AdClickEvent || function () {}; // MG may call it; we never incentivise clicks

  function grantReward() {
    if (cfg.rewardKind === 'golden-boost') {
      var n = (store.get('ochagwu_golden_boost') || {}).count || 0;
      store.set('ochagwu_golden_boost', { count: n + 1 });
      status('🎁 Golden Boost saved! Your next game starts with a golden fruit (+50).');
    } else { // pro-pass (Unit Converter): 24h ad-free + longer history
      var until = Math.max(Date.now(), state.passUntil || 0) + REWARD_PASS_MS;
      store.set('ochagwu_reward_pass', { until: until });
      state.rewardPass = true; state.passUntil = until;
      status('🎁 Pro Pass active for 24 hours: no ads + history keeps 50 conversions.');
    }
    refreshRewardBtn();
  }

  function refreshRewardBtn() {
    var b = document.getElementById('och-reward');
    if (!b) return;
    if (state.premium) { b.remove(); return; }
    b.textContent = cfg.rewardKind === 'golden-boost'
      ? '🎁 Watch ad — Golden Boost next game'
      : (state.rewardPass ? '🎁 Watch ad — extend Pro Pass +24h' : '🎁 Watch ad — 24h Pro Pass (no ads)');
  }

  root.OchagwuPremium = { config: cfg, state: state, gate: function (f) { return gate(cfg, state, f); },
    trialState: function () { return trialState(store.get('ochagwu_trial'), Date.now()); },
    startTrial: function () {
      var rec = startTrialRec(store.get('ochagwu_trial'), Date.now());
      store.set('ochagwu_trial', rec);
      state.trial = trialState(rec, Date.now());
      if (state.trial.status === 'active') state.premium = true;
      return state.trial;
    } };
  root.OchagwuAds = {
    /* Call only at a natural break (game over, copy done). Sparse by design. */
    naturalBreak: function () {
      breaks++;
      var lastAt = (store.get('ochagwu_last_interstitial') || {}).at || 0;
      if (!interstitialDue(cfg, state, Date.now(), sessionStart, breaks, lastAt)) return false;
      store.set('ochagwu_last_interstitial', { at: Date.now() });
      showAd('interstitial');
      return true;
    },
    watchRewarded: function (btn) { return watchRewarded(btn); }
  };

  function watchRewarded(btn) {
    if (!state.consent) { status('Ads are off. Tap “Allow ads” above first — your choice.'); return; }
    if (pendingReward) return;
    if (btn) btn.disabled = true;
    status('Loading your ad…');
    pendingReward = { btn: btn };
    showAd('rewarded', { app: cfg.storeId, reward: cfg.rewardKind }).then(function (ok) {
      if (!ok) {
        pendingReward = null;
        if (btn) btn.disabled = false;
        status('Ads unavailable right now — no reward, nothing lost. Try again later.');
      }
    });
    // Safety: if MG never calls back, unlock the button (no fake reward).
    setTimeout(function () {
      if (pendingReward && pendingReward.btn === btn) {
        pendingReward = null; if (btn) btn.disabled = false;
        status('Ad did not finish — no reward this time.');
      }
    }, 120000);
  }

  function bridge() {
    if (root.OchagwuBridge) return root.OchagwuBridge;
    // Packaged Windows (Neutralino/MSIX): call StoreEntitlement.exe shipped
    // beside the app exe. Absent helper/SDK -> rejects, Buy stays honest.
    if (root.Neutralino && root.Neutralino.os && root.NL_PATH) {
      try { root.Neutralino.init(); } catch (e) {}
      root.OchagwuBridge = { call: function (method) {
        var kind = method === 'entitlement.buy' ? 'buy' : 'check';
        var cmd = '"' + root.NL_PATH + '/StoreEntitlement.exe" ' + kind;
        return root.Neutralino.os.execCommand(cmd).then(function (r) {
          var parsed = parseHelperOut(r && r.stdOut);
          if (!parsed) throw new Error('store helper unavailable');
          return parsed;
        });
      } };
      return root.OchagwuBridge;
    }
    return null;
  }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }

  function render() {
    var footer = document.querySelector('footer');
    if (!footer || document.getElementById('ochagwu-monetise')) return;
    var wrap = el('<section id="ochagwu-monetise" aria-label="Premium and more apps" ' +
      'style="max-width:640px;margin:14px auto;padding:12px 14px;border:1px solid rgba(128,128,128,.35);border-radius:14px;font:14px/1.45 system-ui,sans-serif;text-align:left"></section>');
    var buyReady = !!bridge();
    var html =
      '<strong>⭐ OCHAGWU Premium — $' + cfg.priceUsd.toFixed(2) + ' once</strong>' +
      '<div>Free features stay free (small ads on free version). Premium: ' +
        (cfg.premiumPerks || 'remove ads and unlock pro features.') + '</div>';
    if (isSeparatePremium(cfg)) html += '<div>✅ Premium edition — everything unlocked, no ads. Thank you!</div>';
    else if (state.paidPremium) html += '<div>✅ Premium active — no ads. Thank you!</div>';
    else if (state.trial.status === 'active')
      html += '<div>🎁 <strong>7-day FREE trial active</strong> — ' + state.trial.daysLeft +
        ' day(s) left (ends ' + new Date(state.trial.endsAt).toLocaleString() +
        '). Every Premium feature is unlocked, no ads, no card taken. After the trial, Premium is $' +
        cfg.priceUsd.toFixed(2) + ' one-time.</div>';
    else if (state.trial.status === 'none')
      html += '<div style="margin:8px 0"><button id="och-trial">🎁 Start 7-day FREE Premium trial</button>' +
        ' <span>Full Premium, no card, no charge. After 7 days Premium locks again until the $' +
        cfg.priceUsd.toFixed(2) + ' one-time payment — free features keep working.</span></div>';
    else
      html += '<div>⏳ Your 7-day free trial has ended — Premium features are locked again. ' +
        'Free features keep working. Unlock forever for $' + cfg.priceUsd.toFixed(2) + ' one-time below.</div>';
    if (!isSeparatePremium(cfg) && !state.paidPremium) {
      var storeUrl = premiumStoreUrl(cfg);
      html += '<div style="margin:8px 0">' +
        (buyReady ? '<button id="och-buy">Buy Premium</button> <button id="och-restore">Restore purchase</button>'
                  : (storeUrl ? '<a href="' + storeUrl + '" target="_blank" rel="noopener"><button type="button">Get Premium on Microsoft Store</button></a>'
                              : '<span>Premium is coming soon — no charge today, every feature here stays free.</span>')) +
        (cfg.separatePremiumStoreId && buyReady
          ? ' <a href="https://apps.microsoft.com/detail/' + cfg.separatePremiumStoreId + '" target="_blank" rel="noopener">Or get the separate Premium app</a>' : '') +
        '</div>';
      if (cfg.mgUnits.rewarded && !state.premium)
        html += '<div style="margin:8px 0"><button id="och-reward"></button></div>';
      if (!state.consentSet)
        html += '<div id="och-consent" style="margin:8px 0">Free version is supported by ads from MG Ads / AdsJumbo ' +
          '(device/network/app info may be used to show ads). ' +
          '<button id="och-consent-yes">Allow ads</button> <button id="och-consent-no">No thanks</button></div>';
      else if (state.consent)
        html += '<div style="margin:4px 0"><button id="och-consent-off">Turn ads off</button></div>';
      else
        html += '<div style="margin:4px 0">Ads off. <button id="och-consent-yes">Allow ads</button></div>';
    }
    html += '<div id="och-ad-status" aria-live="polite"></div><div id="och-house"></div>' +
            '<div id="och-ad-banner" aria-label="Advertisement" style="text-align:center"></div>';
    wrap.innerHTML = html;
    footer.parentNode.insertBefore(wrap, footer);
    refreshRewardBtn();
    if (state.rewardPass && !state.premium)
      status('🎁 Pro Pass active until ' + new Date(state.passUntil).toLocaleString() + ' — no ads.');

    var dismissed = store.get('ochagwu_house_dismissed');
    if (!state.premium && !(dismissed && Date.now() - dismissed.at < GRACE_MS)) {
      var app = pickHouseApp(HOUSE_APPS, cfg.storeId, Math.floor(Date.now() / 86400000));
      if (app) document.getElementById('och-house').innerHTML =
        'More from Isaac: <a href="https://apps.microsoft.com/detail/' + app.id + '" target="_blank" rel="noopener">' +
        app.name + '</a> — ' + app.tag +
        ' <button id="och-house-x" aria-label="Dismiss for a week" style="float:right">✕</button>';
      var x = document.getElementById('och-house-x');
      if (x) x.onclick = function () { store.set('ochagwu_house_dismissed', { at: Date.now() }); wrap.querySelector('#och-house').remove(); };
    }
    function setConsent(yes) {
      store.set('ochagwu_ad_consent', { yes: !!yes, at: Date.now() });
      state.consent = !!yes; state.consentSet = true;
      if (yes) { status('Ads allowed — thank you for supporting the free version.'); maybeBanner(); }
      else status('Ads off. The app stays fully free.');
      var c = document.getElementById('och-consent'); if (c) c.remove();
    }
    var cy = document.getElementById('och-consent-yes');
    if (cy) cy.onclick = function () { setConsent(true); };
    var cn = document.getElementById('och-consent-no');
    if (cn) cn.onclick = function () { setConsent(false); };
    var co = document.getElementById('och-consent-off');
    if (co) co.onclick = function () { setConsent(false); co.remove(); };
    var rw = document.getElementById('och-reward');
    if (rw) rw.onclick = function () { watchRewarded(rw); };
    function act(kind, silent) {
      var b = bridge(); if (!b) return;
      Promise.resolve(b.call('entitlement.' + kind, { productId: cfg.productId })).then(function (r) {
        if (r && r.premium) { state.premium = true;
          store.set('ochagwu_entitlement', { premium: true, checkedAt: Date.now() }); location.reload(); }
      }).then(function (r) { if ((!r || !r.premium) && !silent) status('Premium not active yet — no charge made.'); }).catch(function () { if (!silent) status('Microsoft Store purchase unavailable in this build — no charge made.'); });
    }
    var buy = document.getElementById('och-buy'), res = document.getElementById('och-restore');
    var tr = document.getElementById('och-trial');
    if (tr) tr.onclick = function () { root.OchagwuPremium.startTrial(); location.reload(); };
    if (buy) buy.onclick = function () { act('buy'); };
    if (res) res.onclick = function () { act('check'); };
    maybeBanner();
    if (!state.premium && bridge()) act('check', true);
  }

  function maybeBanner() {
    if (bannerShown || !(cfg.mgUnits.banner || cfg.adsJumboAppId) || !canShowAds(cfg, state)) return;
    bannerShown = true;
    setTimeout(function () { showAd('banner'); }, BANNER_DELAY_MS); // bottom card, never over controls
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})(typeof window !== 'undefined' ? window : this);
