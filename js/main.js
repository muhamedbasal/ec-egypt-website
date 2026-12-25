/* =========================================================================
   Egyptian Canadian Company (EC) — main.js
   i18n EN/AR toggle (RTL) · sticky header · counters · reveal · slider
   · product filter · image fallback · back-to-top. Vanilla JS, no deps.
   ========================================================================= */
(function () {
  "use strict";
  if (!document.querySelector('link[href*="fonts.googleapis.com/css2"]:not(noscript *)')) { var gf = document.createElement('link'); gf.rel = 'stylesheet'; gf.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&display=swap'; document.head.appendChild(gf); }

  /* ----------------------------------------------------------------
     LANGUAGE (EN / AR with RTL)
  ---------------------------------------------------------------- */
  var html = document.documentElement;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function applyLang(lang) {
    var ar = lang === "ar";
    html.setAttribute("lang", ar ? "ar" : "en");
    html.setAttribute("dir", ar ? "rtl" : "ltr");

    // text content
    document.querySelectorAll("[data-en]").forEach(function (el) {
      var val = ar ? el.getAttribute("data-ar") : el.getAttribute("data-en");
      if (val !== null && val !== undefined) el.textContent = val;
    });
    // placeholders
    document.querySelectorAll("[data-ph-en]").forEach(function (el) {
      el.setAttribute("placeholder", ar ? el.getAttribute("data-ph-ar") : el.getAttribute("data-ph-en"));
    });
    // aria-labels
    document.querySelectorAll("[data-aria-en]").forEach(function (el) {
      el.setAttribute("aria-label", ar ? el.getAttribute("data-aria-ar") : el.getAttribute("data-aria-en"));
    });
    // document title
    if (document.body.getAttribute("data-title-" + (ar ? "ar" : "en"))) {
      document.title = document.body.getAttribute("data-title-" + (ar ? "ar" : "en"));
    }

    // switch buttons state
    document.querySelectorAll(".lang-switch button").forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-lang") === lang);
    });
  }

  // The URL selects the language. Both versions contain readable static HTML.
  applyLang(html.lang === "ar" ? "ar" : "en");

  /* ----------------------------------------------------------------
     MOBILE NAV
  ---------------------------------------------------------------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("primary-nav");
  var backdrop = document.querySelector(".nav-backdrop");
  var mobileNav = window.matchMedia("(max-width: 900px)");
  function syncNav() {
    if (nav) nav.inert = mobileNav.matches && !nav.classList.contains("is-open");
  }
  function closeNav() {
    if (!nav) return;
    nav.classList.remove("is-open");
    if (backdrop) backdrop.classList.remove("is-open");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    syncNav();
  }
  function openNav() {
    nav.classList.add("is-open");
    if (backdrop) backdrop.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    syncNav();
    var firstLink = nav.querySelector("a");
    if (firstLink) firstLink.focus();
  }
  if (toggle && nav) {
    document.documentElement.classList.add("nav-ready");
    syncNav();
    mobileNav.addEventListener("change", closeNav);
    toggle.addEventListener("click", function () {
      nav.classList.contains("is-open") ? closeNav() : openNav();
    });
    if (backdrop) backdrop.addEventListener("click", closeNav);
    nav.addEventListener("click", function (e) { if (e.target.tagName === "A") closeNav(); });
    document.addEventListener("keydown", function (e) {
      if (!nav.classList.contains("is-open")) return;
      if (e.key === "Escape") { closeNav(); toggle.focus(); }
      if (e.key === "Tab" && mobileNav.matches) {
        var links = Array.from(nav.querySelectorAll("a[href]"));
        var first = links[0], last = links[links.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === toggle)) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); toggle.focus();
        }
      }
    });
  }

  /* ----------------------------------------------------------------
     STICKY HEADER SHADOW
  ---------------------------------------------------------------- */
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ----------------------------------------------------------------
     IMAGE FALLBACK (graceful placeholder)
  ---------------------------------------------------------------- */
  function buildPlaceholder(img) {
    var ph = document.createElement("div");
    ph.className = "media-ph " + (img.getAttribute("data-ph-class") || "");
    ph.setAttribute("role", "img");
    var label = img.getAttribute("data-label") || img.getAttribute("alt") || "";
    ph.setAttribute("aria-label", label);
    ph.textContent = label;
    var target = (img.parentNode && img.parentNode.tagName === "PICTURE") ? img.parentNode : img;
    if (target.parentNode) target.parentNode.replaceChild(ph, target);
  }
  document.querySelectorAll("img[data-fallback]").forEach(function (img) {
    img.addEventListener("error", function () { buildPlaceholder(img); });
    if (img.complete && img.naturalWidth === 0) buildPlaceholder(img);
  });

  /* ----------------------------------------------------------------
     SCROLL REVEAL
  ---------------------------------------------------------------- */
  var revealEls = document.querySelectorAll(".reveal");
  if (!reducedMotion && "IntersectionObserver" in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.08 });
    revealEls.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 1.1) { el.classList.add("in"); }
      else { el.classList.add("reveal-ready"); io.observe(el); }
    });
    setTimeout(function () {
      revealEls.forEach(function (el) { el.classList.add("in"); });
    }, 900);
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ----------------------------------------------------------------
     ANIMATED COUNTERS
  ---------------------------------------------------------------- */
  function animateCounter(el) {
    var target = parseFloat(el.getAttribute("data-count")) || 0;
    var dur = 1700, start = null, fmt = new Intl.NumberFormat("en-US");
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt.format(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(step); else el.textContent = fmt.format(target);
    }
    requestAnimationFrame(step);
  }
  var counters = document.querySelectorAll("[data-count]");
  if (!reducedMotion && "IntersectionObserver" in window && counters.length) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { animateCounter(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { cio.observe(el); });
  } else {
    counters.forEach(function (el) { el.textContent = el.getAttribute("data-count"); });
  }

  /* ----------------------------------------------------------------
     TESTIMONIAL SLIDER
  ---------------------------------------------------------------- */
  var slider = document.querySelector("[data-slider]");
  if (slider) {
    var slides = [].slice.call(slider.querySelectorAll(".testi__slide"));
    var dotsWrap = slider.querySelector(".testi__dots");
    var prevBtn = slider.querySelector("[data-prev]");
    var nextBtn = slider.querySelector("[data-next]");
    var index = 0, timer = null, INTERVAL = 6500;
    var dots = slides.map(function (_, i) {
      var b = document.createElement("button");
      b.className = "testi__dot"; b.type = "button";
      b.setAttribute("aria-label", "Show testimonial " + (i + 1));
      b.addEventListener("click", function () { go(i); });
      if (dotsWrap) dotsWrap.appendChild(b);
      return b;
    });
    function go(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) { s.classList.toggle("is-active", n === index); s.setAttribute("aria-hidden", n === index ? "false" : "true"); });
      dots.forEach(function (d, n) { d.classList.toggle("is-active", n === index); d.setAttribute("aria-pressed", n === index ? "true" : "false"); });
    }
    function next() { go(index + 1); }
    function prev() { go(index - 1); }
    // Manual navigation avoids moving content while a visitor is reading.
    if (nextBtn) nextBtn.addEventListener("click", next);
    if (prevBtn) prevBtn.addEventListener("click", prev);
    go(0);
  }

  /* ----------------------------------------------------------------
     PRODUCT FILTER CHIPS
  ---------------------------------------------------------------- */
  var chips = document.querySelectorAll(".chip[data-filter]");
  if (chips.length) {
    var products = document.querySelectorAll(".product[data-cat]");
    chips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip.classList.contains("is-active") ? "true" : "false");
      chip.addEventListener("click", function () {
        chips.forEach(function (c) { c.classList.remove("is-active"); c.setAttribute("aria-pressed", "false"); });
        chip.classList.add("is-active");
        chip.setAttribute("aria-pressed", "true");
        var f = chip.getAttribute("data-filter");
        products.forEach(function (p) {
          var show = f === "all" || p.getAttribute("data-cat") === f;
          p.style.display = show ? "" : "none";
        });
      });
    });

    // Product links must also work when a category filter hides their target.
    function revealLinkedProduct(hash) {
      var id;
      try { id = decodeURIComponent(hash.slice(1)); } catch (e) { return; }
      var target = document.getElementById(id);
      var allChip = document.querySelector('.chip[data-filter="all"]');
      if (!target || !Array.from(products).includes(target) || target.style.display !== "none" || !allChip) return;
      allChip.click();
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
    window.addEventListener("hashchange", function () {
      revealLinkedProduct(window.location.hash);
    });
    document.addEventListener("click", function (e) {
      var link = e.target.closest("a[href]");
      if (!link || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      var url = new URL(link.href, window.location.href);
      if (url.origin === window.location.origin && url.pathname === window.location.pathname &&
          url.search === window.location.search && url.hash === window.location.hash) {
        revealLinkedProduct(url.hash);
      }
    });
  }

  /* ----------------------------------------------------------------
     BACK TO TOP
  ---------------------------------------------------------------- */
  var toTop = document.querySelector(".to-top");
  if (toTop) {
    window.addEventListener("scroll", function () { toTop.classList.toggle("show", window.scrollY > 600); }, { passive: true });
    toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" }); });
  }

  /* ----------------------------------------------------------------
     FOOTER YEAR
  ---------------------------------------------------------------- */
  var yr = document.getElementById("year");
  if (yr) yr.textContent = new Date().getFullYear();

  /* ----------------------------------------------------------------
     CONTACT FORM → WhatsApp (works even without a form backend)
  ---------------------------------------------------------------- */
  var WA_PHONE = "201061130918";
  var contactForm = document.getElementById("contact-form");

  // Keep the selected catalogue product when preparing a quote; preserve visitor edits.
  if (contactForm) {
    var productField = contactForm.elements["product"];
    var selectedProduct = new URLSearchParams(window.location.search).get("product");
    if (productField && !productField.value && selectedProduct) {
      productField.value = selectedProduct.trim().slice(0, productField.maxLength > 0 ? productField.maxLength : 160);
    }
    if (productField) {
      // Carry only the current product into the other static language page.
      function syncProductLanguageLinks() {
        document.querySelectorAll(".lang-switch a[hreflang]").forEach(function (link) {
          var target = new URL(link.getAttribute("href"), window.location.href);
          var product = productField.value.trim().slice(0, productField.maxLength > 0 ? productField.maxLength : 160);
          if (product) target.searchParams.set("product", product);
          else target.searchParams.delete("product");
          link.href = target.href;
        });
      }
      syncProductLanguageLinks();
      productField.addEventListener("input", syncProductLanguageLinks);
    }
  }

  function buildWaLink(form) {
    var get = function (n) { var f = form.elements[n]; return f ? f.value.trim() : ""; };
    var isArabic = document.documentElement.lang === "ar";
    var labels = isArabic ? {
      greeting: "مرحبًا، أود طلب عرض سعر من الشركة المصرية الكندية.",
      name: "الاسم", email: "البريد الإلكتروني", tel: "الهاتف", product: "المنتج والرتبة",
      quantity: "الكمية ووحدة القياس", destination: "مدينة التسليم",
      origin: "المنشأ المطلوب أو التفضيل", packaging: "التعبئة المطلوبة",
      supplySchedule: "جدول التوريد المطلوب",
      lot: "مرجع العينة أو مواصفة الدفعة", message: "رسالة إضافية"
    } : {
      greeting: "Hello Egyptian Canadian Company, I would like to request a quote.",
      name: "Name", email: "Email", tel: "Tel", product: "Product and grade",
      quantity: "Quantity and unit", destination: "Delivery city",
      origin: "Requested origin or preference", packaging: "Requested packaging",
      supplySchedule: "Requested supply schedule",
      lot: "Sample reference or lot specification", message: "Additional message"
    };
    var lines = [
      labels.greeting,
      labels.name + ": " + get("first_name") + " " + get("last_name"),
      labels.product + ": " + get("product"),
      labels.quantity + ": " + get("quantity"),
      labels.destination + ": " + get("destination")
    ];
    [[labels.email, "email"], [labels.tel, "tel"], [labels.origin, "origin_preference"], [labels.packaging, "packaging"], [labels.supplySchedule, "supply_schedule"], [labels.lot, "lot_specification"], [labels.message, "message"]]
      .forEach(function (field) {
        var value = get(field[1]);
        if (value) lines.push(field[0] + ": " + value);
      });
    return "https://api.whatsapp.com/send?phone=" + WA_PHONE + "&text=" + encodeURIComponent(lines.join("\n"));
  }

  function validateContactMethod(form) {
    var emailInput = form.elements["email"];
    var telInput = form.elements["tel"];
    var emailVal = emailInput ? emailInput.value.trim() : "";
    var telVal = telInput ? telInput.value.trim() : "";
    var isAr = document.documentElement.lang === "ar";

    if (emailInput) emailInput.removeAttribute("aria-invalid");
    if (telInput) telInput.removeAttribute("aria-invalid");

    var emailValid = emailVal !== "" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailVal) && (!emailInput || emailInput.validity.valid);
    var telDigits = telVal.replace(/\D/g, "");
    var telValid = telVal !== "" && /^\+?[\d\s\-().]{7,25}$/.test(telVal) && telDigits.length >= 7 && telDigits.length <= 20;

    if (emailVal !== "" && !emailValid) {
      if (emailInput) emailInput.setAttribute("aria-invalid", "true");
      return {
        ok: false,
        target: emailInput || telInput,
        message: isAr ? "يرجى إدخال بريد إلكتروني صحيح." : "Please enter a valid email address."
      };
    }
    if (telVal !== "" && !telValid) {
      if (telInput) telInput.setAttribute("aria-invalid", "true");
      return {
        ok: false,
        target: telInput || emailInput,
        message: isAr ? "يرجى إدخال رقم هاتف صحيح (7 إلى 20 رقمًا)." : "Please enter a valid phone number (7 to 20 digits)."
      };
    }
    if (!emailValid && !telValid) {
      if (emailInput) emailInput.setAttribute("aria-invalid", "true");
      if (telInput) telInput.setAttribute("aria-invalid", "true");
      return {
        ok: false,
        target: emailInput || telInput,
        message: isAr
          ? "يرجى إدخال بريد إلكتروني صحيح أو رقم هاتف صالح واحد على الأقل."
          : "Please provide at least one valid email address or phone number."
      };
    }
    return { ok: true };
  }

  var waFallback = document.getElementById("wa-fallback");
  if (waFallback && contactForm) {
    waFallback.addEventListener("click", function (e) {
      if (!contactForm.reportValidity()) {
        e.preventDefault();
        if (window.ecTrack) window.ecTrack("rfq_form_validation_error", "contact_form", { request_kind: "quote" });
        return;
      }
      var contactCheck = validateContactMethod(contactForm);
      if (!contactCheck.ok) {
        e.preventDefault();
        showRfqStatus(contactForm, "error", "", { errorMessage: contactCheck.message, hideRetry: true });
        if (contactCheck.target && typeof contactCheck.target.focus === "function") contactCheck.target.focus();
        if (window.ecTrack) window.ecTrack("rfq_form_validation_error", "contact_form", { request_kind: "quote" });
        return;
      }
      waFallback.href = buildWaLink(contactForm);
    });
  }

  function getAttribution() {
    try {
      if (window.localStorage.getItem("ec_analytics_consent") !== "granted") return {};
      var saved = JSON.parse(window.sessionStorage.getItem("ec_rfq_attribution") || "null");
      return saved && typeof saved === "object" ? saved : {};
    } catch (_) {
      return {};
    }
  }

  function syncHiddenAttribution(form) {
    var attr = getAttribution();
    var map = {
      language: document.documentElement.lang === "ar" ? "ar" : "en",
      source_page: attr.source_page || (window.location.pathname || "/").slice(0, 200),
      utm_source: attr.utm_source || "",
      utm_medium: attr.utm_medium || "",
      utm_campaign: attr.utm_campaign || "",
      utm_content: attr.utm_content || ""
    };
    Object.keys(map).forEach(function (k) {
      if (form.elements[k]) form.elements[k].value = map[k];
    });
  }

  function collectRfqPayload(form, requestKind, idempotencyKey) {
    var get = function (n) { var f = form.elements[n]; return f ? f.value.trim() : ""; };
    syncHiddenAttribution(form);
    return {
      first_name: get("first_name"),
      last_name: get("last_name"),
      email: get("email"),
      tel: get("tel"),
      product: get("product"),
      quantity: get("quantity"),
      destination: get("destination"),
      origin_preference: get("origin_preference"),
      packaging: get("packaging"),
      supply_schedule: get("supply_schedule"),
      lot_specification: get("lot_specification"),
      message: get("message"),
      company_website: get("company_website"),
      source_page: get("source_page"),
      utm_source: get("utm_source"),
      utm_medium: get("utm_medium"),
      utm_campaign: get("utm_campaign"),
      utm_content: get("utm_content"),
      language: document.documentElement.lang === "ar" ? "ar" : "en",
      request_kind: requestKind,
      idempotency_key: idempotencyKey
    };
  }

  function showRfqStatus(form, state, waUrl, details) {
    var statusEl = document.getElementById("rfq-status");
    if (!statusEl) {
      statusEl = document.createElement("div");
      statusEl.id = "rfq-status";
      statusEl.className = "rfq-status";
      statusEl.setAttribute("role", "status");
      statusEl.setAttribute("aria-live", "polite");
      var actions = form.querySelector(".form__actions");
      if (actions && actions.parentNode) actions.parentNode.insertBefore(statusEl, actions.nextSibling);
      else form.appendChild(statusEl);
    }
    var isAr = document.documentElement.lang === "ar";
    statusEl.setAttribute("data-state", state);
    statusEl.textContent = "";
    var msg = document.createElement("p");
    if (state === "submitting") {
      msg.textContent = isAr ? "جارٍ إرسال طلب عرض السعر..." : "Sending your quote request...";
      statusEl.appendChild(msg);
      return;
    }
    if (state === "sent") {
      var refId = details && details.referenceId ? details.referenceId : "";
      msg.textContent = isAr
        ? ("تم استلام طلب عرض السعر وحفظه بنجاح. الرقم المرجعي: " + refId + ". سيتواصل معك فريقنا قريبًا.")
        : ("Your quote request has been received and recorded. Reference ID: " + refId + ". Our team will respond shortly.");
      statusEl.appendChild(msg);
      if (waUrl) {
        var wrap = document.createElement("div");
        wrap.className = "rfq-status__actions";
        var waAlt = document.createElement("a");
        waAlt.className = "btn btn--ghost";
        waAlt.href = waUrl;
        waAlt.target = "_blank";
        waAlt.rel = "noopener";
        waAlt.textContent = isAr ? "أو تابع عبر واتساب (اختياري)" : "Or continue on WhatsApp (optional)";
        waAlt.addEventListener("click", function () {
          if (window.ecTrack) window.ecTrack("rfq_whatsapp_handoff", "contact_form", { request_kind: details && details.requestKind ? details.requestKind : "quote" });
        });
        wrap.appendChild(waAlt);
        statusEl.appendChild(wrap);
      }
      return;
    }
    if (state === "error") {
      msg.textContent = (details && details.errorMessage) || (isAr
        ? "تعذر إرسال الطلب حاليًا. بياناتك محفوظة كما هي — يمكنك إعادة المحاولة أو المتابعة عبر واتساب."
        : "Could not submit your request right now. Your entries are preserved — you can retry or continue via WhatsApp.");
      statusEl.appendChild(msg);
      if (details && details.hideRetry) {
        return;
      }
      var errActions = document.createElement("div");
      errActions.className = "rfq-status__actions";
      var retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "btn btn--primary";
      retryBtn.setAttribute("data-rfq-retry", "");
      retryBtn.textContent = isAr ? "إعادة المحاولة" : "Retry submission";
      retryBtn.addEventListener("click", function () {
        if (typeof form.requestSubmit === "function") form.requestSubmit();
        else form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      });
      errActions.appendChild(retryBtn);
      if (waUrl) {
        var waErr = document.createElement("a");
        waErr.className = "btn btn--wa";
        waErr.href = waUrl;
        waErr.target = "_blank";
        waErr.rel = "noopener";
        waErr.textContent = isAr ? "أرسل عبر واتساب" : "Send via WhatsApp";
        waErr.addEventListener("click", function () {
          if (window.ecTrack) window.ecTrack("rfq_whatsapp_handoff", "contact_form", { request_kind: details && details.requestKind ? details.requestKind : "quote" });
        });
        errActions.appendChild(waErr);
      }
      statusEl.appendChild(errActions);
      return;
    }
    msg.textContent = isAr
      ? "تم تجهيز استفسارك لواتساب. إذا لم يفتح تلقائيًا، اضغط الزر أدناه للمراجعة والإرسال."
      : "Your inquiry is ready for WhatsApp. If it did not open automatically, use the button below to review and send.";
    statusEl.appendChild(msg);
    if (waUrl) {
      var waBtn = document.createElement("a");
      waBtn.className = "btn btn--primary";
      waBtn.href = waUrl;
      waBtn.target = "_blank";
      waBtn.rel = "noopener";
      waBtn.textContent = isAr ? "افتح واتساب" : "Open WhatsApp";
      statusEl.appendChild(waBtn);
    }
  }

  function makeIdempotencyKey() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return "ec-" + window.crypto.randomUUID();
    }
    return "ec-" + Date.now() + "-" + Math.random().toString(16).slice(2, 10);
  }

  var deliveryMode = contactForm ? (contactForm.getAttribute("data-delivery") || "") : "";
  if (contactForm && (deliveryMode === "server" || deliveryMode === "whatsapp")) {
    var submitButton = contactForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = false;
    var isSubmitting = false;
    var activeIdempotencyKey = makeIdempotencyKey();
    syncHiddenAttribution(contactForm);
    window.addEventListener("ec:analytics-consent", function () { syncHiddenAttribution(contactForm); });

    ["input", "change"].forEach(function (evtName) {
      contactForm.addEventListener(evtName, function (evt) {
        activeIdempotencyKey = makeIdempotencyKey();
        if (evt.target && (evt.target.name === "email" || evt.target.name === "tel")) {
          if (contactForm.elements["email"]) contactForm.elements["email"].removeAttribute("aria-invalid");
          if (contactForm.elements["tel"]) contactForm.elements["tel"].removeAttribute("aria-invalid");
        }
      });
    });

    contactForm.addEventListener("invalid", function () {
      if (window.ecTrack) window.ecTrack("rfq_form_validation_error", "contact_form", { request_kind: "quote" });
    }, true);

    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (isSubmitting) return;
      if (!contactForm.reportValidity()) {
        if (window.ecTrack) window.ecTrack("rfq_form_validation_error", "contact_form", { request_kind: "quote" });
        return;
      }
      var lotField = contactForm.elements["lot_specification"] || contactForm.elements["lot"];
      var hasSample = Boolean(lotField && lotField.value && lotField.value.trim());
      var requestKind = hasSample ? "sample" : "quote";
      var contactCheck = validateContactMethod(contactForm);
      if (!contactCheck.ok) {
        showRfqStatus(contactForm, "error", "", { errorMessage: contactCheck.message, hideRetry: true, requestKind: requestKind });
        if (contactCheck.target && typeof contactCheck.target.focus === "function") contactCheck.target.focus();
        if (window.ecTrack) window.ecTrack("rfq_form_validation_error", "contact_form", { request_kind: requestKind });
        return;
      }
      var waUrl = buildWaLink(contactForm);
      var endpoint = (contactForm.getAttribute("data-rfq-endpoint") || "").trim();

      if (endpoint && typeof window.fetch === "function") {
        isSubmitting = true;
        if (submitButton) submitButton.disabled = true;
        showRfqStatus(contactForm, "submitting", "");
        window.fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(collectRfqPayload(contactForm, requestKind, activeIdempotencyKey))
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            return { ok: res.ok, status: res.status, data: data };
          });
        }).then(function (result) {
          if (!result.ok || !result.data || result.data.ok !== true || !/^EC-\d{8}-[A-F0-9]{6}$/.test(String(result.data.reference_id || ""))) {
            var errMsg = result.data && result.data.message ? String(result.data.message) : "";
            var err = new Error(errMsg || "RFQ submission failed");
            err.httpStatus = result.status;
            throw err;
          }
          var refId = String(result.data.reference_id);
          var waWithRef = waUrl + encodeURIComponent("\nReference ID: " + refId);
          if (window.ecTrack && !result.data.duplicate) {
            window.ecTrack("rfq_submit", "contact_form", { request_kind: requestKind, delivery_status: "stored" });
            window.ecTrack("generate_lead", "contact_form", { lead_type: "quote_request", request_kind: requestKind, reference_id: refId });
            if (hasSample) {
              window.ecTrack("sample_request", "contact_form", { request_kind: "sample", reference_id: refId });
            }
          }
          showRfqStatus(contactForm, "sent", waWithRef, { referenceId: refId, requestKind: requestKind });
          activeIdempotencyKey = makeIdempotencyKey();
          isSubmitting = false;
          if (submitButton) submitButton.disabled = false;
        }).catch(function (err) {
          isSubmitting = false;
          if (submitButton) submitButton.disabled = false;
          var isValidationErr = Boolean(err && err.httpStatus === 422);
          showRfqStatus(contactForm, "error", isValidationErr ? "" : waUrl, {
            errorMessage: err && err.message && err.message !== "RFQ submission failed" ? err.message : "",
            hideRetry: isValidationErr,
            requestKind: requestKind
          });
        });
        return;
      }

      if (window.ecTrack) window.ecTrack("rfq_whatsapp_handoff", "contact_form", { request_kind: requestKind });
      showRfqStatus(contactForm, "whatsapp", waUrl);
      if (submitButton) submitButton.disabled = false;
      window.location.assign(waUrl);
    });
  }

  /* ----------------------------------------------------------------
     FLOATING WHATSAPP BUTTON (injected on every page)
  ---------------------------------------------------------------- */
  if (!document.querySelector(".wa-float")) {
    var wa = document.createElement("a");
    wa.className = "wa-float";
    wa.href = "https://api.whatsapp.com/send?phone=" + WA_PHONE;
    wa.target = "_blank";
    wa.rel = "noopener";
    wa.setAttribute("aria-label", document.documentElement.lang === "ar" ? "تواصل معنا عبر واتساب" : "Chat with us on WhatsApp");
    wa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.8 4.9-1.3A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20zm4.4-6c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1-.6.8-.8 1-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.6-1.2.1-.1 0-.3 0-.4l-.7-1.7c-.2-.5-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3A2.8 2.8 0 0 0 6 8c0 1.7 1.2 3.3 1.4 3.5s2.4 3.7 5.8 5c2.1.8 2.1.5 2.5.5a2.5 2.5 0 0 0 1.7-1.2 2 2 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z"/></svg>';
    document.body.appendChild(wa);
  }
})();
