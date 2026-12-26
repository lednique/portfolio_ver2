#!/usr/bin/env node
/**
 * Заливка 3D-моделей (и любых файлов из models/) в Uploadcare CDN.
 *
 * Использует Upload API (POST https://upload.uploadcare.com/base/).
 * Публичный ключ: env UPLOADCARE_PUBLIC_KEY (или --key).
 * Если задан UPLOADCARE_SECRET_KEY — подписывает загрузки (HMAC-SHA1).
 *
 * Запуск:  node scripts/ucare-models.mjs            (все файлы из models/)
 *          node scripts/ucare-models.mjs models/kotik.glb [ещё ...]
 * Результат: ucare-models.json (путь → uuid, cdn-url, размер) + вывод в stdout.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENDPOINT = 'https://upload.uploadcare.com/base/';
const PUB_KEY = process.env.UPLOADCARE_PUBLIC_KEY || '';
const SECRET = process.env.UPLOADCARE_SECRET_KEY || '';
const CDN_BASE = ((process.env.UPLOADCARE_SUBDOMAIN || '').trim()
  ? `https://${process.env.UPLOADCARE_SUBDOMAIN.trim()}.ucarecdn.com`
  : 'https://ucarecdn.com');

const MIME = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.fbx': 'application/octet-stream',
  '.obj': 'text/plain',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.zip': 'application/zip',
};

const RETRIES = 3;

if (!PUB_KEY) {
  console.error('ОШИБКА: не задан UPLOADCARE_PUBLIC_KEY');
  process.exit(1);
}

function listModels() {
  const dirs = ['models'];
  const out = [];
  for (const d of dirs) {
    const abs = path.join(ROOT, d);
    if (!fs.existsSync(abs)) continue;
    for (const f of fs.readdirSync(abs).sort()) {
      const full = path.join(abs, f);
      if (fs.statSync(full).isFile() && !f.startsWith('.')) out.push(`${d}/${f}`);
    }
  }
  return out;
}

async function uploadOne(rel) {
  const full = path.join(ROOT, rel);
  const buf = fs.readFileSync(full);
  const name = path.basename(rel);
  const ext = path.extname(rel).toLowerCase();

  const form = new FormData();
  form.append('UPLOADCARE_PUB_KEY', PUB_KEY);
  form.append('UPLOADCARE_STORE', '1');
  form.append('UPLOADCARE_FILENAME', name);
  form.append('file', new Blob([buf], { type: MIME[ext] || 'application/octet-stream' }), name);

  if (SECRET) {
    const expiration = Math.floor(Date.now() / 1000) + 300;
    const checksum = crypto.createHash('sha1').update(buf).digest('hex');
    const signature = crypto.createHmac('sha1', SECRET).update(`${expiration}&${checksum}`).digest('hex');
    form.append('expiration', String(expiration));
    form.append('signature', signature);
  }

  let lastErr = null;
  for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
    try {
      const res = await fetch(ENDPOINT, { method: 'POST', body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.file) throw new Error(json?.error || json?.detail || `HTTP ${res.status}`);
      const url = `${CDN_BASE}/${json.file}/${encodeURIComponent(name)}`;
      return { uuid: json.file, url, bytes: buf.length };
    } catch (err) {
      lastErr = err;
      if (attempt < RETRIES) await new Promise((r) => setTimeout(r, 900 * attempt));
    }
  }
  throw lastErr;
}

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const list = args.length ? args : listModels();
if (!list.length) {
  console.error('Нет файлов: положи модели в models/ или передай пути аргументами');
  process.exit(1);
}

const manifest = {};
const failed = [];
for (const rel of list) {
  try {
    const r = await uploadOne(rel);
    manifest[rel] = r;
    console.log(`MODEL ${rel} ${r.bytes}B -> ${r.url}`);
  } catch (err) {
    failed.push(rel);
    console.error(`FAIL ${rel}: ${err.message}`);
  }
}

fs.writeFileSync(path.join(ROOT, 'ucare-models.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`DONE ok=${Object.keys(manifest).length} fail=${failed.length}`);
if (failed.length) process.exit(2);
