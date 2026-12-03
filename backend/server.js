/**
 * KIRO OS — Control Plane Server
 * Express + raw WebSocket (no ws-dependency on handshake path; ws library for frames).
 * Serves the frontend, streams swarm telemetry, exposes the ShipOS and Gatekeeper APIs.
 *
 * Run:  node backend/server.js
 * Dev:  PORT=3001 node backend/server.js
 */
import http            from 'node:http';
import path            from 'node:path';
import { fileURLToPath } from 'node:url';

import express         from 'express';
import { WebSocketServer } from 'ws';

import { KiroSwarmEngine } from './orchestrator/swarm.js';
import { verifyReceipt }   from './verification/receipt.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT      = path.join(__dirname, '..');          // workspace-member-mate/kiro-os-mvp/
const PORT      = Number(process.env.PORT) || 3000;

const app    = express();
const server = http.createServer(app);
const wss    = new WebSocketServer({ server });
const swarm  = new KiroSwarmEngine();

// ── middleware ────────────────────────────────────────────────────────────────
app.use(express.json());

// Serve the whole project root as static (index.html, assets/, sandboxes/, workers/)
app.use(express.static(ROOT));

// ── WebSocket broadcast ───────────────────────────────────────────────────────
function broadcast(payload) {
  const msg = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === 1 /* OPEN */) client.send(msg);
  });
}

wss.on('connection', (ws) => {
  // Send the current ledger snapshot so the UI is immediately in sync.
  ws.send(JSON.stringify({ type: 'INIT', ledger: swarm.ledger, tasks: [...swarm.tasks.values()] }));
});

swarm.on('task:update', ({ task, ledger }) => {
  broadcast({ type: 'TASK_UPDATE', task, ledger });
});

// ── REST API ──────────────────────────────────────────────────────────────────

/**
 * POST /api/shipos/intake
 * Body: { repoUrl, proxyChoice? }
 * Creates a new swarm pipeline and returns taskId immediately.
 */
app.post('/api/shipos/intake', async (req, res) => {
  const { repoUrl, proxyChoice } = req.body ?? {};
  if (!repoUrl) return res.status(400).json({ error: 'repoUrl is required' });

  const taskId = `kiro-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  try {
    const task = await swarm.startShipOSPipeline(taskId, repoUrl, proxyChoice);
    res.json({ taskId: task.id, status: task.status, startedAt: task.startedAt });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/gatekeeper/:taskId
 * Body: { approved: boolean, operator?: string }
 * Resolves a JEVS Gatekeeper pause.
 */
app.post('/api/gatekeeper/:taskId', async (req, res) => {
  const { approved, operator } = req.body ?? {};
  try {
    const task = await swarm.resolveGatekeeper(req.params.taskId, Boolean(approved), operator);
    res.json({ taskId: task.id, status: task.status, stage: task.stage });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * GET /api/task/:taskId
 * Returns the current task state.
 */
app.get('/api/task/:taskId', (req, res) => {
  const task = swarm.tasks.get(req.params.taskId);
  if (!task) return res.status(404).json({ error: 'task not found' });
  res.json(task);
});

/**
 * GET /api/ledger
 * Returns all receipts.
 */
app.get('/api/ledger', (_req, res) => {
  res.json({ count: swarm.ledger.length, receipts: swarm.ledger });
});

/**
 * GET /api/ledger/:hash/verify
 * Verifies a receipt by its hash.
 */
app.get('/api/ledger/:hash/verify', (req, res) => {
  try {
    const result = swarm.verifyByHash(req.params.hash);
    res.json(result);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

/**
 * GET /api/health
 */
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    build:  'kiro-os-mvp/1.7.0',
    tasks:  swarm.tasks.size,
    ledger: swarm.ledger.length,
    uptime: process.uptime(),
  });
});

// ── start ──────────────────────────────────────────────────────────────────────
server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  KIRO OS Control Plane\n  http://127.0.0.1:${PORT}\n`);
  console.log(`  ShipOS:     POST /api/shipos/intake`);
  console.log(`  Gatekeeper: POST /api/gatekeeper/:taskId`);
  console.log(`  Ledger:     GET  /api/ledger`);
  console.log(`  Health:     GET  /api/health\n`);
});
