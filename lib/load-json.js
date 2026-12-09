// Read one of the data/*.json catalogues next to the code.
//
// From a checkout or an npm install the files are on disk, so node:fs reads
// them. The same server can also be run straight from a URL —
//
//   deno run -A https://raw.githubusercontent.com/ij8055563-wq/Autocat-mec/main/index.js
//
// — and there the module graph is https, so there is no disk to read:
// `readFileSync(new URL('…', import.meta.url))` throws "The URL must be of
// scheme file". In that case the same JSON comes over fetch instead.
//
// Call it as loadJson(import.meta.url, '../data/errors.json'), so the path
// resolves against the calling module whether that is file:// or https://.

export async function loadJson(importMetaUrl, relative) {
  const url = new URL(relative, importMetaUrl);

  if (url.protocol === 'file:') {
    // Imported lazily: a URL run never touches the filesystem.
    const { readFileSync } = await import('node:fs');
    return JSON.parse(readFileSync(url, 'utf8'));
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Cannot load ${url.href}: unsupported scheme "${url.protocol}"`);
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Cannot load ${url.href}: HTTP ${response.status}`);
  }
  return await response.json();
}
