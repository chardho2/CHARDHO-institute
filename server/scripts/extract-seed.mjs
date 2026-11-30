#!/usr/bin/env node
/**
 * Extracts the demo content embedded in index1.html (courses, faculty,
 * announcements, certificate register and enrollment log) into
 * server/seed-data.json so the API serves exactly the same catalog the
 * static site renders.
 *
 * Usage: node server/scripts/extract-seed.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const html = readFileSync(resolve(root, 'index1.html'), 'utf8');

/** Find the balanced `[...]` or `{...}` literal that starts at `start`. */
function readLiteral(source, start) {
  const open = source[start];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let quote = null;
  let escaped = false;

  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];

    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Unbalanced literal starting at offset ${start}`);
}

function extract(marker, openChar = '[') {
  const at = html.indexOf(marker);
  if (at === -1) throw new Error(`Could not find "${marker}" in index1.html`);
  const literalStart = html.indexOf(openChar, at + marker.length);
  const literal = readLiteral(html, literalStart);
  // Content in the HTML is plain data (no functions), so evaluating it is safe.
  return new Function(`"use strict"; return (${literal});`)();
}

const courses = extract('const courses =');
const faculty = extract('const facultyMembers =');
const announcements = extract('const announcements =');
const certificates = extract('const verifiedCertificates =', '{');
const enrollments = extract('const enrollmentsLog =');

// The site's quick-verify chip points at CHARDHO-AI-2026-4190 while the demo
// register used a typo'd key. Register the canonical ID too so the obvious
// demo flow verifies.
const ai = certificates['CHARDHO--2026-4190'];
if (ai && !certificates['CHARDHO-AI-2026-4190']) {
  certificates['CHARDHO-AI-2026-4190'] = ai;
  delete certificates['CHARDHO--2026-4190'];
}

const payload = {
  generatedAt: new Date().toISOString(),
  source: 'index1.html',
  courses,
  faculty,
  announcements,
  certificates,
  enrollments,
};

mkdirSync(resolve(here, '..'), { recursive: true });
const out = resolve(here, '../seed-data.json');
writeFileSync(out, `${JSON.stringify(payload, null, 2)}\n`);
console.log(
  `Wrote ${out}: ${courses.length} courses, ${faculty.length} faculty, ` +
    `${announcements.length} announcements, ${Object.keys(certificates).length} certificates, ` +
    `${enrollments.length} enrollments.`,
);
