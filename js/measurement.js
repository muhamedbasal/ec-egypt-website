/* EC-owned GA4 measurement with explicit consent. Analytics stays denied and gtag.js
   is not loaded until the visitor opts in; automated webdriver traffic is excluded
   unless ?ga_debug=1 is present. No PII or form values are ever transmitted. */
(function () {
  "use strict";
  var measurementId = "G-8Q120JRE14";
  var consentKey = "ec_analytics_consent";
  var debugKey = "ec_ga_debug";
  var attrKey = "ec_rfq_attribution";
  var tagLoaded = false;
  var lastTracked = {};
  var trackedLeadRefs = {};

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  function isDebugMode() {
    try {
      var params = new URLSearchParams(window.location.search || "");
      if (params.get("ga_debug") === "1") {
        window.sessionStorage.setItem(debugKey, "1");
        return true;
      }
      return window.sessionStorage.getItem(debugKey) === "1";
    } catch (_) {
      return false;
    }
  }

  function isAutomatedBlocked() {
    try {
      return navigator.webdriver === true && !isDebugMode();
    } catch (_) {
      return false;
    }
  }

  function getConsent() {
    try { return window.localStorage.getItem(consentKey); } catch (_) { return null; }
  }

  function safeCampaign(val) {
    return typeof val === "string" && !/[@\r\n]|\d[\d\s()+.-]{6,}\d/.test(val) ? val.slice(0, 100) : "";
  }

  function syncAttribution() {
    try {
      if (getConsent() !== "granted") {
        window.sessionStorage.removeItem(attrKey);
        return;
      }
      var existing = null;
      try { existing = JSON.parse(window.sessionStorage.getItem(attrKey) || "null"); } catch (_) {}
      if (existing && typeof existing.source_page === "string" && existing.source_page.charAt(0) === "/") return;
      var q = new URLSearchParams(window.location.search || "");
      var data = { source_page: (window.location.pathname || "/").slice(0, 200) };
      ["utm_source", "utm_medium", "utm_campaign", "utm_content"].forEach(function (k) {
        data[k] = safeCampaign(q.get(k) || "");
      });
      window.sessionStorage.setItem(attrKey, JSON.stringify(data));
    } catch (_) {}
  }

  function sendPageViewOnce() {
    if (getConsent() !== "granted" || isAutomatedBlocked()) return;
    var locKey = window.location.pathname + window.location.search;
    if (window.__ecLastPageView === locKey) return;
    window.__ecLastPageView = locKey;
    var payload = {
      page_path: window.location.pathname,
      page_title: document.title,
      page_location: window.location.origin + window.location.pathname
    };
    if (isDebugMode()) payload.debug_mode = true;
    window.gtag("event", "page_view", payload);
  }

  function ensureGtagInitialized() {
    if (tagLoaded || getConsent() !== "granted" || isAutomatedBlocked()) return;
    tagLoaded = true;
    window.gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
      wait_for_update: 500
    });
    var tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(measurementId);
    document.head.appendChild(tag);

    window.gtag("consent", "update", { analytics_storage: "granted" });
    window.gtag("js", new Date());
    var cfg = { send_page_view: false };
    if (isDebugMode()) cfg.debug_mode = true;
    window.gtag("config", measurementId, cfg);
    sendPageViewOnce();
  }

  function setConsent(choice) {
    try { window.localStorage.setItem(consentKey, choice); } catch (_) {}
    syncAttribution();
    if (choice === "granted") {
      ensureGtagInitialized();
    } else {
      window["ga-disable-" + measurementId] = true;
    }
    try { window.dispatchEvent(new CustomEvent("ec:analytics-consent", { detail: { consent: choice } })); } catch (_) {}
  }

  syncAttribution();
  if (getConsent() === "granted") {
    ensureGtagInitialized();
  }

  function showConsentBanner() {
    if (getConsent() || document.getElementById("ec-consent-banner")) return;
    var isAr = document.documentElement.lang === "ar";
    var inArDir = /^\/ar(\/|$)/.test(window.location.pathname || "");
    var privacyHref = isAr ? (inArDir ? "privacy.html" : "ar/privacy.html") : (inArDir ? "../privacy.html" : "privacy.html");
    var banner = document.createElement("aside");
    banner.id = "ec-consent-banner";
    banner.className = "ec-consent-banner";
    banner.setAttribute("aria-label", isAr ? "موافقة التحليلات" : "Analytics consent");
    banner.style.cssText = "position:fixed;z-index:9999;left:0;right:0;bottom:0;padding:10px 18px;border-top:1px solid #d7b55d;background:#173c2a;color:#fff;box-shadow:0 -8px 24px rgba(0,0,0,.3);font:13.5px/1.45 system-ui,sans-serif;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px";
    var copy = isAr
      ? 'نستخدم قياسًا مجهولًا لتحسين الموقع. لا يتم تحميل Google Analytics إلا بعد موافقتك. <a href="' + privacyHref + '" style="color:#d7b55d;text-decoration:underline">سياسة الخصوصية</a>'
      : 'We use anonymous analytics to improve the site. Google Analytics stays off until you choose Allow. <a href="' + privacyHref + '" style="color:#d7b55d;text-decoration:underline">Privacy Policy</a>';
    var allowLabel = isAr ? "السماح بالتحليلات" : "Allow";
    var rejectLabel = isAr ? "رفض" : "Reject";
    banner.innerHTML = '<div style="max-width:680px">' + copy + '</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-consent="accept" style="border:0;border-radius:999px;min-height:40px;padding:8px 16px;background:#d7b55d;color:#173c2a;font-weight:700;cursor:pointer">' + allowLabel + '</button><button type="button" data-consent="reject" style="border:1px solid #bcd0c2;border-radius:999px;min-height:40px;padding:8px 16px;background:transparent;color:#fff;cursor:pointer">' + rejectLabel + '</button></div>';
    document.body.classList.add("ec-consent-open");
    document.body.appendChild(banner);
    banner.addEventListener("click", function (event) {
      var button = event.target.closest("[data-consent]");
      if (!button) return;
      var choice = button.getAttribute("data-consent") === "accept" ? "granted" : "denied";
      setConsent(choice);
      document.body.classList.remove("ec-consent-open");
      banner.remove();
    });
  }

  function addConsentPreferencesButton() {
    var footerBottom = document.querySelector(".footer-bottom");
    if (!footerBottom || document.getElementById("ec-consent-prefs")) return;
    var isAr = document.documentElement.lang === "ar";
    var btn = document.createElement("button");
    btn.id = "ec-consent-prefs";
    btn.type = "button";
    btn.textContent = isAr ? "تفضيلات التحليلات" : "Analytics preferences";
    btn.style.cssText = "margin-inline-start:14px;padding:6px 12px;min-height:36px;border:1px solid rgba(215,181,93,.6);border-radius:999px;background:transparent;color:#d7e6dc;font-size:.82rem;cursor:pointer";
    btn.addEventListener("click", function () {
      try { window.localStorage.removeItem(consentKey); } catch (_) {}
      showConsentBanner();
    });
    footerBottom.appendChild(btn);
  }

  if (!getConsent()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showConsentBanner);
    else showConsentBanner();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addConsentPreferencesButton);
  else addConsentPreferencesButton();

  var allowed = [
    "contact_whatsapp_click",
    "whatsapp_click",
    "contact_phone_click",
    "contact_email_click",
    "rfq_form_start",
    "rfq_form_validation_error",
    "rfq_whatsapp_handoff",
    "rfq_submit",
    "sample_request",
    "sample_request_click",
    "generate_lead"
  ];
  var rfqStartKey = "ec_rfq_form_start";
  var rfqFormStarted = false;

  function hasRfqStarted() {
    if (rfqFormStarted) return true;
    try { return window.sessionStorage.getItem(rfqStartKey) === "1"; } catch (_) { return false; }
  }

  function markRfqStarted() {
    rfqFormStarted = true;
    try { window.sessionStorage.setItem(rfqStartKey, "1"); } catch (_) {}
  }

  window.ecTrack = function (eventName, location, extraParams) {
    if (allowed.indexOf(eventName) === -1) return;
    if (getConsent() !== "granted" || isAutomatedBlocked()) return;

    if (eventName === "generate_lead" && extraParams && typeof extraParams.reference_id === "string") {
      if (trackedLeadRefs[extraParams.reference_id]) return;
      trackedLeadRefs[extraParams.reference_id] = true;
    }

    var loc = location || "page";
    var dedupKey = eventName + "|" + loc;
    var now = Date.now();
    if (lastTracked[dedupKey] && (now - lastTracked[dedupKey]) < 1500) return;
    lastTracked[dedupKey] = now;

    ensureGtagInitialized();
    var payload = {
      page_language: document.documentElement.lang === "ar" ? "ar" : "en",
      contact_location: loc,
      site_host: window.location.hostname || "ec-egypt.com"
    };
    if (eventName === "generate_lead" || eventName === "rfq_submit" || eventName === "rfq_whatsapp_handoff") {
      payload.transport_type = "beacon";
    }
    if (extraParams && typeof extraParams === "object") {
      if (typeof extraParams.item_category === "string") payload.item_category = extraParams.item_category.slice(0, 64);
      if (typeof extraParams.request_kind === "string") payload.request_kind = extraParams.request_kind.slice(0, 32);
      if (typeof extraParams.lead_type === "string") payload.lead_type = extraParams.lead_type.slice(0, 32);
      if (typeof extraParams.delivery_status === "string") payload.delivery_status = extraParams.delivery_status.slice(0, 32);
    }
    if (isDebugMode()) payload.debug_mode = true;
    window.gtag("event", eventName, payload);
  };

  document.addEventListener("click", function (event) {
    if (event.defaultPrevented) return;
    var target = event.target && event.target.closest ? event.target.closest("a[href], [data-track='sample']") : null;
    if (!target) return;
    var loc = target.closest(".product") ? "product_card" :
      target.closest("form") ? "contact_form" :
      target.closest("footer") ? "footer" :
      target.classList.contains("wa-float") ? "floating_button" : "page";

    if (target.getAttribute("data-track") === "sample") {
      window.ecTrack("sample_request_click", loc, { request_kind: "sample" });
      return;
    }
    var href = target.getAttribute("href") || "";
    if (/\.csv(?:$|\?)/i.test(href)) return;
    var type = /^https:\/\/(api\.whatsapp\.com|wa\.me)\//.test(href) ? "contact_whatsapp_click" :
      href.indexOf("tel:") === 0 ? "contact_phone_click" :
      href.indexOf("mailto:") === 0 ? "contact_email_click" :
      /request-sample|sample-request/i.test(href) ? "sample_request_click" : null;
    if (type) {
      window.ecTrack(type, loc, type === "sample_request_click" ? { request_kind: "sample" } : undefined);
    }
  });

  var form = document.getElementById("contact-form");
  if (form) {
    ["focusin", "input", "change"].forEach(function (evtName) {
      form.addEventListener(evtName, function (event) {
        if (event.target && (event.target.name === "company_website" || event.target.type === "hidden")) return;
        if (hasRfqStarted()) return;
        if (getConsent() === "granted") {
          markRfqStarted();
          window.ecTrack("rfq_form_start", "contact_form", { request_kind: "quote" });
        }
      });
    });
  }
})();
