# Egyptian Canadian Company — Website (ec-egypt.com)

A clean, fast, mobile-first **static** website for Egyptian Canadian Company (EC / ECC),
an agricultural import/export company specialising in world pulses.

Plain **HTML5 + CSS3 + vanilla JS** — no build step, no backend, no database.
The site files are static. `.htaccess` adds Apache/LiteSpeed-specific redirects, headers,
caching and compression; verify that the deployment host supports those rules before relying on them.

## Pages

| English canonical URL | Arabic canonical URL | Page |
|-----------------------|----------------------|------|
| `/` | `/ar/` | Home |
| `/about.html` | `/ar/about.html` | About + team |
| `/products.html` | `/ar/products.html` | Products catalogue (12 items) |
| `/contact.html` | `/ar/contact.html` | Contact + quote form |
| `/lentils.html` | `/ar/lentils.html` | Lentil buying guide |
| `/chickpeas.html` | `/ar/chickpeas.html` | Chickpea size and usable-output guide |
| `/lupine.html` | `/ar/lupine.html` | Lupine sample and repeat-supply guide |
| `/faba-beans.html` | `/ar/faba-beans.html` | Faba quote comparison guide |
| `/supplier-comparison.html` | `/ar/supplier-comparison.html` | General supplier comparison guide |

The current sitemap contains these 18 canonical URLs. `404.html` is a noindex error page and is not in the sitemap.

## Structure

```
/
├── index.html  about.html  products.html  contact.html
├── lentils.html  chickpeas.html  lupine.html  faba-beans.html  supplier-comparison.html
├── ar/                         (Arabic home, about, products, contact and guides)
├── css/style.css
├── css/buyer-guide.css
├── js/main.js
├── images/
│   ├── logo.png  logo_footer.png  hero_1.jpg  hero_2.jpg
│   ├── person_1.jpg … person_4.jpg      (testimonial avatars)
│   ├── products/3.jpg                    (featured packshot)
│   ├── pics/                             (six team photos used by the about pages)
│   └── products2/                        (12 product photos)
├── robots.txt  sitemap.xml  llms.txt  .htaccess  site.webmanifest  favicon.ico  CNAME
├── BUILD_SPEC.md
└── README.md
```

## (a) Adding the real images

The hero, logos, testimonial avatars and favicon are the **original recovered images**
from the old site. In the current checkout, all 12 product photos and all six team photos
referenced by the bilingual about pages are present.

- **Team photos** → `images/pics/` with these exact filenames:
  `GamalBasal.jpg, MohsenBasal.jpg, MohamedMohsen.jpg,
   AbelrahmanGamal.jpg, MohamedEssily.jpg, HeshamAgeez.jpg`
- **Product photos** → `images/products2/` with these exact filenames:
  `01-basmati-rice.jpeg, 02-lupine-tirmis.jpeg, 03-chickpeas-10mm.jpeg,
   04-chickpeas-14mm.jpeg, 05-chickpeas.jpeg, 06-yellow-split-lentils.jpeg,
   07-whole-lentils.jpeg, 08-australian-faba-wide.jpeg, 09-australian-faba.jpeg,
   10-english-faba.jpeg, 11-lithuanian-faba.jpeg, 12-split-faba.jpeg`

If a referenced image is unavailable at runtime, the cards show a placeholder with the
product or person name. When adding a team member or product, update both language pages
and add the corresponding real image. Recommended: square photos (~600×600) for team,
~800×600 for products, optimised under 150 KB.

## (b) Quote requests through WhatsApp

The static contact form has no submission backend. On submit, `js/main.js` prepares a
WhatsApp message from the visitor's entries and opens WhatsApp for review. Opening
WhatsApp does not send the inquiry; the visitor must press **Send** there. The form
collects the product, quantity and delivery city, with optional origin, packaging,
supply schedule, sample or lot details, and an additional message.

The form is not connected to Formspree. Changing its `action` alone will not add email
delivery because the script handles submission and prepares the WhatsApp handoff. An
email form would need a separately implemented and verified backend.

## (c) Custom domain (ec-egypt.com)

If you deploy this repository with GitHub Pages on the custom domain, add a root `CNAME` file containing `ec-egypt.com`.

**GitHub Pages:** Settings → Pages → Source = `main` / root → Save.
Then point DNS at GitHub: four A records to `185.199.108–111.153`, plus a
`www` CNAME to `<username>.github.io`. Enable **Enforce HTTPS**.

**Hostinger / cPanel:** upload all files to `public_html/` (or connect the repo via Git).
Static files are served directly — no Node needed.

These are alternative deployment instructions, not confirmation of the production host.
The `.htaccess` rules require a compatible Apache/LiteSpeed server; confirm the host and
its supported modules before relying on the redirects or headers.

## Local preview

Just open `index.html` in a browser, or run any static server, e.g.:

```bash
python -m http.server 8080
```

## SEO

Unique titles and meta descriptions, self-canonical links, reciprocal English/Arabic
`hreflang`, Open Graph / Twitter cards, `robots.txt`, `sitemap.xml`, semantic HTML and
lazy-loaded images. The 18 indexable routes are listed in `sitemap.xml`; the custom
`404.html` intentionally uses `noindex`.

When adding an indexable page, add its canonical URL and accurate `lastmod` to the sitemap,
add buyer guides to `llms.txt`, and link the page from its relevant catalog or guide.
