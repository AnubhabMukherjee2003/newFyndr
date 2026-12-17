import { readFile, writeFile } from 'node:fs/promises';

const fallback = 'http://localhost:4000/api';
let apiUrl = fallback;

try {
  const envText = await readFile(new URL('../.env', import.meta.url), 'utf8');
  const entry = envText.split(/\r?\n/).find((line) => /^\s*API_URL\s*=/.test(line));
  if (entry) {
    apiUrl = entry.replace(/^\s*API_URL\s*=\s*/, '').replace(/^(['"])(.*)\1\s*$/, '$2').trim() || fallback;
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const generated = `// Generated from admin/.env by scripts/generate-api-config.mjs.\nexport const API_BASE_URL = ${JSON.stringify(apiUrl.replace(/\/$/, ''))};\n`;
await writeFile(new URL('../src/app/api-config.generated.ts', import.meta.url), generated);
