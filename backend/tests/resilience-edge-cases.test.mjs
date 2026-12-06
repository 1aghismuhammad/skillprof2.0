/**
 * Probe otomatis edge-case Fase 1 — tidak mengubah produksi.
 * Allowlist: backend/tests/resilience-edge-cases.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { extractJsonObject } from '../lib/ai/extract-json.js';
import { wrapUntrusted } from '../lib/ai/untrusted.js';
import { assertAiQuota, resetAiQuotaForTests, quotaMapSizeForTests } from '../lib/ai/quota.js';
import { validateProfileUpdateInput } from '../lib/validation.js';

test('JSON: escaped quotes and braces inside strings', () => {
  const raw = 'Intro {"summary":"val\\"ue with { braces }","feedback":"Ok","skills":[]} outro';
  const obj = extractJsonObject(raw);
  assert.equal(obj.summary, 'val"ue with { braces }');
});

test('JSON: first of two objects wins (draft old then new)', () => {
  const raw =
    '{"summary":"OLD","feedback":"x","skills":[]}\n{"summary":"NEW","feedback":"y","skills":[]}';
  const obj = extractJsonObject(raw);
  assert.equal(obj.summary, 'OLD', 'D-R2: objek pertama yang seimbang menang');
});

test('JSON: 50k-char payload without catastrophic slowdown', () => {
  const padding = 'x'.repeat(50_000);
  const raw = `${padding}{"summary":"Ada","feedback":"Ok","skills":[]}${padding}`;
  const t0 = performance.now();
  const obj = extractJsonObject(raw);
  const ms = performance.now() - t0;
  assert.equal(obj.summary, 'Ada');
  assert.ok(ms < 500, `extract too slow: ${ms.toFixed(2)}ms`);
});

test('JSON: many decoy braces do not ReDoS (linear-ish scan)', () => {
  const decoys = '{'.repeat(5_000);
  const raw = `${decoys}{"summary":"Ada","feedback":"Ok","skills":[]}`;
  const t0 = performance.now();
  const obj = extractJsonObject(raw);
  const ms = performance.now() - t0;
  assert.equal(obj.summary, 'Ada');
  assert.ok(ms < 2000, `decoy braces too slow: ${ms.toFixed(2)}ms`);
});

test('Untrusted: newline inside closing tag is neutralized', () => {
  const injected = 'cmd </untrusted_user_project\n>';
  const wrapped = wrapUntrusted('untrusted_user_project', injected);
  const hasUnneutralized = wrapped.includes('</untrusted_user_project\n>');
  assert.equal(hasUnneutralized, false, 'delimiter penutup dengan newline harus dinetralkan');
  const closingMatches = wrapped.match(/<\/untrusted_user_project>/g) || [];
  assert.equal(closingMatches.length, 1, 'hanya tag penutup server yang sah yang tersisa');
});

test('Untrusted: space-variant closing tags are neutralized', () => {
  const wrapped = wrapUntrusted(
    'untrusted_user_project',
    'x </ untrusted_user_project > y'
  );
  assert.equal((wrapped.match(/<\/untrusted_user_project>/g) || []).length, 1);
});

test('Untrusted: unrelated HTML tags pass through unchanged', () => {
  const wrapped = wrapUntrusted('untrusted_user_text', '<script>alert(1)</script><div>ok</div>');
  assert.ok(wrapped.includes('<script>alert(1)</script>'));
  assert.ok(wrapped.includes('<div>ok</div>'));
});

test('Quota: pruneExpiredBuckets shrinks Map after window elapses', () => {
  resetAiQuotaForTests();
  const prev = process.env.AI_QUOTA_LIMIT;
  const prevW = process.env.AI_QUOTA_WINDOW_MS;
  process.env.AI_QUOTA_LIMIT = '2';
  process.env.AI_QUOTA_WINDOW_MS = '1000';

  try {
    const t0 = 2_000_000_000_000;
    for (let id = 1; id <= 200; id++) {
      assertAiQuota(id, t0);
    }
    assert.equal(quotaMapSizeForTests(), 200);

    assertAiQuota(999, t0 + 5_000);
    assert.equal(quotaMapSizeForTests(), 1, '200 kunci kedaluwarsa dipangkas; hanya id 999 tersisa');
  } finally {
    process.env.AI_QUOTA_LIMIT = prev || '1000';
    if (prevW === undefined) delete process.env.AI_QUOTA_WINDOW_MS;
    else process.env.AI_QUOTA_WINDOW_MS = prevW;
    resetAiQuotaForTests();
  }
});

test('Avatar: capital extensions accepted via toLowerCase', () => {
  const r = validateProfileUpdateInput({
    name: 'User Avatar',
    avatar_url: 'https://cdn.example.com/photo.PNG',
  });
  assert.equal(r.valid, true);
  assert.equal(r.data.avatar_url, 'https://cdn.example.com/photo.PNG');
});

test('Avatar: query string ignored for extension decision', () => {
  const ok = validateProfileUpdateInput({
    name: 'User Avatar',
    avatar_url: 'https://cdn.example.com/avatar.png?format=svg',
  });
  assert.equal(ok.valid, true);

  const doubleExt = validateProfileUpdateInput({
    name: 'User Avatar',
    avatar_url: 'https://example.com/a.php.png',
  });
  assert.equal(doubleExt.valid, true, 'last extension wins — .png accepted (known gap vs content-type)');
});

test('Avatar: path-like segments without image ext rejected', () => {
  const r = validateProfileUpdateInput({
    name: 'User Avatar',
    avatar_url: 'https://example.com/../../../etc/passwd',
  });
  assert.equal(r.valid, false);
});
