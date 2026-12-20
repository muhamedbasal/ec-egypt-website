import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');

function walkHtml(dir) {
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.codegraph', '.git', 'api', 'tools', 'docs', 'marketing'].includes(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(walkHtml(p));
    else if (ent.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const htmlFiles = walkHtml(root);
assert.equal(htmlFiles.length, 21, `Expected 21 HTML files (19 + 2 privacy), got ${htmlFiles.length}`);

const forbiddenPatterns = [
  /Alsiano/i,
  /Kristian Hansen/i,
  /flavours and colours/i,
  /Top quality inclusions/i,
  /5,300/,
  /10,700/,
  /Cups of Coffee/i,
  /أكواب القهوة/,
  /Abelrahman Gamal/,
  /\bECC\b/,
  /id="ck-banner"/,
  /رقم الجوال/,
  /food manufacture\b/
];

for (const file of htmlFiles) {
  const rel = path.relative(root, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');

  for (const rx of forbiddenPatterns) {
    assert.equal(rx.test(html), false, `${rel} matched forbidden pattern ${rx}`);
  }

  // Validate JSON-LD blocks
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    JSON.parse(m[1]);
  }

  // Validate <title> vs data-title-*
  const t = html.match(/<title>([^<]+)<\/title>/)?.[1]?.trim();
  assert.ok(t, `${rel} missing <title>`);
  if (!rel.endsWith('404.html')) {
    const isAr = rel.startsWith('ar/');
    const dt = html.match(isAr ? /data-title-ar="([^"]+)"/ : /data-title-en="([^"]+)"/)?.[1]?.trim();
    if (dt) assert.equal(dt, t, `${rel} data-title mismatch: ${dt} !== ${t}`);
  }

  // Validate privacy.html is in footer (not primary navbar) for non-404 pages
  if (!rel.endsWith('404.html')) {
    const navMatch = html.match(/<nav class="main-nav"[\s\S]*?<\/nav>/)?.[0] || '';
    const footerMatch = html.match(/<footer class="site-footer"[\s\S]*?<\/footer>/)?.[0] || '';
    assert.equal(navMatch.includes('privacy.html'), false, `${rel} should not put privacy.html in primary nav`);
    assert.ok(footerMatch.includes('privacy.html'), `${rel} footer missing privacy.html`);
  }

  // Validate #delivery-note preserves privacy link outside data-en/data-ar span
  if (html.includes('id="delivery-note"')) {
    assert.ok(/<p id="delivery-note"><span data-en=/.test(html), `${rel} #delivery-note must wrap text in <span>`);
    assert.ok(/<p id="delivery-note">[\s\S]*?href="privacy\.html"/.test(html), `${rel} #delivery-note must link to privacy.html`);
  }

  // Validate AR pages have no English ?product=
  if (rel.startsWith('ar/')) {
    const enProductMatch = html.match(/\?product=(?:Lupine|Chickpeas|Faba|Split|Whole|Yellow|Australian|English|Lithuanian)/);
    assert.equal(Boolean(enProductMatch), false, `${rel} still has English ?product= param: ${enProductMatch?.[0]}`);
  }
}

// Validate products.html has no .product__ar and ar/products.html has no .product__en
const enProd = fs.readFileSync(path.join(root, 'products.html'), 'utf8');
assert.equal(/class="product__ar"/.test(enProd), false, 'products.html should not render .product__ar');
const arProd = fs.readFileSync(path.join(root, 'ar/products.html'), 'utf8');
assert.equal(/class="product__en"/.test(arProd), false, 'ar/products.html should not render .product__en');

// Validate sitemap.xml has 20 URLs including privacy
const sm = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
assert.equal(locs.length, 20, `Expected 20 sitemap URLs, got ${locs.length}`);
assert.ok(locs.includes('https://ec-egypt.com/privacy.html'));
assert.ok(locs.includes('https://ec-egypt.com/ar/privacy.html'));

// Validate measurement.js & main.js contracts
const meas = fs.readFileSync(path.join(root, 'js/measurement.js'), 'utf8');
assert.ok(meas.includes('navigator.webdriver === true && !isDebugMode()'), 'measurement.js must exclude webdriver unless ga_debug=1');
assert.ok(meas.includes('if (tagLoaded || getConsent() !== "granted" || isAutomatedBlocked()) return;'), 'measurement.js must gate gtag.js behind consent');
assert.ok(!/\n\s{2}ensureGtagInitialized\(\);/.test(meas), 'measurement.js must not call ensureGtagInitialized unconditionally');

const mainJs = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
assert.ok(mainJs.includes('data-rfq-retry'), 'main.js must offer retry button on failure');
assert.ok(mainJs.includes('rfq_submit'), 'main.js must fire rfq_submit on confirmed server receipt');

// Validate api/rfq.php and .htaccess
const rfqPhp = fs.readFileSync(path.join(root, 'api/rfq.php'), 'utf8');
assert.ok(rfqPhp.includes('flock($logFp, LOCK_EX)'), 'api/rfq.php must lock file on append');
assert.ok(rfqPhp.includes('JSON_UNESCAPED_UNICODE'), 'api/rfq.php must preserve Arabic UTF-8');
assert.ok(rfqPhp.includes('company_website'), 'api/rfq.php must check honeypot');
assert.ok(fs.existsSync(path.join(root, 'api/_storage/.htaccess')), 'api/_storage/.htaccess must exist');

const htaccess = fs.readFileSync(path.join(root, '.htaccess'), 'utf8');
assert.ok(htaccess.includes('Options -Indexes'));
assert.ok(htaccess.includes('^api/_storage'));

console.log('ALL EC EGYPT V9 VERIFICATION CHECKS PASSED (21 HTML files, 20 sitemap URLs, JSON-LD, GA4, RFQ, .htaccess).');
