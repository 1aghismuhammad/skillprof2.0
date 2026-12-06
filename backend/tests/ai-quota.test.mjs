import test from 'node:test';
import assert from 'node:assert/strict';
import { assertAiQuota, resetAiQuotaForTests } from '../lib/ai/quota.js';

test('assertAiQuota: sliding window dengan jam suntikan', async (t) => {
  const previousLimit = process.env.AI_QUOTA_LIMIT;
  const previousWindow = process.env.AI_QUOTA_WINDOW_MS;

  process.env.AI_QUOTA_LIMIT = '6';
  process.env.AI_QUOTA_WINDOW_MS = '600000';
  resetAiQuotaForTests();

  t.after(() => {
    process.env.AI_QUOTA_LIMIT = previousLimit || '1000';
    if (previousWindow === undefined) {
      delete process.env.AI_QUOTA_WINDOW_MS;
    } else {
      process.env.AI_QUOTA_WINDOW_MS = previousWindow;
    }
    resetAiQuotaForTests();
  });

  const base = 1_700_000_000_000;
  const userId = 42;

  for (let i = 0; i < 6; i++) {
    assert.doesNotThrow(() => assertAiQuota(userId, base + i * 1000));
  }

  assert.throws(
    () => assertAiQuota(userId, base + 7000),
    (err) =>
      err.code === 'AI_QUOTA' &&
      err.status === 429 &&
      err.retryAfterSeconds >= 1 &&
      /Coba lagi dalam \d+ detik/.test(err.message)
  );

  // Cap waktu yang lebih tua dari jendela tidak dihitung
  resetAiQuotaForTests();
  assertAiQuota(userId, base);
  assert.doesNotThrow(() => assertAiQuota(userId, base + 600_001));

  // Dua userId tidak saling menghabiskan ember
  resetAiQuotaForTests();
  for (let i = 0; i < 6; i++) {
    assertAiQuota(100, base + i);
  }
  assert.doesNotThrow(() => assertAiQuota(200, base + 10));
});
