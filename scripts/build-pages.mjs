#!/usr/bin/env node
// Explicit public distribution: never copy the entire repository into Pages.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
const root = resolve('.');
const dist = join(root, '_site');
const rootReal = realpathSync(root);
const files = [
  'index.html', 'index-v1.6.html', 'README.md', 'LICENSE', '.nojekyll',
  'backend/receipt.js', 'backend/swarm.js',
  'manifest.webmanifest', 'robots.txt', 'sitemap.xml', 'llms.txt',
  'llms-full.txt', 'project.schema.json'
];
const directories = ['assets', 'sandboxes', 'workers'];
function safe(p) {
  const resolved = resolve(root, p);
  if (resolved !== root && !resolved.startsWith(root + sep)) throw new Error('Path outside repository: ' + p);
  let current = root;
  for (const segment of relative(root, resolved).split(sep).filter(Boolean)) {
    current = join(current, segment);
    if (!existsSync(current)) return;
    if (lstatSync(current).isSymbolicLink()) throw new Error('Symbolic link forbidden: ' + p);
  }
  const real = realpathSync(resolved);
  if (real !== rootReal && !real.startsWith(rootReal + sep)) throw new Error('Resolved path escapes root: ' + p);
}
function copyFile(p) {
  if (!existsSync(join(root, p))) {
    if (['index.html','LICENSE','.nojekyll'].includes(p)) throw new Error('Required file missing: ' + p);
    return;
  }
  safe(p);
  const to = join(dist, p);
  mkdirSync(dirname(to), { recursive: true });
  cpSync(join(root, p), to);
}
function copyDirectory(p) {
  if (!existsSync(join(root, p))) throw new Error('Required public directory missing: ' + p);
  safe(p);
  for (const entry of readdirSync(join(root, p), { withFileTypes: true })) {
    const rel = join(p, entry.name);
    if (entry.isSymbolicLink()) throw new Error('Public symlink forbidden: ' + rel);
    if (entry.isDirectory()) copyDirectory(rel);
    else if (entry.isFile()) copyFile(rel);
    else throw new Error('Unsupported public node: ' + rel);
  }
}
if (dist === root) throw new Error('Unsafe destination');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
for (const p of files) copyFile(p);
for (const p of directories) copyDirectory(p);
console.log('KIRO OS Pages: allowlisted public bundle built at _site/');
