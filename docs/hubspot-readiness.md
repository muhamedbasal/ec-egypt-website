# HubSpot Integration Readiness — Egyptian Canadian Company (ec-egypt.com)

> **Status**: PREPARED / INACTIVE (`$0.00` additional spend)
> **HubSpot Portal ID**: `149729484`
> **Activation Rule**: DO NOT embed or activate the HubSpot tracking script (`js.hs-scripts.com/149729484.js`) until the HubSpot account configuration is completed, privacy notices are updated, and explicit owner authorization is given.

## 1. Strict Brand Isolation (Zero Cross-Site Mixing)
- This configuration applies **strictly** to `ec-egypt.com` (`Egyptian Canadian Company`).
- Never share HubSpot forms, pipeline stages, or contact lists with `admiralagro.com`.
- Every future lead ingested from `ec-egypt.com` must carry:
  - `site_brand`: `ec_egypt`
  - `site_host`: `ec-egypt.com`
  - `business_model`: `domestic_wholesale_and_food_manufacturers`

## 2. Planned Lead & Attribution Schema (Mapped to `/api/rfq.php`)
| Field | Source | Notes |
| --- | --- | --- |
| `reference_id` | Server (`/api/rfq.php`) | Format `EC-YYYYMMDD-XXXXXX` |
| `firstname` / `lastname` | `#contact-form` | Required |
| `email` / `phone` | `#contact-form` | Optional |
| `product` | `#contact-form` | Product and grade |
| `quantity` | `#contact-form` | Quantity and unit |
| `destination` | `#contact-form` | Delivery city / country |
| `request_kind` | `#contact-form` | `quote` or `sample` |
| `language` | `document.documentElement.lang` | `en` or `ar` |
| `source_page` | Hidden field (consent-gated) | Pathname only, no PII |
| `utm_source` / `utm_medium` / `utm_campaign` / `utm_content` | Hidden fields (consent-gated) | Preserved in `sessionStorage` |

## 3. Consent & Privacy Guardrails
- HubSpot tracking cookies may only load after explicit visitor consent (`ec_analytics_consent === "granted"`).
- Never send PII to GA4 (`G-8Q120JRE14`); HubSpot receives CRM contact fields only upon explicit RFQ form submission.
