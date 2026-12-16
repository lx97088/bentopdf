#!/usr/bin/env node
/**
 * 移除 dist 目录中超过 Cloudflare Pages 单文件限制（25 MiB）的资源。
 * 默认阈值 24 MiB，留出安全余量，避免边界误差。
 *
 * 用法：node scripts/remove-oversized-assets.mjs
 * 可通过环境变量 MAX_ASSET_BYTES 覆盖阈值（字节）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');
const MAX_BYTES = Number(process.env.MAX_ASSET_BYTES || 24 * 1024 * 1024); // 24 MiB

if (!fs.existsSync(distDir)) {
  console.error(`[remove-oversized-assets] dist directory not found: ${distDir}`);
  process.exit(1);
}

function walk(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full));
    } else {
      const stat = fs.statSync(full);
      if (stat.size > MAX_BYTES) results.push({ full, size: stat.size });
    }
  }
  return results;
}

const oversized = walk(distDir);

if (oversized.length === 0) {
  console.log(`[remove-oversized-assets] No files exceed ${(MAX_BYTES / (1024 * 1024)).toFixed(1)} MiB.`);
  process.exit(0);
}

for (const { full, size } of oversized) {
  const rel = path.relative(distDir, full).split(path.sep).join('/');
  fs.unlinkSync(full);
  console.warn(
    `[remove-oversized-assets] Removed ${rel} (${(size / (1024 * 1024)).toFixed(2)} MiB) — exceeds Cloudflare Pages 25 MiB per-file limit.`
  );
}

console.log(
  `[remove-oversized-assets] Removed ${oversized.length} oversized file(s). ` +
  `LibreOffice-based conversions (Word/Excel/PPT → PDF) will be unavailable in this deployment. ` +
  `See Cloudflare R2 + Pages Function setup if you need them.`
);