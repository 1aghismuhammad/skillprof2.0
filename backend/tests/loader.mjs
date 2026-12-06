import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Batas kuota AI tinggi untuk suite integrasi (boleh diturunkan per-tes).
process.env.AI_QUOTA_LIMIT = process.env.AI_QUOTA_LIMIT || '1000';

const projectRoot = path.resolve('.');

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'next/server') {
    return nextResolve('next/server.js', context);
  }
  if (specifier.startsWith('@/')) {
    const relativePath = specifier.slice(2);
    let targetPath = path.join(projectRoot, relativePath);
    if (!path.extname(targetPath)) {
      targetPath += '.js';
    }
    const resolvedUrl = pathToFileURL(targetPath).href;
    return nextResolve(resolvedUrl, context);
  }
  return nextResolve(specifier, context);
}
