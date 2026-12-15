/* EC-owned GA4 measurement with explicit consent. Analytics stays denied until the
   visitor opts in; no PII or form values are ever transmitted. */
(function () {
  "use strict";
  var measurementId = "G-8Q120JRE14";
  var consentKey = "ec_analytics_consent";
  var debugKey = "ec_ga_debug";
  var tagLoaded = false;
  var lastTracked = {};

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

  function getConsent() {
    try { return window.localStorage.getItem(consentKey); } catch (_) { return null; }
  }

  function sendPageViewOnce() {
    if (getConsent() !== "granted") return;
    var locKey = window.location.pathname + window.location.search;
    if (window.__ecLastPageView === locKey) return;
    window.__ecLastPageView = locKey;
    var payload = {
      page_path: window.location.pathname,
      page_title: document.title,
      page_location: window.location.href
    };
    if (isDebugMode()) payload.debug_mode = true;
    window.gtag("event", "page_view", payload);
  }

  function ensureGtagInitialized() {
    if (tagLoaded) return;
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

    var saved = getConsent();
    if (saved === "granted" || saved === "denied") {
      window.gtag("consent", "update", { analytics_storage: saved });
    }
    window.gtag("js", new Date());
    var cfg = { send_page_view: false };
    if (isDebugMode()) cfg.debug_mode = true;
    window.gtag("config", measurementId, cfg);
    if (saved === "granted") {
      sendPageViewOnce();
    }
  }

  function setConsent(choice) {
    try { window.localStorage.setItem(consentKey, choice); } catch (_) {}
    ensureGtagInitialized();
    window.gtag("consent", "update", { analytics_storage: choice });
    if (choice === "granted") {
      sendPageViewOnce();
    }
  }

  ensureGtagInitialized();

  function showConsentBanner() {
    if (getConsent()) return;
    var banner = document.createElement("aside");
    banner.setAttribute("aria-label", "Analytics consent");
    banner.style.cssText = "position:fixed;z-index:9999;left:16px;right:16px;bottom:16px;max-width:720px;margin:auto;padding:16px 18px;border:1px solid #d7b55d;border-radius:14px;background:#173c2a;color:#fff;box-shadow:0 12px 32px rgba(0,0,0,.35);font:14px/1.55 system-ui,sans-serif";
    banner.innerHTML = "<div style=\"margin-bottom:10px\">نستخدم قياسًا مجهولًا لفهم استخدام الموقع وتحسينه. لن نفعّل تحليلات Google إلا بعد موافقتك. <span style=\"opacity:.8\">We use analytics to improve the site; Google Analytics stays off until you choose.</span></div><div style=\"display:flex;gap:8px;flex-wrap:wrap\"><button type=\"button\" data-consent=\"accept\" style=\"border:0;border-radius:999px;padding:9px 16px;background:#d7b55d;color:#173c2a;font-weight:700;cursor:pointer\">السماح بالتحليلات / Allow</button><button type=\"button\" data-consent=\"reject\" style=\"border:1px solid #bcd0c2;border-radius:999px;padding:9px 16px;background:transparent;color:#fff;cursor:pointer\">رفض / Reject</button></div>";
    document.body.appendChild(banner);
    banner.addEventListener("click", function (event) {
      var button = event.target.closest("[data-consent]");
      if (!button) return;
      setConsent(button.getAttribute("data-consent") === "accept" ? "granted" : "denied");
      banner.remove();
    });
  }

  if (!getConsent()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showConsentBanner);
    else showConsentBanner();
  }

  var allowed = [
    "contact_whatsapp_click",
    "contact_phone_click",
    "contact_email_click",
    "rfq_form_start",
    "rfq_form_validation_error",
    "generate_lead",
    "rfq_whatsapp_handoff",
    "sample_request_click"
  ];
  var rfqStartKey = "ec_rfq_form_start";
  var rfqFormStarted = false;

  function hasRfqStarted() {
    if (rfqFormStarted) return true;
    try {
      return window.sessionStorage.getItem(rfqStartKey) === "1";
    } catch (_) {
      return false;
    }
  }

  function markRfqStarted() {
    rfqFormStarted = true;
    try {
      window.sessionStorage.setItem(rfqStartKey, "1");
    } catch (_) {}
  }

  window.ecTrack = function (eventName, location, extraParams) {
    if (allowed.indexOf(eventName) === -1) return;
    if (getConsent() !== "granted") return;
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
    if (eventName === "generate_lead" || eventName === "rfq_whatsapp_handoff") {
      payload.transport_type = "beacon";
    }
    if (extraParams && typeof extraParams === "object") {
      if (typeof extraParams.item_category === "string") payload.item_category = extraParams.item_category.slice(0, 64);
      if (typeof extraParams.request_kind === "string") payload.request_kind = extraParams.request_kind.slice(0, 32);
      if (typeof extraParams.lead_type === "string") payload.lead_type = extraParams.lead_type.slice(0, 32);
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
    var type = /^https:\/\/(api\.whatsapp\.com|wa\.me)\//.test(href) ? "contact_whatsapp_click" :
      href.indexOf("tel:") === 0 ? "contact_phone_click" :
      href.indexOf("mailto:") === 0 ? "contact_email_click" :
      /sample/i.test(href) ? "sample_request_click" : null;
    if (type) {
      window.ecTrack(type, loc, type === "sample_request_click" ? { request_kind: "sample" } : undefined);
    }
  });

  var form = document.getElementById("contact-form");
  if (form) {
    form.addEventListener("input", function () {
      if (hasRfqStarted()) return;
      if (getConsent() === "granted") {
        markRfqStarted();
        window.ecTrack("rfq_form_start", "contact_form", { request_kind: "quote" });
      }
    });
  }
})();
