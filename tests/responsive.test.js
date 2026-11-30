/**
 * Cross-device readiness checks for the static page: mobile/tablet metadata,
 * installability assets, safe-area and dynamic-viewport CSS, touch-input hints
 * and the absence of fixed-width layouts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../index1.html', import.meta.url), 'utf8');
const clientSource = readFileSync(new URL('../js/chardho-api.js', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
const dom = new JSDOM(html);
const { document } = dom.window;
const css = Array.from(document.querySelectorAll('style'))
  .map((style) => style.textContent)
  .join('\n');

function pngSize(path) {
  const buffer = readFileSync(new URL(`../${path}`, import.meta.url));
  assert.equal(buffer.slice(1, 4).toString('ascii'), 'PNG', `${path} should be a PNG`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

test('viewport opts into safe areas and correct mobile scaling', () => {
  const viewport = document.querySelector('meta[name="viewport"]');
  assert.ok(viewport, 'viewport meta is required');
  assert.match(viewport.content, /width=device-width/);
  assert.match(viewport.content, /initial-scale=1/);
  assert.match(viewport.content, /viewport-fit=cover/);
});

test('device and social metadata is present', () => {
  assert.ok(document.querySelector('meta[name="description"]').content.length > 50);
  const themeColors = document.querySelectorAll('meta[name="theme-color"]');
  assert.equal(themeColors.length, 2, 'light and dark browser chrome colours');
  assert.equal(document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href'), 'apple-touch-icon.png');
  assert.ok(document.querySelector('meta[name="apple-mobile-web-app-capable"]'));
  assert.equal(document.querySelector('meta[property="og:title"]').content.includes('Chardho'), true);
  assert.equal(document.querySelector('meta[name="twitter:card"]').content, 'summary_large_image');
});

test('the site is installable as a PWA with correctly sized icons', () => {
  const link = document.querySelector('link[rel="manifest"]');
  assert.ok(link);
  assert.equal(link.getAttribute('href'), 'manifest.webmanifest');

  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.lang, 'en-IN');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);

  for (const icon of manifest.icons) {
    assert.ok(existsSync(new URL(`../${icon.src}`, import.meta.url)), `${icon.src} must exist`);
    const { width, height } = pngSize(icon.src);
    const [expectedWidth, expectedHeight] = icon.sizes.split('x').map(Number);
    assert.equal(width, expectedWidth, `${icon.src} width`);
    assert.equal(height, expectedHeight, `${icon.src} height`);
  }

  const maskable = manifest.icons.find((icon) => icon.purpose === 'maskable');
  assert.ok(maskable, 'Android adaptive icons need a maskable source');

  assert.deepEqual(pngSize('apple-touch-icon.png'), { width: 180, height: 180 });
  assert.deepEqual(pngSize('favicon-32.png'), { width: 32, height: 32 });
  assert.deepEqual(pngSize('favicon-16.png'), { width: 16, height: 16 });
});

test('safe areas, dynamic viewport and iOS input zoom are handled in CSS', () => {
  assert.match(css, /viewport-fit|safe-area-inset-top/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /safe-area-inset-left/);
  assert.match(css, /100dvh/, 'dialogs should size against the dynamic viewport');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /pointer:\s*coarse/, 'larger touch targets for touch screens');
  assert.match(css, /font-size:\s*16px\s*!important/, 'prevent iOS focus zoom');
  assert.match(css, /text-size-adjust:\s*100%/);
  assert.match(css, /#mobile-menu\s*\{[^}]*overflow-y:\s*auto/s, 'mobile drawer scrolls');
});

test('modals are scrollable dialogs, not clipped panels', () => {
  for (const id of ['enroll-modal', 'cert-modal']) {
    const modal = document.getElementById(id);
    assert.ok(modal);
    assert.equal(modal.getAttribute('role'), 'dialog');
    assert.equal(modal.getAttribute('aria-modal'), 'true');
    assert.ok(modal.getAttribute('aria-label'));
  }
  const panel = document.querySelector('#cert-modal > div');
  assert.match(panel.className, /max-h-\[92vh\]/);
  assert.match(panel.className, /overflow-y-auto/);
});

test('the admin enrollment table scrolls instead of crushing on phones', () => {
  const table = document.querySelector('#admin-enrollments-tbody').closest('table');
  assert.match(table.className, /min-w-\[540px\]/);
  assert.match(table.parentElement.className, /overflow-x-auto/);
});

test('inputs request the right keyboards and autofill on phones', () => {
  assert.equal(document.getElementById('enroll-phone').getAttribute('inputmode'), 'tel');
  assert.equal(document.getElementById('contact-phone').getAttribute('inputmode'), 'tel');
  assert.equal(document.getElementById('stu-otp').getAttribute('autocomplete'), 'one-time-code');
  assert.equal(document.getElementById('stu-otp').getAttribute('inputmode'), 'numeric');
  assert.equal(document.getElementById('adm-pin').getAttribute('inputmode'), 'numeric');
  assert.equal(document.getElementById('stu-pass').getAttribute('autocomplete'), 'current-password');
  assert.equal(document.getElementById('enroll-name').getAttribute('autocomplete'), 'name');
});

test('phone numbers are tappable from mobile devices', () => {
  const telLinks = document.querySelectorAll('a[href^="tel:"]');
  assert.ok(telLinks.length >= 2, `expected at least 2 tel: links, found ${telLinks.length}`);
  assert.equal(telLinks[0].getAttribute('href'), 'tel:+919492620142');
});

test('no fixed-width layout utilities or inline widths break small screens', () => {
  const fixedWidth = [];
  for (const el of document.querySelectorAll('[class]')) {
    for (const token of String(el.className).split(/\s+/)) {
      // min-w-* is allowed (it drives the scrollable table); w-[…px] is not.
      if (/^w-\[\d+px\]$/.test(token)) fixedWidth.push(token);
    }
  }
  assert.deepEqual(fixedWidth, [], `fixed widths found: ${fixedWidth.join(', ')}`);
  const inlineWidths = Array.from(document.querySelectorAll('[style]')).filter((el) =>
    /(^|;)\s*width:\s*\d+px/.test(el.getAttribute('style')),
  );
  assert.deepEqual(inlineWidths, []);
});

test('PWA shortcuts deep-link into the right portal/page', () => {
  for (const shortcut of manifest.shortcuts || []) {
    assert.match(shortcut.url, /^\/index1\.html\?page=[a-z-]+$/);
  }
  assert.match(clientSource, /openRequestedPage/);
  assert.match(clientSource, /URLSearchParams/);
  assert.match(clientSource, /'faculty-portal'/);
});
