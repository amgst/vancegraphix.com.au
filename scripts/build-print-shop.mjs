// Builds the static fallback catalogue public/print-shop/catalogue.json from the
// Hublink captures in cmykhub/. The live shop normally reads the catalogue
// published from Admin → Print Shop (Firestore); this file is used only until
// the first publish, or if Firestore is unreachable.
//
// The output holds RETAIL prices only. Trade costs never leave cmykhub/ (git-ignored).
//
// Usage: npm run build:print-shop

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCostModel, applyPricing } from '../lib/printShopTransform.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawPath = path.join(root, 'cmykhub', 'hublink-catalogue-raw.json');
const pricesPath = path.join(root, 'cmykhub', 'hublink-wf-prices.json');
const configPath = path.join(root, 'data', 'printShopConfig.json');
const outDir = path.join(root, 'public', 'print-shop');
const outPath = path.join(outDir, 'catalogue.json');

if (!fs.existsSync(rawPath)) {
  console.log('[print-shop] cmykhub/hublink-catalogue-raw.json not found — keeping the existing catalogue.json.');
  process.exit(0);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const raw = JSON.parse(fs.readFileSync(rawPath, 'utf8')).endpoints;
const captured = fs.existsSync(pricesPath) ? JSON.parse(fs.readFileSync(pricesPath, 'utf8')) : null;

const costModel = buildCostModel(raw, captured, config.skipFinishingPattern);
if (costModel.testCapture) console.warn('[print-shop] WARNING: hublink-wf-prices.json is a TEST capture.');
const output = applyPricing(costModel, config);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(output));
const priced = output.products.filter((p) => p.sizes.length).length;
console.log(
  `[print-shop] ${output.categories.length} categories, ${output.groups.length} groups, ${output.products.length} products (${priced} priced) → public/print-shop/catalogue.json`
);
