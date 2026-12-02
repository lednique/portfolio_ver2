/* Отчёт о том, что записалось в content/gphotos.json — через GitHub Issue,
 * потому что логи Actions из этого окружения недоступны. Issue обновляется
 * (переиспользуется), чтобы не плодить уведомления. */
import fs from 'node:fs';

const TOKEN = process.env.GITHUB_TOKEN;
const REPO = process.env.GITHUB_REPOSITORY;
const TITLE = 'Google Photos: состояние загрузки альбомов';

if (!TOKEN || !REPO) {
  console.log('Нет GITHUB_TOKEN/GITHUB_REPOSITORY — пропускаем уведомление');
  process.exit(0);
}

const file = 'content/gphotos.json';
let data = null;
try {
  data = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch {
  data = null;
}

const albums = data?.albums || {};
const lines = Object.entries(albums).map(([url, entry]) => {
  const count = Array.isArray(entry?.photos) ? entry.photos.length : 0;
  return `- ${url.slice(0, 70)}… → **${count}** фото (обновлено ${entry?.updatedAt || '—'})`;
});

const errorLines = (data?.errors || []).map(
  (e) => `- ${e.url.slice(0, 70)}… → ошибка: ${e.error} (HTTP ${e.status ?? '—'}, ${e.bytes ?? 0} байт)`
);

// Параллельно проверяем, доступен ли снимок, который читает сайт в первую
// очередь: ассет релиза gphotos-data.
let dataSource = '';
try {
  const res = await fetch(
    'https://github.com/lednique/portfolio_ver2/releases/download/gphotos-data/gphotos.json',
    { redirect: 'follow' }
  );
  dataSource = res.ok ? 'релиз gphotos-data доступен ✓' : `релиз gphotos-data: HTTP ${res.status}`;
} catch (error) {
  dataSource = `релиз gphotos-data недоступен: ${error.message}`;
}

const body = [
  `Обновлено: ${new Date().toISOString()}`,
  data?.updatedAt ? `Снимок: ${data.updatedAt}` : 'Снимок: нет',
  '',
  lines.length ? lines.join('\n') : '_Альбомы не найдены в site-data.json или недоступны._',
  errorLines.length ? `\nОшибки:\n${errorLines.join('\n')}` : '',
  '',
  dataSource,
].join('\n');

const api = async (path, init = {}) => {
  const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  return res;
};

const list = await api(`/issues?state=open&per_page=100`).then((r) => (r.ok ? r.json() : []));
const existing = Array.isArray(list) ? list.find((issue) => issue.title === TITLE) : null;

if (existing) {
  await api(`/issues/${existing.number}/comments`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
  console.log(`Комментарий добавлен в issue #${existing.number}`);
} else {
  const res = await api(`/issues`, {
    method: 'POST',
    body: JSON.stringify({ title: TITLE, body }),
  });
  console.log(res.ok ? 'Issue создан' : `Не удалось создать issue: ${res.status}`);
}
