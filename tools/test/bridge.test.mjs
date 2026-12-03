import { spawn } from 'node:child_process';
import assert from 'node:assert';
setTimeout(() => { console.log('TIMEOUT'); process.exit(2); }, 15000).unref?.();
import fs from 'node:fs'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
// copy to a space-free temp path: KIRO_ACP_CMD is split on whitespace
const MOCK = os.tmpdir() + '/kiro-mock-acp.mjs'; fs.copyFileSync(fileURLToPath(new URL('./mock-acp.mjs', import.meta.url)), MOCK);
const TOKEN = 't0k', PORT = 20000 + Math.floor(Math.random() * 20000);
const b = spawn('node', ['tools/kiro-bridge.mjs', '--port', PORT, '--root', '/tmp/kb-test'], { env: { ...process.env, KIRO_BRIDGE_TOKEN: TOKEN, KIRO_ACP_CMD: 'node ' + MOCK } });
b.stderr.on('data', (d) => console.log('bridge stderr:', String(d)));
await new Promise((r) => b.stdout.on('data', (d) => String(d).includes('listening') && r()));
const open = (q) => new Promise((res) => { const w = new WebSocket(`ws://127.0.0.1:${PORT}/?${q}`); w.onopen = () => res(w); w.onerror = () => res(null); });
const call = (w, id, method, params) => new Promise((res) => {
  const ups = [];
  w.addEventListener('message', function h(e) { const m = JSON.parse(e.data); if (m.bridge !== 'agent') return; const j = JSON.parse(m.line);
    if (j.method === 'session/update') ups.push(j); if (j.id === id) { w.removeEventListener('message', h); res({ j, ups }); } });
  w.send(JSON.stringify({ line: JSON.stringify({ jsonrpc: '2.0', id, method, params }) }));
});
assert.equal(await open(`sandbox=ide&token=wrong`), null, 'bad token refused');
const ide = await open(`sandbox=ide&token=${TOKEN}`), crew = await open(`sandbox=crew&token=${TOKEN}`);
assert.ok(ide && crew, 'two sandboxes attach');
assert.equal(await open(`sandbox=ide&token=${TOKEN}`), null, 'second attach to same sandbox refused');
assert.equal(await open(`sandbox=shell&token=${TOKEN}`), null, 'unknown sandbox refused');
assert.equal((await call(ide, 1, 'initialize', { protocolVersion: 1 })).j.result.agentInfo.name, 'mock-acp');
const s1 = (await call(ide, 2, 'session/new', { cwd: '/x', mcpServers: [] })).j.result.sessionId;
const s2 = (await call(crew, 1, 'session/new', { cwd: '/x', mcpServers: [] })).j.result.sessionId;
assert.notEqual(s1, s2); assert.equal(s1, 'mock-ide'); assert.equal(s2, 'mock-crew');
const r = await call(ide, 3, 'session/prompt', { sessionId: s1, prompt: [{ type: 'text', text: 'hi' }] });
assert.equal(r.ups[0].params.update.content.text, 'echo: hi'); assert.equal(r.j.result.stopReason, 'end_turn');
console.log('bridge: 7 checks passed'); b.kill(); process.exit(0);
