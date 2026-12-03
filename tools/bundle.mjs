/* Bundles the project into one self-contained HTML file.
   Everything (css, js, worker sources, sandbox pages, registry) is inlined so
   the file runs from file:// with no server and no sibling assets. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const sections = {
  dashboard: 'sandboxes/dashboard.html',
  ide: 'sandboxes/ide.html',
  cli: 'sandboxes/cli.html',
  browser: 'sandboxes/browser.html',
  mobile: 'sandboxes/mobile.html',
  crew: 'sandboxes/crew.html',
  evidence: 'sandboxes/evidence.html',
  registry: 'sandboxes/registry.html',
  knowledge: 'sandboxes/knowledge.html',
  mcp: 'sandboxes/mcp.html',
  settings: 'sandboxes/settings.html'
};

const inline = {
  runtime: read('workers/runtime.js'),
  inference: read('workers/inference.js'),
  registry: JSON.parse(read('assets/registry.json')),
  sandboxes: {}
};
for (const [id, file] of Object.entries(sections)) inline.sandboxes[id] = read(file);

const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

let html = read('index.html');

// css
html = html.replace(/<link rel="stylesheet" href="assets\/kiro\.css[^"]*">/,
  () => '<style>\n' + read('assets/kiro.css') + '\n</style>');

// inline data first, then the scripts in their original order
const data = '<script>window.__KIRO_INLINE=' + safe(JSON.stringify(inline)) + ';</script>\n';
html = html.replace(/<script src="assets\/core\.js[^"]*"><\/script>/,
  () => data + '<script>' + read('assets/core.js') + '</script>');

for (const f of ['rpc', 'bridge', 'model', 'boot', 'shell']) {
  html = html.replace(new RegExp('<script src="assets/' + f + '\\.js[^"]*"></script>'),
    () => '<script>' + read('assets/' + f + '.js') + '</script>');
}

// stamp the build
html = html.replace('<title>KIRO OS — agentic browser harness</title>',
  '<title>KIRO OS — agentic browser harness (standalone)</title>');
html = html.replace('build <b id="sb-build"></b>', 'build <b id="sb-build"></b>');

const outDir = path.join(root, 'dist');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, 'KIRO-OS-standalone.html');
fs.writeFileSync(out, html);
const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
console.log('wrote', out, kb + ' kB');
