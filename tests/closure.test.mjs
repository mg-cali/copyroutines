import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = fileURLToPath(new URL('..', import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json')));
function route(url, method = 'GET') {
  const headers = {};
  for (const rule of config.routes) {
    if (!new RegExp(rule.src).test(new URL(url, 'https://copyroutines.com').pathname)) continue;
    if (rule.methods && !rule.methods.includes(method)) continue;
    Object.assign(headers, rule.headers);
    if (!rule.continue) return { status: rule.status || 200, destination: rule.dest, headers };
  }
  throw new Error('Unmatched request');
}
test('build produces only inert static closure files without application dependencies', () => {
  execFileSync(process.execPath, ['scripts/build-closure.mjs'], { cwd: root, env: { PATH: process.env.PATH } });
  const output = path.join(root, config.outputDirectory);
  assert.deepEqual(fs.readdirSync(output).sort(), ['index.html', 'robots.txt']);
  const html = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
  assert.match(html, /<h1>CopyRoutines has closed\.<\/h1>/);
  assert.match(html, /noindex, nofollow/);
  assert.doesNotMatch(html, /<script|<form|<iframe|https?:|fetch\(|<a\b|<img\b/i);
  assert.equal(fs.readFileSync(path.join(output, 'robots.txt'), 'utf8'), 'User-agent: *\nAllow: /\n');
  assert.equal(config.framework, null);
  assert.equal(config.installCommand, 'node --version');
  assert.equal(config.buildCommand, 'node scripts/build-closure.mjs');
});
test('homepage and crawl instructions remain readable; every retired path and mutation is gone', () => {
  for (const method of ['GET', 'HEAD']) {
    assert.equal(route('/', method).status, 200);
    assert.equal(route('/robots.txt', method).status, 200);
  }
  for (const url of ['/login', '/signup', '/account', '/routines/morning-day-brief', '/guides', '/api/auth/request', '/api/subscribe', '/api/copy', '/api/analytics', '/sitemap.xml', '/index.html', '/_next/static/old.js', '/unknown?x=1']) {
    for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
      const response = route(url, method);
      assert.equal(response.status, 410, `${method} ${url}`);
      assert.equal(response.headers['X-Robots-Tag'], 'noindex, nofollow');
      assert.equal(response.headers['Cache-Control'], 'no-store');
    }
  }
  assert.equal(route('/', 'POST').status, 410);
  assert.equal(route('/robots.txt', 'POST').status, 410);
});
