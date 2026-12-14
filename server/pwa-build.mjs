import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Called after Vite has generated HTML and copied the public directory.
export function stampPwa(dir) {
  const read = name => readFileSync(join(dir, name), 'utf8');
  const write = (name, content) => writeFileSync(join(dir, name), content);
  const digest = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const versionIcon = path => path + '?v=' + digest(readFileSync(join(dir, path)));

  // Existing installations may still request the original, unversioned paths.
  const manifest = JSON.parse(read('manifest.json'));
  for (const icon of manifest.icons) {
    const original = icon.src.replace('/pwa/kartvicio-', '/pwa/icon-');
    if (original !== icon.src) copyFileSync(join(dir, icon.src), join(dir, original));
    icon.src = versionIcon(icon.src);
  }
  write('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
  const html = read('index.html').replace(/\/pwa\/kartvicio-\d+\.png/g, versionIcon);
  const worker = read('sw.js');
  const hash = createHash('sha256');
  hash.update(html).update(worker);
  for (const name of readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(file => file.isFile() && !['index.html', 'sw.js', 'version.json'].includes(file.name))
    .map(file => join(file.parentPath, file.name)).sort()) {
    hash.update(readFileSync(name));
  }
  const version = hash.digest('hex').slice(0, 16);
  write('index.html', html.replace('</head>', '  <meta name="kartvicio-version" content="' + version + '" />\n  </head>'));
  write('sw.js', worker.replace('__KARTVICIO_VERSION__', version));
  write('version.json', JSON.stringify({ version }) + '\n');
}
