/** Sliding-window kuota AI per user_id (in-memory, per proses Node). */
const buckets = new Map();

function readPositiveIntEnv(name, fallback) {
  const raw = process.env[name];
  const n = Number.parseInt(raw, 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function pruneExpiredBuckets(now, windowMs) {
  for (const [id, stamps] of buckets) {
    const valid = stamps.filter((ts) => ts > now - windowMs);
    if (valid.length === 0) {
      buckets.delete(id);
    } else if (valid.length !== stamps.length) {
      buckets.set(id, valid);
    }
  }
}

/**
 * Mengosongkan state kuota — hanya untuk suite uji.
 */
export function resetAiQuotaForTests() {
  buckets.clear();
}

/**
 * Ukuran Map kuota — hanya untuk suite uji.
 */
export function quotaMapSizeForTests() {
  return buckets.size;
}

/**
 * Mencatat satu penerimaan kuota atau melempar AI_QUOTA bila jendela penuh.
 */
export function assertAiQuota(userId, now = Date.now()) {
  const key = Number(userId);
  const limit = readPositiveIntEnv('AI_QUOTA_LIMIT', 6);
  const windowMs = readPositiveIntEnv('AI_QUOTA_WINDOW_MS', 600000);

  pruneExpiredBuckets(now, windowMs);

  let stamps = buckets.get(key) || [];
  stamps = stamps.filter((ts) => ts > now - windowMs);

  if (stamps.length >= limit) {
    const oldest = Math.min(...stamps);
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    const err = new Error(
      `Kuota analisis AI untuk akun ini sudah tercapai. Coba lagi dalam ${retryAfterSeconds} detik.`
    );
    err.status = 429;
    err.code = 'AI_QUOTA';
    err.retryAfterSeconds = retryAfterSeconds;
    throw err;
  }

  stamps.push(now);
  buckets.set(key, stamps);
}
