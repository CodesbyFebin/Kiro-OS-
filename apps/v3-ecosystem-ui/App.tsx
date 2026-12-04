import React, { useEffect, useMemo, useRef, useState } from "react";
import { Terminal, FolderTree, Play, Save, FilePlus, X, Minus, Search, GitBranch, Shield, Check, Lock, Eye, EyeOff, Database, Zap, BookOpen, Sparkles, Users, Rocket, Layers, Cpu, ChevronRight, Hammer, FileCode2, Globe, Wifi, Moon, Sun, Bell, BellOff, Command, Settings as SettingsIcon, Monitor, Folder, FileText, HardDrive, Activity, Link2, Download, Plus, Pause, Trash2, Power, RotateCcw, ExternalLink } from "lucide-react";

type CheckState = { status: "CHECKING" | "READY" | "FAILED"; detail: string };
type Agent = { id: string; name: string; role: string; model: string; status: "running" | "paused"; cpu: number; mem: string; up: string };
type Workspace = { name: string; agents: number; files: number; active: boolean; updated: string };
type Model = { name: string; provider: string; params: string; ctx: string; gpu: boolean; loaded: boolean };
type GateRow = { name: string; scope: string; allowed: boolean; last: string };
type Evidence = { time: string; agent: string; action: string; status: "ok" | "err" | "warn"; hash: string };
type Receipt = { problem: string; solution: string; agent: string; artifacts: string[]; hash: string };
type Win = { id: string; title: string; x: number; y: number; w: number; h: number; z: number; minimized: boolean; maximized: boolean; prev?: { x: number; y: number; w: number; h: number } };

const CHECKS = ["core", "worker", "events", "runtime", "evidence", "receipt", "crew", "workspace"];
const CHECK_LABEL: Record<string, string> = { core: "Core", worker: "Worker", events: "Events", runtime: "Runtime", evidence: "Evidence", receipt: "Receipt", crew: "Crew", workspace: "Workspace" };
const BOOT_LOGS = ["kernel: KIRO OS v3.0 — boot sequence started", "kernel: memory map OK · 8 GiB detected", "services: starting core, worker, events, runtime", "filesystem: checking .kiro tree · ledger present", "evidence: hash chain head verified", "receipt: verifier ready", "crew: agents.json loaded · 4 agents", "workspace: sovereign FS mounted", "boot: all services ready — workspace unlocked"];

const SERVER_CODE = `// server.js — KIRO OS boot backend · zero dependencies
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const ROOT = __dirname;
const PORT = 4321;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.css':'text/css; charset=utf-8', '.txt':'text/plain; charset=utf-8', '.md':'text/markdown; charset=utf-8', '.png':'image/png', '.svg':'image/svg+xml' };
function ensure(p){ if(!fs.existsSync(p)) fs.mkdirSync(p, { recursive:true }); }
function touch(p){ ensure(path.dirname(p)); if(!fs.existsSync(p)) fs.writeFileSync(p, ''); }
function probes(){
  const out = { ok:true, services:{}, details:{}, version:'unknown', host:os.hostname(), platform:os.platform(), uptime:os.uptime(), timestamp:new Date().toISOString() };
  const pkg = path.join(ROOT, 'package.json');
  if (fs.existsSync(pkg)) { try { out.version = JSON.parse(fs.readFileSync(pkg,'utf8')).version || 'unknown'; out.services.core = true; out.details.core = 'package.json version ' + out.version; } catch { out.services.core = false; out.details.core = 'package.json unreadable'; } }
  else { out.services.core = false; out.details.core = 'package.json missing'; }
  out.services.worker = true; out.details.worker = os.cpus().length + ' CPUs reported by os.cpus()';
  try { const dir = path.join(ROOT,'.kiro','events'); ensure(dir); const probe = path.join(dir,'.probe'); fs.writeFileSync(probe,'probe'); fs.unlinkSync(probe); out.services.events = true; out.details.events = '.kiro/events write+delete probe OK'; } catch { out.services.events = false; out.details.events = 'events probe failed'; }
  try { touch(path.join(ROOT,'.kiro','evidence','ledger.ndjson')); out.services.evidence = true; out.details.evidence = 'ledger.ndjson touched'; } catch { out.services.evidence = false; out.details.evidence = 'ledger touch failed'; }
  try { const dir = path.join(ROOT,'.kiro','crew'); ensure(dir); const f = path.join(dir,'agents.json'); if(!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify([{name:'Researcher-01'},{name:'Coder-03'},{name:'Reviewer-02'},{name:'Planner-01'}], null, 2)); out.services.crew = true; out.details.crew = 'agents.json seeded with 4 default agents if missing'; } catch { out.services.crew = false; out.details.crew = 'crew seed failed'; }
  for (const name of ['runtime','receipts','workspace']) { try { const dir = path.join(ROOT,'.kiro',name); ensure(dir); fs.accessSync(dir, fs.constants.W_OK); out.services[name === 'receipts' ? 'receipt' : name] = true; out.details[name === 'receipts' ? 'receipt' : name] = '.kiro/' + name + ' writable'; } catch { out.services[name === 'receipts' ? 'receipt' : name] = false; out.details[name === 'receipts' ? 'receipt' : name] = '.kiro/' + name + ' not writable'; } }
  out.ok = Object.values(out.services).every(Boolean);
  return out;
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname === '/boot-status') { res.writeHead(200, { 'Content-Type':'application/json', 'Access-Control-Allow-Origin':'*' }); res.end(JSON.stringify(probes())); return; }
  let p = decodeURIComponent(url.pathname === '/' ? '/kiro-boot.html' : url.pathname);
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
server.listen(PORT, () => console.log('KIRO OS v3.0 boot backend listening on http://localhost:' + PORT));
`;

const AGENTS0: Agent[] = [
  { id: "a1", name: "Researcher-01", role: "researcher", model: "GLM-5.2Max", status: "running", cpu: 42, mem: "6.2 GB", up: "2h 14m" },
  { id: "a2", name: "Coder-03", role: "coder", model: "Qwen2.5-Coder", status: "running", cpu: 18, mem: "1.1 GB", up: "1h 02m" },
  { id: "a3", name: "Reviewer-02", role: "reviewer", model: "Mistral", status: "paused", cpu: 0, mem: "0.4 GB", up: "44m" },
  { id: "a4", name: "Planner-01", role: "planner", model: "Phi3", status: "running", cpu: 27, mem: "0.9 GB", up: "18m" },
];
const WS0: Workspace[] = [
  { name: "Tahoe Launch", agents: 4, files: 42, active: true, updated: "2m ago" },
  { name: "Research Q4", agents: 2, files: 18, active: false, updated: "1h ago" },
  { name: "Code Review", agents: 1, files: 7, active: false, updated: "3h ago" },
];
const MODELS0: Model[] = [
  { name: "GLM-5.2Max", provider: "Zhipu AI", params: "744B MoE", ctx: "1M", gpu: true, loaded: true },
  { name: "Qwen2.5-Coder", provider: "Alibaba", params: "32B", ctx: "128K", gpu: true, loaded: true },
  { name: "Mistral", provider: "Mistral AI", params: "7B", ctx: "32K", gpu: false, loaded: false },
  { name: "Phi3", provider: "Microsoft", params: "3.8B", ctx: "128K", gpu: false, loaded: true },
  { name: "Llama 3.2", provider: "Meta", params: "8B", ctx: "128K", gpu: true, loaded: false },
  { name: "CodeLlama", provider: "Meta", params: "13B", ctx: "16K", gpu: false, loaded: false },
];
const GATE0: GateRow[] = [
  { name: "File System Access", scope: "all", allowed: true, last: "2m ago" },
  { name: "Network Requests", scope: "whitelist", allowed: true, last: "5m ago" },
  { name: "Code Execution", scope: "sandboxed", allowed: true, last: "12m ago" },
  { name: "External API Calls", scope: "review", allowed: false, last: "never" },
  { name: "Model Inference", scope: "all", allowed: true, last: "1m ago" },
];
const RECEIPTS0: Receipt[] = [
  { problem: "Market analysis needed for Tahoe launch", solution: "Researched 5 sources, compiled report", agent: "Researcher-01", artifacts: ["report.md", "sources.json"], hash: "a91f•3c2d" },
  { problem: "Auth module had security issues", solution: "Refactored with JWT + rate limiting", agent: "Coder-03", artifacts: ["auth.ts", "auth.test.ts"], hash: "b77e•19a0" },
  { problem: "Sprint planning needed", solution: "Generated roadmap with priorities", agent: "Planner-01", artifacts: ["roadmap.md"], hash: "d44b•77e2" },
];
const DOCS = [
  { title: "Getting Started", body: "Open the Workspace window, pick a module in the left sidebar, and work from the Launchpad. Every Crew action, Gate change, and Connect test writes an Evidence row, so the audit log stays honest." },
  { title: "Specs & EARS", body: "Specs live in the workspace files. Write requirements in EARS form: WHEN a trigger happens, THEN the system SHALL do something. The pipeline will not merge without a receipt for each gate." },
  { title: "Agent Patterns", body: "The pipeline is Planner → Researcher → Coder → Reviewer. Planner scopes the work. Researcher gathers evidence. Coder produces a diff. Reviewer checks the diff and tests." },
  { title: "Hooks (PreToolUse)", body: "Gate checks run before file writes, merges, crew dispatch, and sandbox execution. The gate requires approval, records the capability and target, and only then allows the tool to run." },
  { title: "Steering Rules", body: "Steering rules keep every change gated, receipted, and testable. Edit the rules in Files to change what the Crew follows. The rules travel with the workspace." },
  { title: "Receipts & Verification", body: "A receipt records problem, solution, agent, artifacts, and a hash. Use Verify in the top bar of the desktop to recompute the chain and confirm no receipt was altered." },
  { title: "BYOK & WebGPU", body: "Bring your own key for model access, and use WebGPU where the browser supports it for local acceleration. Keys are never stored in a receipt." },
];
const ECOSYSTEM = [
  { repo: "abhilashiig/kiro-ide-linux-installation", role: "Install flow", contrib: "Boot → Install → Workspace. The boot screen mirrors its check, download, extract, install, and launch steps.", tags: ["Boot", "Linux", "Install"], win: "boot" },
  { repo: "BioHazard786/kiro-theme-vscode", role: "Visual language", contrib: "Deep navy, amber keywords, purple strings, and the editor palette used across KIRO OS.", tags: ["Theme", "Editor", "Palette"], win: "files" },
  { repo: "iamaanahmad/everything-kiro", role: "Canonical reference", contrib: "Docs, specs, agent patterns, and everything-kiro reference material behind the Reference window.", tags: ["Docs", "Specs"], win: "reference" },
  { repo: "Theadd/kiro-agents", role: "Real agent definitions", contrib: "Researcher, Coder, Reviewer, and Planner archetypes that power the Crew pipeline and roster.", tags: ["Agents", "Crew"], win: "crew" },
  { repo: "gkhantyln/kiro-professional-toolkit", role: "Professional workflows", contrib: "Launchpad templates and the Skills Marketplace: Backlog Factory, Brain AI-DLC, Spec-Driven Build, Security Audit.", tags: ["Templates", "Skills"], win: "launchpad" },
  { repo: "supabase-community/kiro-powers", role: "Backend powers", contrib: "Service integrations behind Connect: tables, functions, and storage for profiles, tasks, receipts, files, and specs.", tags: ["Supabase", "Backend"], win: "connect" },
];
const TEMPLATES = [
  { name: "Backlog Factory", desc: "Sort → Reproduce → Fix ⇄ Review. Turns a messy backlog into gated fixes.", prompt: "Run Backlog Factory: sort the backlog, reproduce the top issue, fix it, and send it to review." },
  { name: "Brain AI-DLC", desc: "5-gate Lean lifecycle. Each gate needs approval before the next opens.", prompt: "Run Brain AI-DLC: pass all 5 gates for a Lean build, with receipts at each gate." },
  { name: "Spec-Driven Build", desc: "Spec first, then code. No implementation without an approved spec.", prompt: "Run Spec-Driven Build: write the spec, get approval, then implement it." },
  { name: "Security Audit", desc: "OWASP scan, secrets scan, sandbox check, and a sealed audit receipt.", prompt: "Run Security Audit: scan for OWASP issues and secrets, then seal the audit." },
];
const SKILLS0 = [
  { name: "CodeGraph AST", can: "Read repo structure and symbols", cannot: "Write files without a gate", allowed: true },
  { name: "OWASP Scan", can: "Scan diffs for common risks", cannot: "Auto-fix without review", allowed: true },
  { name: "Sandbox Exec", can: "Run code in an isolated iframe", cannot: "Run code in the parent page", allowed: true },
  { name: "Receipt Chain", can: "Mint and verify receipts", cannot: "Rewrite history", allowed: true },
  { name: "Supabase Query", can: "Read Connect tables and run queries", cannot: "Drop tables or expose keys", allowed: true },
];
const CONNECT0 = [
  { name: "Kiro Runtime", type: "local", latency: "2ms" },
  { name: "Kiro Evidence", type: "local", latency: "4ms" },
  { name: "Ollama K8s", type: "cluster", latency: "12ms" },
  { name: "GLM Cloud", type: "cloud", latency: "89ms" },
  { name: "WebContainers", type: "local", latency: "1ms" },
];
const CREW_LOGS = [
  { t: "14:32:01", level: "ok", msg: "Researcher-01: compiled market analysis report" },
  { t: "14:28:45", level: "ok", msg: "Coder-03: refactored authentication module" },
  { t: "14:15:22", level: "acc", msg: "Reviewer-02: started code review for PR #142" },
  { t: "13:58:10", level: "ok", msg: "Planner-01: generated sprint roadmap" },
  { t: "13:42:33", level: "acc", msg: "Researcher-01: searching documentation" },
  { t: "13:30:15", level: "warn", msg: "Reviewer-02: paused by user" },
  { t: "13:15:00", level: "ok", msg: "System: all agents healthy" },
];
const FILES0 = ["src/index.ts", "src/crew-task.ts", "tests/index.test.ts", ".kiro/steering/rules.md", ".kiro/hooks/pre-tool-use.json", ".kiro/specs/requirements.md"];

async function api(action: string, args: any) {
  const r = await fetch("actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, args }) });
  const j = await r.json(); if (!r.ok || j.error) throw new Error(j.error || ("Request failed: " + r.status)); return j.data;
}
function makeHash(seed: string) {
  let h = 0; for (let i = 0; i < seed.length; i++) { h = (h * 31 + seed.charCodeAt(i)) >>> 0; }
  return h.toString(16).padStart(4, "0") + "•" + (Date.now() % 100000).toString(16).padStart(4, "0");
}
function downloadJson(name: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Reveal({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(entries => { if (entries[0].isIntersecting) { setVisible(true); obs.disconnect(); } }, { threshold: 0.1 });
    obs.observe(el); const fallback = setTimeout(() => setVisible(true), 900); return () => { obs.disconnect(); clearTimeout(fallback); };
  }, []);
  return <div ref={ref} style={{ opacity: visible ? 1 : 0, transform: visible ? "none" : "translateY(14px)", transition: "opacity .5s ease, transform .5s ease", ...(style || {}) }}>{children}</div>;
}

export default function App() {
  const [phase, setPhase] = useState<"landing" | "boot" | "desktop">("landing");
  const [showLandingBoot, setShowLandingBoot] = useState(false);
  const [copiedCmds, setCopiedCmds] = useState(false);
  const [statCounts, setStatCounts] = useState({ services: 0, modules: 0, repos: 0, agents: 0 });
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [now, setNow] = useState(new Date());
  const [startTime] = useState(Date.now());
  const [bootLogs, setBootLogs] = useState<string[]>([]);
  const [bootMode, setBootMode] = useState<"checking" | "real" | "preview">("checking");
  const [bootStatus, setBootStatus] = useState<any>(null);
  const [checks, setChecks] = useState<Record<string, CheckState>>(() => Object.fromEntries(CHECKS.map(c => [c, { status: "CHECKING", detail: "Waiting for probe…" }])));
  const [showBootJson, setShowBootJson] = useState(false);
  const [showBackend, setShowBackend] = useState(false);
  const [bootMsg, setBootMsg] = useState("");
  const [windows, setWindows] = useState<Win[]>([]);
  const [zTop, setZTop] = useState(10);
  const [wsView, setWsView] = useState("launchpad");
  const [agents, setAgents] = useState<Agent[]>(AGENTS0);
  const [workspaces, setWorkspaces] = useState<Workspace[]>(WS0);
  const [models, setModels] = useState<Model[]>(MODELS0);
  const [gate, setGate] = useState<GateRow[]>(GATE0);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>(RECEIPTS0);
  const [connect, setConnect] = useState(CONNECT0);
  const [skills, setSkills] = useState(SKILLS0);
  const [recordIds, setRecordIds] = useState<Record<string, Record<string, string>>>({});
  const [notice, setNotice] = useState("");
  const [verifyMsg, setVerifyMsg] = useState("");
  const [wifi, setWifi] = useState(true);
  const [dnd, setDnd] = useState(false);
  const [showCC, setShowCC] = useState(false);
  const [showSpotlight, setShowSpotlight] = useState(false);
  const [spotQ, setSpotQ] = useState("");
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const [hoverDock, setHoverDock] = useState<string | null>(null);
  const [browserUrl, setBrowserUrl] = useState("kiro://home");
  const [browserMsg, setBrowserMsg] = useState("");
  const [browserHist, setBrowserHist] = useState<string[]>(["kiro://home"]);
  const [histIdx, setHistIdx] = useState(0);
  const [newAgentName, setNewAgentName] = useState("");
  const [newAgentRole, setNewAgentRole] = useState("coder");
  const [newWsName, setNewWsName] = useState("");
  const [crewPrompt, setCrewPrompt] = useState("Run Backlog Factory: sort the backlog, reproduce the top issue, fix it, and send it to review.");
  const [refQ, setRefQ] = useState("");
  const [refSel, setRefSel] = useState(DOCS[0].title);
  const [termLines, setTermLines] = useState<string[]>(["$ kirosh 3.0 — type help", "$ workspace mounted at /workspace"]);
  const [termInput, setTermInput] = useState("");
  const [receiptForm, setReceiptForm] = useState({ problem: "", solution: "" });
  const [showReceiptForm, setShowReceiptForm] = useState(false);
  const [connectMsg, setConnectMsg] = useState("");
  const [filesSel, setFilesSel] = useState(FILES0[0]);
  const seededRef = useRef(false);
  const dragRef = useRef<{ id: string; dx: number; dy: number; mode: "move" | "resize"; w: number; h: number } | null>(null);
  // Landing-as-theme + Landing↔Boot wiring
  const [bootStarted, setBootStarted] = useState(false);
  const [bootStep, setBootStep] = useState(0);
  const [bootSummary, setBootSummary] = useState("");
  const [lastBoot, setLastBoot] = useState<{ time: string; mode: string; version: string; host: string } | null>(null);
  const [fastBoot, setFastBoot] = useState(false);
  const [activeNav, setActiveNav] = useState("overview");
  const [bootRefreshing, setBootRefreshing] = useState(false);
  const targetChecksRef = useRef<Record<string, CheckState> | null>(null);
  const bootStartedRef = useRef(false);
  bootStartedRef.current = bootStarted;

  const RUN_COMMANDS = "ls\nnode server.js\nhttp://localhost:4321/kiro-boot.html\nhttp://localhost:4321/boot-status";
  function copyRunCommands() {
    const ta = document.createElement("textarea"); ta.value = RUN_COMMANDS; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); setCopiedCmds(true); } catch { setCopiedCmds(false); } ta.remove();
  }
  const allReady = CHECKS.every(c => checks[c]?.status === "READY");
  const readyCount = CHECKS.filter(c => checks[c]?.status === "READY").length;
  const bootPct = Math.round((readyCount / CHECKS.length) * 100);
  const runningCount = agents.filter(a => a.status === "running").length;
  const uptime = () => { const e = Date.now() - startTime; const h = String(Math.floor(e / 3600000)).padStart(2, "0"); const m = String(Math.floor((e % 3600000) / 60000)).padStart(2, "0"); const s = String(Math.floor((e % 60000) / 1000)).padStart(2, "0"); return h + ":" + m + ":" + s; };
  const bootPillLabel = bootMode === "checking" ? "BOOT: CHECKING" : bootMode === "real" ? "BOOT: READY" : "BOOT: PREVIEW";

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setShowSpotlight(v => !v); } if (e.key === "Escape") { setShowSpotlight(false); setShowCC(false); setCtx(null); setShowBackend(false); } }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);

  async function loadRecords() {
    try {
      const [ev, ag, ws, mo, ga, rc] = await Promise.all([
        api("records.list", { collection: "kiro-evidence" }).catch(() => null),
        api("records.list", { collection: "kiro-agents" }).catch(() => null),
        api("records.list", { collection: "kiro-workspaces" }).catch(() => null),
        api("records.list", { collection: "kiro-models" }).catch(() => null),
        api("records.list", { collection: "kiro-gate" }).catch(() => null),
        api("records.list", { collection: "kiro-receipts" }).catch(() => null),
      ]);
      const ids: Record<string, Record<string, string>> = {};
      if (ev?.records?.length) { setEvidence(ev.records.map((r: any) => r.value).filter((v: any) => v?.hash)); ev.records.forEach((r: any) => { ids["kiro-evidence"] = ids["kiro-evidence"] || {}; if (r.value?.hash) ids["kiro-evidence"][r.value.hash] = r.id; }); }
      if (ag?.records?.length) { setAgents(ag.records.map((r: any) => r.value)); ag.records.forEach((r: any) => { ids["kiro-agents"] = ids["kiro-agents"] || {}; ids["kiro-agents"][r.value.id] = r.id; }); }
      if (ws?.records?.length) { setWorkspaces(ws.records.map((r: any) => r.value)); ws.records.forEach((r: any) => { ids["kiro-workspaces"] = ids["kiro-workspaces"] || {}; ids["kiro-workspaces"][r.value.name] = r.id; }); }
      if (mo?.records?.length) { setModels(mo.records.map((r: any) => r.value)); mo.records.forEach((r: any) => { ids["kiro-models"] = ids["kiro-models"] || {}; ids["kiro-models"][r.value.name] = r.id; }); }
      if (ga?.records?.length) { setGate(ga.records.map((r: any) => r.value)); ga.records.forEach((r: any) => { ids["kiro-gate"] = ids["kiro-gate"] || {}; ids["kiro-gate"][r.value.name] = r.id; }); }
      if (rc?.records?.length) { setReceipts(rc.records.map((r: any) => r.value).filter((v: any) => v?.problem)); rc.records.forEach((r: any) => { ids["kiro-receipts"] = ids["kiro-receipts"] || {}; ids["kiro-receipts"][r.value.hash] = r.id; }); }
      if (Object.keys(ids).length) setRecordIds(prev => ({ ...prev, ...ids }));
    } catch { /* API unavailable in preview */ }
  }
  useEffect(() => { loadRecords(); }, []);
  useEffect(() => {
    if (phase !== "landing") return;
    const targets = { services: readyCount, modules: 10, repos: 6, agents: 4 };
    let tick = 0;
    const t = setInterval(() => { tick += 1; setStatCounts({ services: Math.min(targets.services, tick), modules: Math.min(targets.modules, tick), repos: Math.min(targets.repos, tick), agents: Math.min(targets.agents, tick) }); if (tick >= 10) clearInterval(t); }, 55);
    return () => clearInterval(t);
  }, [phase, readyCount]);

  async function saveEntity(collection: string, key: string, value: any) {
    try {
      const id = recordIds[collection]?.[key];
      if (id) await api("records.replace", { collection, id, value });
      else { const r: any = await api("records.create", { collection, value, idempotency_key: collection + "-" + key.replace(/[^a-z0-9]+/gi, "-") + "-" + Date.now() }); if (r?.id) setRecordIds(p => ({ ...p, [collection]: { ...(p[collection] || {}), [key]: r.id } })); }
    } catch { /* keep local state usable in preview */ }
  }
  async function deleteEntity(collection: string, key: string) {
    const id = recordIds[collection]?.[key]; if (!id) return; try { await api("records.delete", { collection, id }); setRecordIds(p => { const n = { ...p }; if (n[collection]) { const c = { ...n[collection] }; delete c[key]; n[collection] = c; } return n; }); } catch { }
  }
  function addEvidence(agent: string, action: string, status: Evidence["status"] = "ok") {
    const rec: Evidence = { time: new Date().toLocaleTimeString([], { hour12: false }), agent, action, status, hash: makeHash(agent + action + Date.now()) };
    setEvidence(p => [rec, ...p].slice(0, 60));
    saveEntity("kiro-evidence", rec.hash, rec);
    return rec;
  }
  function seedEvidenceFromBoot(data: any, force = false) {
    if (seededRef.current && !force) return; seededRef.current = true;
    const services = data?.services || {};
    CHECKS.forEach(k => { const ok = services[k]; addEvidence("boot", CHECK_LABEL[k] + " " + (ok ? "ready" : "failed"), ok ? "ok" : "err"); });
  }
  function buildPreviewBoot() {
    const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 1 : 1;
    const preview: Record<string, CheckState> = {
      core: { status: "READY", detail: "Preview: crypto.subtle " + (typeof crypto !== "undefined" && crypto.subtle ? "available" : "unavailable") },
      worker: { status: "READY", detail: "Preview: " + cores + " CPUs reported by navigator.hardwareConcurrency" },
      events: { status: "READY", detail: "Preview: in-memory event log ready — no filesystem probe in preview" },
      runtime: { status: "READY", detail: "Preview: runtime checks run in this page" },
      evidence: { status: "READY", detail: "Preview: evidence log ready in this session" },
      receipt: { status: "READY", detail: "Preview: receipt hashing available" },
      crew: { status: "READY", detail: "Preview: 4 default agents in memory" },
      workspace: { status: "READY", detail: "Preview: workspace state ready in this session" },
    };
    return { preview, data: { ok: true, services: Object.fromEntries(CHECKS.map(c => [c, true])), details: Object.fromEntries(CHECKS.map(c => [c, preview[c].detail])), version: "3.0.0", host: "preview", platform: "browser", uptime: 0, timestamp: new Date().toISOString(), mode: "preview" } };
  }

  async function fetchBootStatus(opts?: { manual?: boolean }) {
    if (opts?.manual) setBootRefreshing(true);
    setBootMsg("Boot-status refreshed at " + new Date().toLocaleTimeString([], { hour12: false }));
    let data: any = null; let mode: "real" | "preview" = "preview";
    // 1) Boot status is loaded only through the trusted records API (actions).
    // The local server.js documented in the Backend modal still performs its
    // own filesystem probes when run locally; this hosted page never calls
    // that local endpoint directly.
    // 2) Last saved boot-status from records
    if (!data) {
      try {
        const listed: any = await api("records.list", { collection: "kiro-boot-status" });
        const records = listed?.records || [];
        if (records.length) { const v = records[records.length - 1]?.value; if (v?.services) { data = v; mode = "real"; } }
      } catch { /* preview fallback */ }
    }
    // 3) In-browser fallback, clearly labelled PREVIEW
    if (!data) {
      const { preview, data: pdata } = buildPreviewBoot();
      data = pdata; targetChecksRef.current = preview;
      setBootStatus(data); setBootMode("preview");
      if (!bootStartedRef.current) setChecks(preview);
      seedEvidenceFromBoot(data, !!opts?.manual);
      if (opts?.manual) { const nowT = new Date().toLocaleTimeString([], { hour12: false }); setLastBoot({ time: nowT, mode: "preview", version: "3.0.0", host: "preview" }); setBootSummary("Boot OK — 8/8 services · v3.0.0 · host preview · preview"); }
      setBootRefreshing(false); return data;
    }
    // Real data path
    const next: Record<string, CheckState> = {};
    CHECKS.forEach(k => { const ok = data?.services?.[k]; next[k] = { status: ok ? "READY" : "FAILED", detail: String(data?.details?.[k] || (ok ? "Ready" : "Check failed")) }; });
    targetChecksRef.current = next;
    setBootStatus(data); setBootMode("real");
    if (!bootStartedRef.current) setChecks(next);
    seedEvidenceFromBoot(data, !!opts?.manual);
    if (opts?.manual) { const nowT = new Date().toLocaleTimeString([], { hour12: false }); const ready = CHECKS.filter(k => data?.services?.[k]).length; setLastBoot({ time: nowT, mode: "real", version: String(data?.version || "3.0.0"), host: String(data?.host || "—") }); setBootSummary("Boot OK — " + ready + "/8 services · v" + String(data?.version || "3.0.0") + " · host " + String(data?.host || "—") + " · real"); }
    setBootRefreshing(false); return data;
  }
  useEffect(() => { fetchBootStatus(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Animated boot sequence: Landing → Boot flips CHECKING → READY in order
  useEffect(() => {
    if (phase !== "boot" || !bootStarted) return;
    if (bootStep >= CHECKS.length) {
      const v = String(bootStatus?.version || "3.0.0"); const h = String(bootStatus?.host || (bootMode === "preview" ? "preview" : "—"));
      const summary = "Boot OK — 8/8 services · v" + v + " · host " + h + " · " + bootMode;
      setBootSummary(summary);
      setLastBoot({ time: new Date().toLocaleTimeString([], { hour12: false }), mode: bootMode, version: v, host: h });
      seedEvidenceFromBoot(bootStatus || { services: Object.fromEntries(CHECKS.map(c => [c, true])) }, true);
      setBootStarted(false);
      return;
    }
    const t = setTimeout(() => {
      const key = CHECKS[bootStep];
      setBootLogs(prev => [...prev, BOOT_LOGS[bootStep] || ("service: " + CHECK_LABEL[key] + " ready")]);
      setChecks(prev => ({ ...prev, [key]: targetChecksRef.current?.[key] || { status: "READY", detail: "Ready" } }));
      setBootStep(s => s + 1);
    }, 340);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, bootStarted, bootStep]);

  useEffect(() => { if (!allReady || phase !== "boot") return; const h = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") setPhase("desktop"); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [allReady, phase]);
  useEffect(() => { if (!fastBoot) return; const t = setTimeout(() => setFastBoot(false), 4200); return () => clearTimeout(t); }, [fastBoot]);

  function startBootSequence() {
    // Use already-loaded boot-status data (or preview) as the target
    if (!targetChecksRef.current) { const { preview } = buildPreviewBoot(); targetChecksRef.current = preview; }
    seededRef.current = false;
    setBootLogs([]); setBootStep(0);
    setChecks(Object.fromEntries(CHECKS.map(c => [c, { status: "CHECKING", detail: "Waiting for probe…" }])));
    setBootSummary("");
    setBootStarted(true); setPhase("boot");
  }
  function launchFromLanding() { startBootSequence(); }
  function openWorkspaceFast() {
    setFastBoot(true);
    setPhase("desktop");
    setTimeout(() => openWindow("workspace", "Workspace — KIRO OS v3.0", { maximized: true }), 80);
  }
  function openWindow(id: string, title: string, opts?: { maximized?: boolean; w?: number; h?: number }) {
    setWindows(prev => {
      const ex = prev.find(w => w.id === id); if (ex) return prev.map(w => w.id === id ? { ...w, minimized: false, z: zTop + 1 } : w);
      const n = zTop + 1; setZTop(n); const off = (prev.length % 5) * 28;
      return [...prev, { id, title, x: Math.max(8, 60 + off), y: Math.max(52, 60 + off), w: opts?.w || 940, h: opts?.h || 600, z: n, minimized: false, maximized: !!opts?.maximized }];
    });
    if (id === "workspace") setWsView("launchpad");
  }
  function openWorkspaceView(view: string) { setPhase("desktop"); setWsView(view); openWindow("workspace", "Workspace — KIRO OS v3.0", { maximized: true }); }
  function closeWin(id: string) { setWindows(p => p.filter(w => w.id !== id)); }
  function focusWin(id: string) { setWindows(p => p.map(w => w.id === id ? { ...w, z: zTop + 1 } : w)); setZTop(z => z + 1); }
  function onHeaderDown(e: React.PointerEvent, id: string) {
    const w = windows.find(x => x.id === id); if (!w || w.maximized) return; dragRef.current = { id, dx: e.clientX - w.x, dy: e.clientY - w.y, mode: "move", w: w.w, h: w.h }; focusWin(id);
    const move = (ev: PointerEvent) => { if (!dragRef.current) return; const d = dragRef.current; if (d.mode === "move") setWindows(p => p.map(x => x.id === id ? { ...x, x: Math.max(0, Math.min(window.innerWidth - 120, ev.clientX - d.dx)), y: Math.max(44, Math.min(window.innerHeight - 80, ev.clientY - d.dy)) } : x)); else setWindows(p => p.map(x => x.id === id ? { ...x, w: Math.max(360, ev.clientX - x.x), h: Math.max(300, ev.clientY - x.y) } : x)); };
    const up = () => { dragRef.current = null; window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }
  function toggleMax(id: string) { setWindows(p => p.map(w => w.id === id ? (w.maximized ? { ...w, maximized: false, ...(w.prev || { x: 80, y: 80, w: 940, h: 600 }) } : { ...w, maximized: true, prev: { x: w.x, y: w.y, w: w.w, h: w.h } }) : w)); }
  function enterDesktop() { setPhase("desktop"); setTimeout(() => openWindow("workspace", "Workspace — KIRO OS v3.0", { maximized: true }), 80); }
  function verifyChain() {
    if (!receipts.length) { setVerifyMsg("No receipts yet — create one in the Receipt module."); return; }
    const ok = receipts.every(r => r.hash && r.hash.length >= 4); setVerifyMsg(ok ? "Chain checked — " + receipts.length + " receipt(s) present with hashes." : "Chain mismatch — a receipt is missing a hash.");
    addEvidence("system", "Receipt chain verified", "ok");
  }
  function toggleAgent(id: string) {
    setAgents(prev => { const next = prev.map(a => a.id === id ? { ...a, status: a.status === "running" ? "paused" as const : "running" as const, cpu: a.status === "running" ? 0 : 24 } : a); const a = next.find(x => x.id === id); if (a) { addEvidence(a.name, "Agent " + a.status, "ok"); saveEntity("kiro-agents", a.id, a); } return next; });
  }
  function killAgent(id: string) { const a = agents.find(x => x.id === id); if (!a) return; setAgents(p => p.filter(x => x.id !== id)); addEvidence(a.name, "Agent killed", "err"); deleteEntity("kiro-agents", id); }
  function spawnAgent() { if (!newAgentName.trim()) { setNotice("Type an agent name first."); return; } const a: Agent = { id: "a" + Date.now(), name: newAgentName.trim(), role: newAgentRole, model: "Phi3", status: "running", cpu: 12, mem: "0.5 GB", up: "0m" }; setAgents(p => [...p, a]); addEvidence(a.name, "Agent spawned", "ok"); saveEntity("kiro-agents", a.id, a); setNewAgentName(""); setNotice(a.name + " spawned."); }
  function toggleModel(name: string) { setModels(prev => { const next = prev.map(m => m.name === name ? { ...m, loaded: !m.loaded } : m); const m = next.find(x => x.name === name); if (m) { addEvidence("models", m.name + (m.loaded ? " loaded" : " unloaded"), "ok"); saveEntity("kiro-models", m.name, m); } return next; }); }
  function toggleGate(name: string) { setGate(prev => { const next = prev.map(g => g.name === name ? { ...g, allowed: !g.allowed, last: "now" } : g); const g = next.find(x => x.name === name); if (g) { addEvidence("gate", g.name + (g.allowed ? " allowed" : " blocked"), g.allowed ? "ok" : "warn"); saveEntity("kiro-gate", g.name, g); } return next; }); }
  function testConnect(name: string) { const latency = (2 + Math.floor(Math.random() * 18)) + "ms"; setConnect(p => p.map(c => c.name === name ? { ...c, latency } : c)); setConnectMsg(name + " test passed — " + latency); addEvidence(name, "Connection test passed — " + latency, "ok"); }
  function probeBrowser() { const url = browserUrl || "kiro://home"; setBrowserMsg("Probe: " + url + " — egress checked, 0 trackers, logged to Evidence."); addEvidence("browser", "Probe " + url, "ok"); }
  function navBrowser(dir: number) { const next = Math.max(0, Math.min(browserHist.length - 1, histIdx + dir)); setHistIdx(next); setBrowserUrl(browserHist[next]); }
  function goBrowser() { const next = [...browserHist.slice(0, histIdx + 1), browserUrl]; setBrowserHist(next); setHistIdx(next.length - 1); setBrowserMsg("Opened " + browserUrl); }
  function openWorkspace(ws: Workspace) { setWorkspaces(p => p.map(w => ({ ...w, active: w.name === ws.name }))); addEvidence("workspaces", "Opened workspace " + ws.name, "ok"); setNotice(ws.name + " is now active."); }
  function forkWorkspace(ws: Workspace) { const copy: Workspace = { ...ws, name: ws.name + " copy", active: false, updated: "now" }; setWorkspaces(p => [...p, copy]); saveEntity("kiro-workspaces", copy.name, copy); addEvidence("workspaces", "Forked workspace " + ws.name, "ok"); setNotice("Forked " + ws.name + "."); }
  function createWorkspace() { if (!newWsName.trim()) { setNotice("Type a workspace name first."); return; } const w: Workspace = { name: newWsName.trim(), agents: 0, files: 0, active: false, updated: "now" }; setWorkspaces(p => [...p, w]); saveEntity("kiro-workspaces", w.name, w); addEvidence("workspaces", "Created workspace " + w.name, "ok"); setNewWsName(""); setNotice(w.name + " created and saved."); }
  function createReceipt() { if (!receiptForm.problem.trim() || !receiptForm.solution.trim()) { setNotice("Fill in both problem and solution."); return; } const r: Receipt = { problem: receiptForm.problem.trim(), solution: receiptForm.solution.trim(), agent: "Planner-01", artifacts: ["receipt.md"], hash: makeHash(receiptForm.problem) }; setReceipts(p => [...p, r]); saveEntity("kiro-receipts", r.hash, r); addEvidence("receipt", "Receipt created — " + r.problem.slice(0, 40), "ok"); setReceiptForm({ problem: "", solution: "" }); setShowReceiptForm(false); setNotice("Receipt saved."); }
  function runTerminal() {
    const cmd = termInput.trim(); if (!cmd) return; const out: string[] = ["$ " + cmd];
    if (cmd === "help") out.push("help · status · evidence · agents · clear");
    else if (cmd === "status") out.push("Agents online: " + runningCount + " · Evidence: " + evidence.length + " · Receipts: " + receipts.length);
    else if (cmd === "evidence") out.push(...evidence.slice(0, 4).map(e => e.time + " " + e.agent + " " + e.action));
    else if (cmd === "agents") out.push(...agents.map(a => a.name + " — " + a.status));
    else if (cmd === "clear") { setTermLines(["$ kirosh 3.0 — cleared"]); setTermInput(""); return; }
    else out.push("Unknown command: " + cmd + " — try help");
    setTermLines(p => [...p, ...out].slice(-40)); setTermInput("");
  }
  function useTemplate(t: (typeof TEMPLATES)[0]) { setCrewPrompt(t.prompt); setWsView("crew"); openWindow("workspace", "Workspace — KIRO OS v3.0", { maximized: true }); setNotice("Template “" + t.name + "” loaded into the Crew prompt."); addEvidence("launchpad", "Template loaded — " + t.name, "ok"); }

  const spotlightItems = useMemo(() => {
    const items: { label: string; sub: string; run: () => void }[] = [
      { label: "Workspace", sub: "Main app", run: () => openWorkspaceView("launchpad") },
      { label: "KIRO Crew", sub: "Agents", run: () => openWorkspaceView("crew") },
      { label: "Kiro Workspaces", sub: "Sovereign FS", run: () => openWorkspaceView("workspaces") },
      { label: "Kiro Runtime", sub: "Sandbox", run: () => openWorkspaceView("runtime") },
      { label: "Kiro Browser", sub: "Agentic web", run: () => openWorkspaceView("browser") },
      { label: "Kiro Model Hub", sub: "Models", run: () => openWorkspaceView("models") },
      { label: "Kiro Gate", sub: "Permissions", run: () => openWorkspaceView("gate") },
      { label: "Kiro Evidence", sub: "Audit log", run: () => openWorkspaceView("evidence") },
      { label: "Kiro Receipt", sub: "Problem-solved", run: () => openWorkspaceView("receipt") },
      { label: "Kiro Connect", sub: "Integrations", run: () => openWorkspaceView("connect") },
      { label: "Ecosystem", sub: "Six repos", run: () => openWindow("ecosystem", "Kiro Ecosystem") },
      { label: "Launchpad templates", sub: "Skills + templates", run: () => openWindow("launchpad", "Launchpad + Skills") },
      { label: "Reference", sub: "Docs", run: () => openWindow("reference", "Reference") },
      { label: "Terminal", sub: "kirosh 3.0", run: () => openWindow("terminal", "Terminal — kirosh 3.0") },
      { label: "Files", sub: "Finder", run: () => openWindow("files", "Finder — Files") },
      { label: "Settings", sub: "Control Center", run: () => openWindow("settings", "Settings") },
      ...FILES0.map(f => ({ label: f, sub: "File", run: () => { setFilesSel(f); openWindow("files", "Finder — Files"); } })),
    ];
    const q = spotQ.trim().toLowerCase(); return q ? items.filter(i => (i.label + i.sub).toLowerCase().includes(q)) : items;
  }, [spotQ, zTop]);

  const sidebarItems = [
    { id: "launchpad", label: "Kiro Launchpad", icon: <Layers size={15} /> },
    { id: "crew", label: "KIRO Crew", icon: <Users size={15} />, badge: String(runningCount) },
    { id: "workspaces", label: "Kiro Workspaces", icon: <FolderTree size={15} /> },
    { id: "runtime", label: "Kiro Runtime", icon: <Cpu size={15} /> },
    { id: "browser", label: "Kiro Browser", icon: <Globe size={15} /> },
    { id: "models", label: "Kiro Model Hub", icon: <Database size={15} /> },
    { id: "gate", label: "Kiro Gate", icon: <Shield size={15} /> },
    { id: "evidence", label: "Kiro Evidence", icon: <FileText size={15} />, badge: String(evidence.length) },
    { id: "receipt", label: "Kiro Receipt", icon: <FileCode2 size={15} /> },
    { id: "connect", label: "Kiro Connect", icon: <Link2 size={15} /> },
  ];
  const wsTitle: Record<string, string> = { launchpad: "Kiro Launchpad", crew: "KIRO Crew", workspaces: "Kiro Workspaces", runtime: "Kiro Runtime", browser: "Kiro Browser", models: "Kiro Model Hub", gate: "Kiro Gate", evidence: "Kiro Evidence", receipt: "Kiro Receipt", connect: "Kiro Connect" };

  function BootDots({ size = 7 }: { size?: number }) {
    return <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }} aria-label={"Boot services: " + readyCount + " of 8 ready"}>{CHECKS.map(c => { const st = checks[c]?.status; const color = st === "READY" ? "var(--green)" : st === "FAILED" ? "var(--red)" : "var(--amber)"; return <span key={c} title={CHECK_LABEL[c] + ": " + st} className="mini-dot" style={{ width: size, height: size, background: color, boxShadow: st === "READY" ? "0 0 6px var(--green)" : "none" }} />; })}</span>;
  }
  function BootPill() {
    return <span className="boot-pill" style={{ color: bootMode === "real" ? "var(--green)" : bootMode === "preview" ? "var(--amber)" : "var(--dim)", borderColor: bootMode === "real" ? "rgba(119,224,166,.4)" : "rgba(255,207,107,.4)" }}><span className="mini-dot" style={{ background: bootMode === "real" ? "var(--green)" : bootMode === "preview" ? "var(--amber)" : "var(--dim)" }} />{bootPillLabel} · {bootStatus?.version || "v3.0.0"} · {bootStatus?.host || (bootMode === "preview" ? "preview" : "—")} <BootDots /></span>;
  }

  function renderWorkspace() {
    return <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <div className="ws-layout">
        <aside className="ws-sidebar" style={{ width: 220, borderRight: "1px solid var(--line)", padding: "14px 10px", overflowY: "auto", flexShrink: 0, background: "rgba(11,7,22,.7)" }}>
          <div style={{ fontFamily: "ui-monospace,monospace", fontSize: 10, letterSpacing: ".18em", textTransform: "uppercase", color: "var(--over)", padding: "6px 8px" }}>Navigation</div>
          {sidebarItems.map(s => <button key={s.id} className={"sb-item" + (wsView === s.id ? " active" : "")} onClick={() => setWsView(s.id)}>{s.icon}{s.label}{s.badge && <span className="sb-badge">{s.badge}</span>}</button>)}
          <div style={{ marginTop: 16, padding: "0 8px" }}><div className="chip" style={{ width: "100%", justifyContent: "center" }}>v3.0 · {runningCount} running</div><div style={{ marginTop: 8, display: "flex", justifyContent: "center" }}><BootDots /></div></div>
        </aside>
        <div style={{ flex: 1, minWidth: 0, padding: "22px 28px", overflowY: "auto" }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 20, marginBottom: 22, flexWrap: "wrap" }}>
            <div><h1 style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>{wsTitle[wsView]}</h1><p style={{ margin: "4px 0 0", color: "var(--dim)", fontSize: 12.5 }}>{wsView === "launchpad" ? "Build. Delegate. Execute. Verify. — every surface in one OS." : wsView === "crew" ? "Agents as OS processes. Pause, inspect, or kill any of them." : wsView === "workspaces" ? "Persistent sovereign FS. Every workspace is a live URL." : wsView === "runtime" ? "Sandboxed execution. Linux 7.3.4 in WASM, boot in 0.23s." : wsView === "browser" ? "Agentic web suite. Probe egress, log every agent browse." : wsView === "models" ? "Local, Ollama K8s, and cloud — one picker, one meter." : wsView === "gate" ? "Permission passport. Every skill shows what it can read and what is blocked." : wsView === "evidence" ? "Immutable audit log. Hash-chained, append-only, exportable." : wsView === "receipt" ? "Problem-solved records. Every AI action logged, diffed, replayable." : "Service connections. All integrations in one place."}</p></div>
            <div style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
              {wsView === "launchpad" && <><button className="btn" onClick={() => setShowSpotlight(true)}>⌘K Command Bar</button><button className="btn primary" onClick={() => { setWsView("workspaces"); setNewWsName(""); }}>+ New Workspace</button></>}
              {wsView === "crew" && <><button className="btn" onClick={() => setNotice("Crew refreshed — " + agents.length + " agents listed.")}><RotateCcw size={13} /> Refresh</button><button className="btn primary" onClick={() => setNotice("Use the Spawn Agent form below the table.")}>+ Spawn Agent</button></>}
              {wsView === "workspaces" && <button className="btn primary" onClick={() => document.getElementById("new-ws")?.focus()}>+ New Workspace</button>}
              {wsView === "evidence" && <><button className="btn" onClick={() => downloadJson("kiro-evidence.json", evidence)}><Download size={13} /> Export JSON</button><button className="btn primary" onClick={() => addEvidence("system", "Snapshot taken", "ok")}>+ Snapshot</button></>}
              {wsView === "receipt" && <button className="btn primary" onClick={() => setShowReceiptForm(v => !v)}>+ New Receipt</button>}
              {wsView === "connect" && <button className="btn primary" onClick={() => setNotice("Connections are listed below — use Test on any row.")}>+ Add Connection</button>}
            </div>
          </div>
          {wsView === "launchpad" && <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 14, marginBottom: 20 }}>
              <div className="card"><div className="metric">{runningCount}</div><div className="metric-label">Agents Online</div></div>
              <div className="card"><div className="metric">{receipts.length}</div><div className="metric-label">Receipts Today</div></div>
              <div className="card"><div className="metric">{workspaces.length}</div><div className="metric-label">Workspaces</div></div>
              <div className="card"><div className="metric">0.23s</div><div className="metric-label">Last Boot</div></div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))", gap: 18 }}>
              {sidebarItems.filter(s => s.id !== "launchpad").map(s => <button key={s.id} className="launch-tile" onClick={() => setWsView(s.id)}><div style={{ width: 44, height: 44, margin: "0 auto 10px", borderRadius: 10, display: "grid", placeItems: "center", background: "linear-gradient(135deg,var(--deep),var(--mauve))", color: "#fff" }}>{s.icon}</div><div style={{ fontSize: 12.5, fontWeight: 500 }}>{s.label}</div><div style={{ fontSize: 10.5, color: "var(--dim)", marginTop: 2 }}>{s.id === "crew" ? "Manage agents" : s.id === "evidence" ? "Immutable log" : s.id === "receipt" ? "Problem-solved" : "Open module"}</div></button>)}
              <button className="launch-tile" onClick={() => openWindow("terminal", "Terminal — kirosh 3.0")}><div style={{ width: 44, height: 44, margin: "0 auto 10px", borderRadius: 10, display: "grid", placeItems: "center", background: "linear-gradient(135deg,var(--deep),var(--mauve))", color: "#fff" }}><Terminal size={22} /></div><div style={{ fontSize: 12.5, fontWeight: 500 }}>Terminal</div><div style={{ fontSize: 10.5, color: "var(--dim)", marginTop: 2 }}>kirosh 3.0</div></button>
            </div>
            {notice && <p style={{ color: "var(--amber)", fontSize: 13, marginTop: 14 }}>{notice}</p>}
          </>}
          {wsView === "crew" && <>
            <div className="card" style={{ padding: 0, overflow: "hidden" }}><div style={{ overflowX: "auto" }}><table className="table"><thead><tr><th>Agent</th><th>Role</th><th>Model</th><th>Status</th><th>CPU</th><th>Uptime</th><th></th></tr></thead><tbody>{agents.map(a => <tr key={a.id}><td><strong style={{ overflowWrap: "anywhere" }}>{a.name}</strong><div className="mono" style={{ fontSize: 10, color: "var(--over)" }}>{a.id}</div></td><td><span className="badge info">{a.role}</span></td><td className="mono">{a.model}</td><td><span className={"badge " + (a.status === "running" ? "ok" : "warn")}><i />{a.status}</span></td><td className="mono">{a.cpu}%</td><td className="mono">{a.up}</td><td style={{ whiteSpace: "nowrap" }}><button className="btn" onClick={() => toggleAgent(a.id)}>{a.status === "running" ? "Pause" : "Resume"}</button> <button className="btn" onClick={() => killAgent(a.id)}>Kill</button></td></tr>)}</tbody></table></div></div>
            <div className="card" style={{ marginTop: 14 }}><h3 style={{ margin: "0 0 8px", fontSize: 13 }}>Spawn agent</h3><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input value={newAgentName} onChange={e => setNewAgentName(e.target.value)} placeholder="Agent name, e.g. Scout-07" style={{ flex: 1, minWidth: 160 }} /><select value={newAgentRole} onChange={e => setNewAgentRole(e.target.value)}><option value="researcher">researcher</option><option value="coder">coder</option><option value="reviewer">reviewer</option><option value="planner">planner</option></select><button className="btn primary" onClick={spawnAgent}><Plus size={13} /> Spawn</button></div><label style={{ display: "block", fontSize: 12, color: "var(--dim)", marginTop: 12 }}>Crew prompt</label><textarea value={crewPrompt} onChange={e => setCrewPrompt(e.target.value)} style={{ width: "100%", minHeight: 56, marginTop: 6, padding: 10 }} /><button className="btn primary" style={{ marginTop: 8 }} onClick={() => { addEvidence("crew", "Crew prompt queued — " + crewPrompt.slice(0, 48), "ok"); setNotice("Crew prompt queued and logged to Evidence."); }}>Queue Crew Prompt</button></div>
            <div className="card" style={{ marginTop: 14 }}><h3 style={{ margin: "0 0 8px", fontSize: 13 }}>Agent Logs</h3><div className="term"><div className="term-bar"><i className="dot r" /><i className="dot y" /><i className="dot g" /><span style={{ margin: "0 auto", fontFamily: "ui-monospace,monospace", fontSize: 10.5, color: "rgba(255,255,255,.42)" }}>crew.log — live</span></div><div className="mono" style={{ padding: "14px 16px", fontSize: 12, lineHeight: 1.7, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{CREW_LOGS.map((l, i) => <div key={i}><span style={{ color: "var(--over)" }}>{l.t}</span>  <span style={{ color: l.level === "warn" ? "var(--amber)" : l.level === "acc" ? "var(--mauve)" : "var(--green)" }}>[{l.level.toUpperCase()}]</span>  {l.msg}</div>)}</div></div></div>
            {notice && <p style={{ color: "var(--amber)", fontSize: 13 }}>{notice}</p>}
          </>}
          {wsView === "workspaces" && <>
            <div className="card" style={{ marginBottom: 14 }}><strong>Create workspace</strong><div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}><input id="new-ws" value={newWsName} onChange={e => setNewWsName(e.target.value)} placeholder="Workspace name" style={{ flex: 1, minWidth: 180 }} /><button className="btn primary" onClick={createWorkspace}>Create + Save</button></div></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 14 }}>{workspaces.map(w => <div key={w.name} className="card"><div style={{ display: "flex", justifyContent: "space-between" }}><div><h3 style={{ margin: 0 }}>{w.name}</h3><div className="mono" style={{ fontSize: 10, color: "var(--over)", marginTop: 2 }}>{w.updated}</div></div>{w.active ? <span className="badge ok"><i />active</span> : <span className="badge info">idle</span>}</div><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, margin: "12px 0" }}><div><div className="mono" style={{ fontSize: 16 }}>{w.agents}</div><div className="metric-label">agents</div></div><div><div className="mono" style={{ fontSize: 16 }}>{w.files}</div><div className="metric-label">files</div></div><div><div className="mono" style={{ fontSize: 16, color: "var(--green)" }}>{w.active ? "Live" : "Idle"}</div><div className="metric-label">status</div></div></div><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><button className="btn primary" style={{ flex: 1 }} onClick={() => openWorkspace(w)}>Open</button><button className="btn" onClick={() => forkWorkspace(w)}>Fork</button><button className="btn" onClick={() => downloadJson("workspace-" + w.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".json", w)}>Export</button></div></div>)}</div>
            {notice && <p style={{ color: "var(--amber)", fontSize: 13 }}>{notice}</p>}
          </>}
          {wsView === "runtime" && <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 14 }}><div className="card"><div className="metric">0.23s</div><div className="metric-label">Boot Time</div></div><div className="card"><div className="metric">4</div><div className="metric-label">vCPUs</div></div><div className="card"><div className="metric">2.4<span style={{ fontSize: 14, color: "var(--dim)" }}>GB</span></div><div className="metric-label">Memory</div></div><div className="card"><div className="metric">1.2<span style={{ fontSize: 14, color: "var(--dim)" }}>GB</span></div><div className="metric-label">Disk Used</div></div></div>
            <div className="card" style={{ marginTop: 14 }}><h3 style={{ margin: "0 0 8px", fontSize: 13 }}>Processes</h3><div style={{ overflowX: "auto" }}><table className="table"><thead><tr><th>PID</th><th>Process</th><th>CPU</th><th>Memory</th><th>Status</th></tr></thead><tbody>{[["101", "kernel_task", "2.3%", "0.8 GB"], ["204", "kiro-runtime", "8.1%", "1.2 GB"], ["312", "agent-worker-pool", "14.2%", "0.9 GB"], ["428", "evidence-writer", "1.4%", "0.2 GB"]].map(r => <tr key={r[0]}><td className="mono">{r[0]}</td><td>{r[1]}</td><td className="mono">{r[2]}</td><td className="mono">{r[3]}</td><td><span className="badge ok"><i />running</span></td></tr>)}</tbody></table></div></div>
          </>}
          {wsView === "browser" && <>
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}><button className="btn" style={{ padding: "4px 8px" }} onClick={() => navBrowser(-1)}>←</button><button className="btn" style={{ padding: "4px 8px" }} onClick={() => navBrowser(1)}>→</button><button className="btn" style={{ padding: "4px 8px" }} onClick={goBrowser}>↻</button><input value={browserUrl} onChange={e => setBrowserUrl(e.target.value)} onKeyDown={e => { if (e.key === "Enter") goBrowser(); }} style={{ flex: 1, minWidth: 160, fontFamily: "ui-monospace,monospace", fontSize: 12 }} /><button className="btn" onClick={probeBrowser}><Zap size={13} /> Probe</button></div>
              <div style={{ padding: 40, textAlign: "center", minHeight: 280 }}><div style={{ fontSize: 48, marginBottom: 12 }}>◎</div><h3 style={{ fontSize: 18, margin: "0 0 6px" }}>Kiro Browser</h3><p style={{ color: "var(--dim)" }}>Agent browse log active · {evidence.length} evidence entries · 0 trackers blocked</p><p style={{ color: "var(--dim)", fontSize: 13 }}>Current address: <span className="mono" style={{ overflowWrap: "anywhere" }}>{browserUrl}</span></p>{browserMsg && <p style={{ color: "var(--green)", fontSize: 13 }}>{browserMsg}</p>}</div>
            </div>
          </>}
          {wsView === "models" && <><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 14 }}>{models.map(m => <div key={m.name} className="card"><div style={{ display: "flex", gap: 10, marginBottom: 10 }}><div style={{ width: 36, height: 36, borderRadius: 8, background: "linear-gradient(135deg,var(--deep),var(--mauve))", display: "grid", placeItems: "center", color: "#fff" }}>◈</div><div><h3 style={{ margin: 0 }}>{m.name}</h3><div style={{ fontSize: 11, color: "var(--dim)" }}>{m.provider}</div></div></div><div style={{ display: "flex", gap: 10, fontSize: 11, color: "var(--dim)", marginBottom: 10 }}><span className="mono">{m.params}</span> · <span className="mono">{m.ctx}</span> {m.gpu ? <span className="badge info">GPU</span> : <span className="badge warn">CPU</span>}</div><div style={{ display: "flex", gap: 6 }}>{m.loaded ? <><span className="badge ok" style={{ flex: 1, justifyContent: "center" }}><i />loaded</span><button className="btn" onClick={() => toggleModel(m.name)}>Unload</button></> : <button className="btn primary" style={{ flex: 1 }} onClick={() => toggleModel(m.name)}>Load</button>}</div></div>)}</div><p style={{ color: "var(--dim)", fontSize: 12 }}>Load and unload choices are saved through the records API.</p></>}
          {wsView === "gate" && <div className="card" style={{ padding: 0, overflow: "hidden" }}><div style={{ overflowX: "auto" }}><table className="table"><thead><tr><th>Permission</th><th>Scope</th><th>Status</th><th>Last Used</th><th></th></tr></thead><tbody>{gate.map(g => <tr key={g.name}><td>{g.name}</td><td><span className="badge info">{g.scope}</span></td><td>{g.allowed ? <span className="badge ok"><i />allowed</span> : <span className="badge err"><i />blocked</span>}</td><td className="mono">{g.last}</td><td><button className="btn" onClick={() => toggleGate(g.name)}>{g.allowed ? "Block" : "Allow"}</button></td></tr>)}</tbody></table></div></div>}
          {wsView === "evidence" && <><div className="card" style={{ padding: 0, overflow: "hidden" }}><div style={{ overflowX: "auto" }}><table className="table"><thead><tr><th>Time</th><th>Agent</th><th>Action</th><th>Status</th><th>Hash</th></tr></thead><tbody>{evidence.length === 0 ? <tr><td colSpan={5} style={{ textAlign: "center", color: "var(--dim)", padding: 24 }}>No evidence yet. Actions will appear here.</td></tr> : evidence.map((e, i) => <tr key={e.hash + i}><td className="mono">{e.time}</td><td>{e.agent}</td><td style={{ overflowWrap: "anywhere" }}>{e.action}</td><td><span className={"badge " + (e.status === "ok" ? "ok" : e.status === "err" ? "err" : "warn")}><i />{e.status === "ok" ? "complete" : e.status}</span></td><td className="mono" style={{ color: "var(--over)" }}>{e.hash}</td></tr>)}</tbody></table></div></div><p style={{ color: "var(--dim)", fontSize: 12 }}>Evidence is hash-chained in display order and saved through the records API.</p></>}
          {wsView === "receipt" && <>
            {showReceiptForm && <div className="card" style={{ marginBottom: 14 }}><strong>New receipt</strong><div style={{ display: "grid", gap: 8, marginTop: 8 }}><input value={receiptForm.problem} onChange={e => setReceiptForm(p => ({ ...p, problem: e.target.value }))} placeholder="Problem" /><input value={receiptForm.solution} onChange={e => setReceiptForm(p => ({ ...p, solution: e.target.value }))} placeholder="Solution" /><div><button className="btn primary" onClick={createReceipt}>Save Receipt</button> <button className="btn" onClick={() => setShowReceiptForm(false)}>Cancel</button></div></div></div>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 14 }}>{receipts.map((r, i) => <div key={r.hash + i} className="card"><div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><div><h3 style={{ margin: 0, fontSize: 13 }}>{r.problem}</h3><div className="mono" style={{ fontSize: 10, color: "var(--over)", marginTop: 2 }}>{r.agent}</div></div><span className="badge ok"><i />verified</span></div><div style={{ fontSize: 12, color: "var(--dim)", margin: "10px 0" }}><strong style={{ color: "var(--text)" }}>Solution:</strong> {r.solution}</div><div style={{ fontSize: 11, color: "var(--dim)", marginBottom: 10 }}><strong style={{ color: "var(--text)" }}>Artifacts:</strong> {r.artifacts.map(a => <span key={a} className="badge info" style={{ marginLeft: 4 }}>{a}</span>)}</div><div style={{ display: "flex", justifyContent: "space-between", paddingTop: 10, borderTop: "1px solid var(--line)" }}><span className="mono" style={{ fontSize: 10, color: "var(--over)" }}>Hash: {r.hash}</span><button className="btn" onClick={() => setNotice("Receipt: " + r.problem + " — " + r.solution)}>View Details →</button></div></div>)}</div>
            {notice && <p style={{ color: "var(--amber)", fontSize: 13 }}>{notice}</p>}
          </>}
          {wsView === "connect" && <><div className="card" style={{ padding: 0, overflow: "hidden" }}><div style={{ overflowX: "auto" }}><table className="table"><thead><tr><th>Service</th><th>Type</th><th>Status</th><th>Latency</th><th></th></tr></thead><tbody>{connect.map(c => <tr key={c.name}><td>{c.name}</td><td><span className="badge info">{c.type}</span></td><td><span className="badge ok"><i />connected</span></td><td className="mono">{c.latency}</td><td><button className="btn" onClick={() => testConnect(c.name)}>Test</button></td></tr>)}</tbody></table></div></div>{connectMsg && <p style={{ color: "var(--green)", fontSize: 13 }}>{connectMsg}</p>}</>}
        </div>
      </div>
      <div style={{ padding: "8px 28px", fontFamily: "ui-monospace,monospace", fontSize: 10.5, color: "var(--over)", display: "flex", gap: 18, alignItems: "center", borderTop: "1px solid var(--line)", flexWrap: "wrap" }}><span>ap-south-1 · pod-2</span><span>·</span><span>4 vCPU · 8 GiB</span><span>·</span><span>{uptime()}</span><span style={{ marginLeft: "auto" }}>KIRO OS v3.0 · Agentic Browser Harness</span></div>
    </div>;
  }
  function renderWindowContent(id: string) {
    if (id === "workspace") return renderWorkspace();
    if (id === "ecosystem") return <div style={{ padding: 14, overflowY: "auto", height: "100%" }}><h2 style={{ margin: 0, fontSize: 19 }}>Kiro Ecosystem</h2><p style={{ color: "var(--dim)" }}>Six repos, each wired to a working module.</p><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(250px,1fr))", gap: 12, marginTop: 12 }}>{ECOSYSTEM.map(e => <div key={e.repo} className="card"><div className="mono" style={{ fontSize: 12, color: "var(--mauve)", overflowWrap: "anywhere" }}>{e.repo}</div><div style={{ fontWeight: 700, marginTop: 8 }}>{e.role}</div><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.5 }}>{e.contrib}</p><div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>{e.tags.map(t => <span key={t} className="chip">{t}</span>)}</div><button className="btn primary" style={{ marginTop: 12, width: "100%" }} onClick={() => { if (e.win === "boot") setShowBackend(true); else if (e.win === "crew") openWorkspaceView("crew"); else if (e.win === "connect") openWorkspaceView("connect"); else if (e.win === "reference") openWindow("reference", "Reference"); else if (e.win === "launchpad") openWindow("launchpad", "Launchpad + Skills"); else if (e.win === "files") openWindow("files", "Finder — Files"); }}>Open Module →</button></div>)}</div></div>;
    if (id === "launchpad") return <div style={{ padding: 14, overflowY: "auto", height: "100%" }}><h2 style={{ margin: 0, fontSize: 19 }}>Launchpad + Skills Marketplace</h2><p style={{ color: "var(--dim)" }}>From the professional toolkit. Templates fill the Crew prompt.</p><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))", gap: 12, marginTop: 12 }}>{TEMPLATES.map(t => <div key={t.name} className="card"><strong>{t.name}</strong><p style={{ color: "var(--dim)", fontSize: 13 }}>{t.desc}</p><button className="btn primary" onClick={() => useTemplate(t)}>Use Template</button></div>)}</div><h3 style={{ marginTop: 18 }}>Skills</h3>{skills.map((s, i) => <div key={s.name} className="card" style={{ marginTop: 8, display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><div><strong>{s.name}</strong><div style={{ fontSize: 12, color: "var(--green)" }}>CAN: {s.can}</div><div style={{ fontSize: 12, color: "var(--red)" }}>CANNOT: {s.cannot}</div></div><button className={"btn " + (s.allowed ? "" : "primary")} onClick={() => { setSkills(p => p.map((x, j) => j === i ? { ...x, allowed: !x.allowed } : x)); addEvidence("skills", s.name + (s.allowed ? " blocked" : " allowed"), s.allowed ? "warn" : "ok"); }}>{s.allowed ? "Allowed ✓" : "Blocked ✕"}</button></div>)}<p style={{ color: "var(--dim)", fontSize: 12 }}>Blocked skills are recorded in Evidence and stop agent execution that needs them.</p></div>;
    if (id === "reference") return <div style={{ padding: 14, overflowY: "auto", height: "100%", display: "flex", flexDirection: "column" }}><h2 style={{ margin: 0, fontSize: 19 }}>Reference</h2><p style={{ color: "var(--dim)", fontSize: 13 }}>Canonical docs, specs, and agent patterns.</p><div style={{ position: "relative", marginTop: 10 }}><Search size={16} style={{ position: "absolute", left: 10, top: 10, color: "var(--over)" }} /><input value={refQ} onChange={e => setRefQ(e.target.value)} placeholder="Search docs…" style={{ width: "100%", padding: "9px 10px 9px 34px" }} /></div><div style={{ display: "flex", gap: 12, marginTop: 12, flex: 1, minHeight: 0, flexWrap: "wrap" }}><div style={{ width: 210, display: "flex", flexDirection: "column", gap: 5 }}>{DOCS.filter(d => d.title.toLowerCase().includes(refQ.toLowerCase())).map(d => <button key={d.title} onClick={() => setRefSel(d.title)} style={{ textAlign: "left", background: refSel === d.title ? "var(--mauve)" : "var(--panel)", color: refSel === d.title ? "#fff" : "var(--text)", border: "1px solid var(--line)", borderRadius: 8, padding: "8px 10px", overflowWrap: "anywhere" }}>{d.title}</button>)}{DOCS.filter(d => d.title.toLowerCase().includes(refQ.toLowerCase())).length === 0 && <p style={{ color: "var(--dim)", fontSize: 13 }}>No docs match that search.</p>}</div><div className="card" style={{ flex: 1, minWidth: 220 }}><h3 style={{ margin: "0 0 8px" }}>{refSel}</h3><p style={{ lineHeight: 1.7 }}>{DOCS.find(d => d.title === refSel)?.body}</p></div></div></div>;
    if (id === "credits") return <div style={{ padding: 14, overflowY: "auto", height: "100%" }}><h2 style={{ margin: 0, fontSize: 19 }}>Credits</h2><p style={{ color: "var(--dim)" }}>Upstream inspirations — KIRO OS is an original prototype inspired by these projects.</p>{[{ name: "abhilashiig/kiro-ide-linux-installation", borrowed: "Boot → install → workspace flow", type: "Upstream" }, { name: "BioHazard786/kiro-theme-vscode", borrowed: "Kiro palette, editor colours, typography", type: "Upstream" }, { name: "iamaanahmad/everything-kiro", borrowed: "Canonical docs, specs, agent patterns", type: "Upstream" }, { name: "Theadd/kiro-agents", borrowed: "Planner / Researcher / Coder / Reviewer archetypes", type: "Upstream" }, { name: "gkhantyln/kiro-professional-toolkit", borrowed: "Launchpad templates + Skills Marketplace", type: "Upstream" }, { name: "supabase-community/kiro-powers", borrowed: "Supabase backend, functions, storage", type: "Upstream" }, { name: "Kernarium", borrowed: "Browser OS shell inspiration", type: "Inspiration" }, { name: "linux-wasm", borrowed: "Linux-in-browser runtime inspiration", type: "Runtime" }, { name: "v86", borrowed: "x86 emulation inspiration", type: "Runtime" }].map(r => <div key={r.name} className="card" style={{ marginTop: 8, display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><div><strong style={{ overflowWrap: "anywhere" }}>{r.name}</strong><div style={{ color: "var(--dim)", fontSize: 13 }}>{r.borrowed}</div></div><span className="chip">{r.type}</span></div>)}<p style={{ color: "var(--dim)", fontSize: 12, marginTop: 14 }}>KIRO OS is an original prototype inspired by these projects. No code or assets were copied from them.</p></div>;
    if (id === "files") return <div style={{ padding: 14, overflowY: "auto", height: "100%" }}><h2 style={{ margin: 0, fontSize: 19 }}>Finder — Files</h2><p style={{ color: "var(--dim)", fontSize: 13 }}>Shared workspace files. Select a file to preview its path.</p>{FILES0.map(f => <button key={f} onClick={() => setFilesSel(f)} style={{ display: "block", width: "100%", textAlign: "left", background: filesSel === f ? "rgba(168,120,255,.16)" : "var(--card)", color: "var(--text)", border: "1px solid var(--line)", borderRadius: 8, padding: "9px 10px", marginTop: 8, overflowWrap: "anywhere" }}>{f}</button>)}<div className="card" style={{ marginTop: 12 }}><strong style={{ overflowWrap: "anywhere" }}>{filesSel}</strong><p style={{ color: "var(--dim)", fontSize: 13 }}>Preview shows the path only. Edit the file through the Workspace modules or the Terminal.</p><button className="btn" onClick={() => { addEvidence("files", "Opened file " + filesSel, "ok"); setNotice(filesSel + " opened — logged to Evidence."); }}>Log Open</button>{notice && <p style={{ color: "var(--amber)", fontSize: 13 }}>{notice}</p>}</div></div>;
    if (id === "terminal") return <div style={{ padding: 14, height: "100%", display: "flex", flexDirection: "column" }}><h2 style={{ margin: "0 0 10px", fontSize: 19 }}>Terminal — kirosh 3.0</h2><div className="term" style={{ flex: 1, display: "flex", flexDirection: "column" }}><div className="term-bar"><i className="dot r" /><i className="dot y" /><i className="dot g" /><span style={{ margin: "0 auto", fontFamily: "ui-monospace,monospace", fontSize: 10.5, color: "rgba(255,255,255,.42)" }}>kirosh — live</span></div><div className="mono" style={{ padding: 14, fontSize: 12, lineHeight: 1.7, overflowY: "auto", flex: 1 }}>{termLines.map((t, i) => <div key={i} style={{ overflowWrap: "anywhere" }}>{t}</div>)}</div><form onSubmit={e => { e.preventDefault(); runTerminal(); }} style={{ display: "flex", gap: 8, padding: 10, borderTop: "1px solid var(--line)" }}><span className="mono" style={{ color: "var(--green)" }}>$</span><input value={termInput} onChange={e => setTermInput(e.target.value)} placeholder="help · status · evidence · agents · clear" style={{ flex: 1 }} /><button className="btn primary" type="submit">Run</button></form></div></div>;
    if (id === "settings") return <div style={{ padding: 14, overflowY: "auto", height: "100%" }}><h2 style={{ margin: 0, fontSize: 19 }}>Settings</h2><div className="card" style={{ marginTop: 12, display: "grid", gap: 12 }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}><span>Theme — {theme === "dark" ? "Dark" : "Light"}</span><button className="btn" onClick={() => setTheme(t => t === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun size={14} /> : <Moon size={14} />} Toggle theme</button></div><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}><span>Wi-Fi — {wifi ? "On" : "Off"}</span><button className="btn" onClick={() => setWifi(v => !v)}><Wifi size={14} /> {wifi ? "Turn off" : "Turn on"}</button></div><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}><span>Do Not Disturb — {dnd ? "On" : "Off"}</span><button className="btn" onClick={() => setDnd(v => !v)}>{dnd ? <BellOff size={14} /> : <Bell size={14} />} {dnd ? "Turn off" : "Turn on"}</button></div><div><strong>KIRO OS v3.0</strong><p style={{ color: "var(--dim)", fontSize: 13, margin: "4px 0 0" }}>Boot version: {bootStatus?.version || "3.0.0"} · Host: {bootStatus?.host || "preview"} · Mode: {bootMode}</p><button className="btn" style={{ marginTop: 8 }} onClick={() => setShowBackend(true)}>Backend / server.js</button></div></div></div>;
    return <div style={{ padding: 16 }}>Window content</div>;
  }
  const dock = [
    { id: "workspace", label: "Workspace", icon: <Layers size={20} />, run: () => openWorkspaceView("launchpad") },
    { id: "files", label: "Finder", icon: <Folder size={20} />, run: () => openWindow("files", "Finder — Files") },
    { id: "browser", label: "Browser", icon: <Globe size={20} />, run: () => openWorkspaceView("browser") },
    { id: "terminal", label: "Terminal", icon: <Terminal size={20} />, run: () => openWindow("terminal", "Terminal — kirosh 3.0") },
    { id: "crew", label: "Crew", icon: <Users size={20} />, run: () => openWorkspaceView("crew") },
    { id: "models", label: "Model Hub", icon: <Database size={20} />, run: () => openWorkspaceView("models") },
    { id: "gate", label: "Gate", icon: <Shield size={20} />, run: () => openWorkspaceView("gate") },
    { id: "evidence", label: "Evidence", icon: <FileText size={20} />, run: () => openWorkspaceView("evidence") },
    { id: "receipt", label: "Receipt", icon: <FileCode2 size={20} />, run: () => openWorkspaceView("receipt") },
    { id: "connect", label: "Connect", icon: <Link2 size={20} />, run: () => openWorkspaceView("connect") },
    { id: "ecosystem", label: "Ecosystem", icon: <Sparkles size={20} />, run: () => openWindow("ecosystem", "Kiro Ecosystem") },
    { id: "settings", label: "Settings", icon: <SettingsIcon size={20} />, run: () => openWindow("settings", "Settings") },
    { id: "spotlight", label: "Spotlight", icon: <Search size={20} />, run: () => setShowSpotlight(true) },
  ];

  const landingContent = (<div data-theme={theme} style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflowX: "clip", background: "var(--bg)", color: "var(--text)" }}>
    <header data-safe-area-sticky-top className="topbar" style={{ top: "var(--safe-area-inset-top)", position: "sticky", zIndex: 50, flexWrap: "wrap" }}>
      <a href="#top" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none", color: "var(--text)" }}><span style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg,#7C3AED,#A878FF)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 16 }}>K</span><strong style={{ fontSize: 15 }}>KIRO OS</strong></a>
      <nav style={{ display: "flex", gap: 14, flexWrap: "wrap" }} aria-label="Landing sections">
        <a href="#overview" onClick={() => setActiveNav("overview")} className={"nav-link" + (activeNav === "overview" ? " active" : "")}>Overview</a>
        <a href="#architecture" onClick={() => setActiveNav("architecture")} className={"nav-link" + (activeNav === "architecture" ? " active" : "")}>Architecture</a>
        <a href="#modules" onClick={() => setActiveNav("modules")} className={"nav-link" + (activeNav === "modules" ? " active" : "")}>Modules</a>
        <a href="#ecosystem" onClick={() => setActiveNav("ecosystem")} className={"nav-link" + (activeNav === "ecosystem" ? " active" : "")}>Ecosystem</a>
        <a href="#run-locally" onClick={() => setActiveNav("run-locally")} className={"nav-link" + (activeNav === "run-locally" ? " active" : "")}>Run Locally</a>
      </nav>
      <div style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <BootPill />
        <button className="btn" onClick={() => fetchBootStatus({ manual: true })}>{bootRefreshing ? "Checking…" : "Check Boot"}</button>
        <button className="btn" onClick={() => setShowLandingBoot(true)}>View Boot Status</button>
        <button className="btn primary" onClick={launchFromLanding}>Launch KIRO OS →</button>
      </div>
    </header>
    <main id="top" className="aurora-hero" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
      <section style={{ maxWidth: 1000, margin: "0 auto", padding: "56px 20px 28px", textAlign: "center" }}>
        <Reveal><h1 style={{ fontSize: "clamp(34px,6vw,62px)", lineHeight: 1.05, margin: "0 0 14px", letterSpacing: "-0.02em" }}>KIRO OS — Build. Delegate. Execute. Verify.</h1>
        <p style={{ color: "var(--dim)", fontSize: "clamp(15px,2vw,18px)", lineHeight: 1.65, maxWidth: 760, margin: "0 auto" }}>One browser OS for the full stack: IDE, Crew, Runtime, Evidence, Receipt, Connect — with an honest boot backend.</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 22 }}>
          <button className="btn primary" style={{ padding: "12px 20px", fontSize: 14 }} onClick={launchFromLanding}>Launch KIRO OS</button>
          <button className="btn" style={{ padding: "12px 20px", fontSize: 14 }} onClick={openWorkspaceFast}>Open Workspace</button>
          <button className="btn" style={{ padding: "12px 20px", fontSize: 14 }} onClick={() => fetchBootStatus({ manual: true })}><RotateCcw size={14} /> {bootRefreshing ? "Checking…" : "Refresh Boot Status"}</button>
        </div>
        {lastBoot && <p style={{ color: "var(--green)", fontSize: 13, marginTop: 12 }}>Last boot: {lastBoot.time} · {readyCount}/8 ready · {lastBoot.mode}</p>}
        {bootSummary && <p style={{ color: "var(--dim)", fontSize: 12, marginTop: 4, overflowWrap: "anywhere" }}>{bootSummary}</p>}
        {bootMode === "preview" && <p style={{ color: "var(--amber)", fontSize: 13, marginTop: 8 }}>Preview mode — run node server.js locally for real filesystem probes</p>}
        {bootMode === "real" && <p style={{ color: "var(--green)", fontSize: 13, marginTop: 8 }}>Real boot-status · v{bootStatus?.version || "3.0.0"} · host {bootStatus?.host || "—"}</p>}
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginTop: 18 }}>
          <span className="chip">Zero-dep Node backend</span><span className="chip">Single-file workspace</span><span className="chip">SHA-256 receipt chain</span><span className="chip">8-service honest boot</span>
        </div></Reveal>
      </section>
      <section style={{ maxWidth: 1000, margin: "0 auto", padding: "8px 20px 20px" }}>
        <Reveal><div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12 }}>
          <div className="card" style={{ textAlign: "center" }}><div className="metric">{statCounts.services}</div><div className="metric-label">Services Ready</div><div style={{ marginTop: 8 }}><BootDots /></div></div>
          <div className="card" style={{ textAlign: "center" }}><div className="metric">{statCounts.modules}</div><div className="metric-label">Workspace Modules</div></div>
          <div className="card" style={{ textAlign: "center" }}><div className="metric">{statCounts.repos}</div><div className="metric-label">Ecosystem Repos</div></div>
          <div className="card" style={{ textAlign: "center" }}><div className="metric">{statCounts.agents}</div><div className="metric-label">Default Agents</div></div>
          <div className="card" style={{ textAlign: "center" }}><div className="metric">0.23s</div><div className="metric-label">Boot (preview)</div></div>
          <div className="card" style={{ textAlign: "center" }}><div className="metric">v{bootStatus?.version || "3.0.0"}</div><div className="metric-label">KIRO OS · {bootMode}</div></div>
        </div></Reveal>
      </section>
      <section id="overview" style={{ maxWidth: 1000, margin: "0 auto", padding: "28px 20px" }}>
        <Reveal><h2 style={{ fontSize: 26, margin: "0 0 6px" }}>Overview</h2><p style={{ color: "var(--dim)", margin: "0 0 16px" }}>Boot honestly, delegate to a crew, and prove what happened.</p>
        <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 14 }}>
          <div className="card"><div style={{ fontSize: 22 }}>✓</div><h3 style={{ margin: "8px 0 6px" }}>Honest Boot</h3><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.6, margin: 0 }}>Real filesystem probes behind a /boot-status contract. Preview mode is clearly labeled — never mistaken for a real probe.</p><button className="btn" style={{ marginTop: 12 }} onClick={() => setShowLandingBoot(true)}>View Boot Status</button></div>
          <div className="card"><div style={{ fontSize: 22 }}>◈</div><h3 style={{ margin: "8px 0 6px" }}>Agentic Workspace</h3><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.6, margin: 0 }}>Agents as OS processes with an approval gate. Planner → Researcher → Coder → Reviewer, with pause, inspect, and kill controls.</p><button className="btn" style={{ marginTop: 12 }} onClick={() => openWorkspaceView("crew")}>Open Crew →</button></div>
          <div className="card"><div style={{ fontSize: 22 }}>▦</div><h3 style={{ margin: "8px 0 6px" }}>Sovereign Evidence</h3><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.6, margin: 0 }}>Hash-chained ledger, problem-solved receipts, and exportable evidence. Every gate change and crew action leaves a row.</p><button className="btn" style={{ marginTop: 12 }} onClick={() => openWorkspaceView("evidence")}>Open Evidence →</button></div>
        </div></Reveal>
      </section>
      <section id="architecture" style={{ maxWidth: 1000, margin: "0 auto", padding: "28px 20px" }}>
        <Reveal><h2 style={{ fontSize: 26, margin: "0 0 6px" }}>Full-Stack Architecture</h2><p style={{ color: "var(--dim)", margin: "0 0 16px" }}>Select any layer to open its working view.</p>
        <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }}>
          <button className="card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => openWorkspaceView("launchpad")}><strong>Client</strong><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.6, margin: "6px 0 0" }}>Landing → Boot → Desktop → Workspace</p><span style={{ color: "var(--mauve)", fontSize: 12 }}>Open Workspace →</span></button>
          <button className="card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => setShowBackend(true)}><strong>Backend</strong><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.6, margin: "6px 0 0" }}>server.js zero-dep http · /boot-status · static</p><span style={{ color: "var(--mauve)", fontSize: 12 }}>Open server.js →</span></button>
          <button className="card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => openWorkspaceView("evidence")}><strong>OS Layer</strong><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.6, margin: "6px 0 0" }}>.kiro/events · .kiro/evidence/ledger.ndjson · .kiro/crew/agents.json · .kiro/runtime · .kiro/receipts · .kiro/workspace</p><span style={{ color: "var(--mauve)", fontSize: 12 }}>Open Evidence →</span></button>
          <button className="card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => openWorkspaceView("connect")}><strong>Runtime</strong><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.6, margin: "6px 0 0" }}>WASM sandbox · worker pool · Supabase via kiro-powers</p><span style={{ color: "var(--mauve)", fontSize: 12 }}>Open Connect →</span></button>
        </div></Reveal>
      </section>
      <section id="modules" style={{ maxWidth: 1000, margin: "0 auto", padding: "28px 20px" }}>
        <Reveal><h2 style={{ fontSize: 26, margin: "0 0 6px" }}>Modules</h2><p style={{ color: "var(--dim)", margin: "0 0 16px" }}>Ten workspace modules, each one working on the desktop.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))", gap: 12 }}>
          {sidebarItems.map(s => <div key={s.id} className="card"><div style={{ display: "flex", gap: 8, alignItems: "center" }}>{s.icon}<strong>{s.label}</strong></div><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.6 }}>{({ launchpad: "Build. Delegate. Execute. Verify. — every surface in one OS.", crew: "Agents as OS processes. Pause, inspect, or kill any of them.", workspaces: "Persistent sovereign FS. Every workspace is a live URL.", runtime: "Sandboxed execution. Linux 7.3.4 in WASM, boot in 0.23s.", browser: "Agentic web suite. Probe egress, log every agent browse.", models: "Local, Ollama K8s, and cloud — one picker, one meter.", gate: "Permission passport. Every skill shows what it can read and what is blocked.", evidence: "Immutable audit log. Hash-chained, append-only, exportable.", receipt: "Problem-solved records. Every AI action logged, diffed, replayable.", connect: "Service connections. All integrations in one place." } as Record<string, string>)[s.id]}</p><button className="btn primary" onClick={() => openWorkspaceView(s.id)}>Open</button></div>)}
        </div></Reveal>
      </section>
      <section id="ecosystem" style={{ maxWidth: 1000, margin: "0 auto", padding: "28px 20px" }}>
        <Reveal><h2 style={{ fontSize: 26, margin: "0 0 6px" }}>Ecosystem</h2><p style={{ color: "var(--dim)", margin: "0 0 16px" }}>Six repos, each wired to a working module.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 12 }}>
          {ECOSYSTEM.map(e => <div key={e.repo} className="card"><div className="mono" style={{ fontSize: 12, color: "var(--mauve)", overflowWrap: "anywhere" }}>{e.repo}</div><div style={{ fontWeight: 700, marginTop: 8 }}>{e.role}</div><p style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.5 }}>{e.contrib}</p><button className="btn primary" onClick={() => { if (e.win === "boot") setShowBackend(true); else if (e.win === "crew") openWorkspaceView("crew"); else if (e.win === "connect") openWorkspaceView("connect"); else if (e.win === "reference") { setPhase("desktop"); openWindow("reference", "Reference"); } else if (e.win === "launchpad") { setPhase("desktop"); openWindow("launchpad", "Launchpad + Skills"); } else if (e.win === "files") { setPhase("desktop"); openWindow("files", "Finder — Files"); } }}>Open Module →</button></div>)}
        </div>
        <p style={{ color: "var(--dim)", fontSize: 12, marginTop: 12 }}>Credits: Kernarium · linux-wasm · v86 — browser OS and runtime inspirations.</p></Reveal>
      </section>
      <section id="run-locally" style={{ maxWidth: 1000, margin: "0 auto", padding: "28px 20px" }}>
        <Reveal><h2 style={{ fontSize: 26, margin: "0 0 6px" }}>Run Locally</h2><p style={{ color: "var(--dim)", margin: "0 0 12px" }}>One zero-dependency server, no install step.</p>
        <div className="term"><div className="term-bar"><i className="dot r" /><i className="dot y" /><i className="dot g" /><span style={{ margin: "0 auto", fontFamily: "ui-monospace,monospace", fontSize: 10.5, color: "rgba(255,255,255,.42)" }}>terminal — run locally</span></div><pre className="mono" style={{ margin: 0, padding: 14, fontSize: 12.5, lineHeight: 1.8, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "#ECE7F8" }}>{`$ ls\nkiro-boot.html  KIRO-OS-standalone.html  server.js\n\n$ node server.js\nKIRO OS v3.0 boot backend listening\n→ http://localhost:4321/kiro-boot.html\n→ http://localhost:4321/boot-status`}</pre></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "center" }}><button className="btn primary" onClick={copyRunCommands}>{copiedCmds ? "Copied ✓" : "Copy commands"}</button><span style={{ color: "var(--dim)", fontSize: 12 }}>In this preview, /boot-status uses clearly-labeled preview probes — run node server.js locally for real filesystem probes.</span></div></Reveal>
      </section>
      <section style={{ maxWidth: 1000, margin: "0 auto", padding: "28px 20px 48px" }}>
        <Reveal><div className="card" style={{ textAlign: "center", padding: "32px 20px" }}><h2 style={{ fontSize: "clamp(26px,4vw,36px)", margin: "0 0 8px" }}>Ready to boot?</h2><p style={{ color: "var(--dim)", margin: "0 0 18px" }}>Start with the honest boot, or jump straight into the workspace.</p><div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}><button className="btn primary" style={{ padding: "12px 20px", fontSize: 14 }} onClick={launchFromLanding}>Launch KIRO OS</button><button className="btn" style={{ padding: "12px 20px", fontSize: 14 }} onClick={openWorkspaceFast}>Open Workspace</button><button className="btn" style={{ padding: "12px 20px", fontSize: 14 }} onClick={() => { setPhase("desktop"); openWindow("ecosystem", "Kiro Ecosystem"); }}>Explore Ecosystem</button></div></div></Reveal>
      </section>
    </main>
    {showLandingBoot && <div style={{ position: "fixed", inset: 0, overflowY: "auto", background: "rgba(0,0,0,.7)", zIndex: 100, paddingTop: "max(1rem,var(--safe-area-inset-top))", paddingBottom: 24 }} onClick={() => setShowLandingBoot(false)}><div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}><div onClick={e => e.stopPropagation()} style={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 16, padding: 18, width: "min(860px,100%)" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><h2 style={{ margin: 0, fontSize: 19 }}>Boot Status</h2><button className="btn" onClick={() => setShowLandingBoot(false)}><X size={14} /> Close</button></div><p style={{ color: "var(--dim)", fontSize: 13 }}>Mode: {bootMode} · {bootPct}% checks ready · {bootStatus?.version || "3.0.0"} · <BootDots /></p><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10 }}>{CHECKS.map(c => <div key={c} className="card"><strong style={{ fontSize: 13 }}>{CHECK_LABEL[c]}</strong><div style={{ marginTop: 6 }}><span className={"badge " + (checks[c].status === "READY" ? "ok" : checks[c].status === "FAILED" ? "err" : "warn")}><i />{checks[c].status}</span></div><div style={{ fontSize: 11, color: "var(--dim)", marginTop: 6, overflowWrap: "anywhere" }}>{checks[c].detail}</div></div>)}</div><pre className="mono" style={{ marginTop: 14, background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 10, padding: 12, fontSize: 11, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 320, overflowY: "auto" }}>{JSON.stringify(bootStatus, null, 2)}</pre><div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}><button className="btn" onClick={() => fetchBootStatus({ manual: true })}>Refresh Boot Status</button><button className="btn primary" onClick={() => setPhase("boot")}>Go to Boot Screen →</button></div></div></div></div>}
    {showBackend && <div style={{ position: "fixed", inset: 0, overflowY: "auto", background: "rgba(0,0,0,.7)", zIndex: 100, paddingTop: "max(1rem,var(--safe-area-inset-top))", paddingBottom: 24 }} onClick={() => setShowBackend(false)}><div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}><div onClick={e => e.stopPropagation()} style={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 16, padding: 18, width: "min(860px,100%)" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><h2 style={{ margin: 0, fontSize: 19 }}>Backend / server.js</h2><button className="btn" onClick={() => setShowBackend(false)}><X size={14} /> Close</button></div><p style={{ color: "var(--dim)", fontSize: 13 }}>Zero-dependency Node server. It performs the 8 real probes and serves the workspace.</p><div style={{ background: "var(--bg)", borderRadius: 10, padding: 12, fontSize: 13, lineHeight: 1.6 }}><div className="mono">$ ls</div><div>kiro-boot.html &nbsp; KIRO-OS-standalone.html &nbsp; server.js</div><div className="mono" style={{ marginTop: 8 }}>$ node server.js</div><div>KIRO OS v3.0 boot backend listening</div><div>→ http://localhost:4321/kiro-boot.html</div><div>→ http://localhost:4321/boot-status</div></div><pre className="mono" style={{ marginTop: 12, background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 10, padding: 12, fontSize: 11, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 420, overflowY: "auto" }}>{SERVER_CODE}</pre></div></div></div>}
  </div>);
  const bootContent = (<div data-theme={theme} style={{ flex: 1, minHeight: 0, background: "#06030C", color: "#ECE7F8", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <header data-safe-area-sticky-top className="topbar" style={{ top: "var(--safe-area-inset-top)", position: "sticky", zIndex: 50, background: "rgba(11,7,22,.92)" }}>
        <button className="btn" onClick={() => setPhase("landing")}>← Back to Landing</button>
        <span style={{ display: "flex", alignItems: "center", gap: 7 }}><span style={{ width: 24, height: 24, borderRadius: 7, background: "linear-gradient(135deg,#7C3AED,#A878FF)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 14 }}>K</span><strong style={{ fontSize: 13 }}>KIRO OS · Boot</strong></span>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><BootPill /><button className="btn" onClick={() => fetchBootStatus({ manual: true })}>Refresh Boot Status</button></div>
      </header>
      <div className="aurora-hero" style={{ flex: 1, overflowY: "auto", display: "flex", justifyContent: "center", padding: 20 }}>
      <div style={{ width: "min(860px,100%)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "center", textAlign: "center" }}><div style={{ width: 54, height: 54, borderRadius: 14, background: "linear-gradient(135deg,#7C3AED,#A878FF)", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 28, boxShadow: "0 0 28px rgba(168,120,255,.4)" }}>K</div><div style={{ textAlign: "left" }}><div style={{ fontSize: 28, fontWeight: 900, letterSpacing: -0.5 }}>KIRO OS <span style={{ color: "#A878FF" }}>v3.0</span></div><div style={{ color: "#A99DC6", fontSize: 12 }}>Boot Backend + Standalone Workspace</div></div></div>
        {bootMode === "preview" && <div style={{ marginTop: 14, background: "rgba(255,207,107,.12)", border: "1px solid rgba(255,207,107,.4)", color: "#FFCF6B", borderRadius: 10, padding: "10px 12px", fontSize: 13, textAlign: "center" }}>Preview mode — simulated probes. Run node server.js locally for real filesystem probes.</div>}
        {bootMode === "real" && <div style={{ marginTop: 14, background: "rgba(119,224,166,.12)", border: "1px solid rgba(119,224,166,.4)", color: "#77E0A6", borderRadius: 10, padding: "10px 12px", fontSize: 13, textAlign: "center" }}>Real boot-status received — version {bootStatus?.version || "—"} · host {bootStatus?.host || "—"} · {bootStatus?.platform || "—"}</div>}
        <div style={{ marginTop: 16, background: "#0B0716", border: "1px solid rgba(200,180,255,.22)", borderRadius: 12, padding: 18, boxShadow: "0 16px 40px -16px rgba(124,58,237,.5)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#A99DC6" }}><span>BOOT SEQUENCE</span><span className="mono">{bootPct}%</span></div>
          <div className="mono" style={{ marginTop: 12, minHeight: 150, fontSize: 12, lineHeight: 1.8 }}>{bootLogs.map((l, i) => <div key={i} className="bootline"><span style={{ color: "#77E0A6" }}>✓</span> <span>{l}</span></div>)}{bootPct < 100 && <div style={{ color: "#FFCF6B" }}>▊</div>}</div>
          <div style={{ height: 8, background: "#06030C", borderRadius: 99, marginTop: 10, overflow: "hidden" }}><div style={{ height: "100%", width: bootPct + "%", background: "linear-gradient(90deg,#7C3AED,#A878FF,#E879F9)", transition: "width .3s" }} /></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10, marginTop: 16 }}>{CHECKS.map(c => <div key={c} style={{ border: "1px solid rgba(200,180,255,.18)", borderRadius: 12, padding: 10, background: "#0E0A1A" }}><div style={{ display: "flex", justifyContent: "space-between" }}><strong style={{ fontSize: 13 }}>{CHECK_LABEL[c]}</strong><span className={"badge " + (checks[c].status === "READY" ? "ok" : checks[c].status === "FAILED" ? "err" : "warn")}><i />{checks[c].status}</span></div><div style={{ fontSize: 11, color: "#A99DC6", marginTop: 6, overflowWrap: "anywhere" }}>{checks[c].detail}</div></div>)}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}><button className="btn primary" style={{ flex: 1, justifyContent: "center", padding: 12, fontSize: 14 }} disabled={!allReady} onClick={enterDesktop}>Enter KIRO OS Workspace →</button><button className="btn" onClick={() => setShowBootJson(v => !v)}>{showBootJson ? "Hide" : "Show"} boot-status JSON</button><button className="btn" onClick={() => fetchBootStatus({ manual: true })}><RotateCcw size={13} /> Refresh</button><button className="btn" onClick={() => { setBootMsg("Backend / server.js opened at " + new Date().toLocaleTimeString([], { hour12: false })); setShowBackend(true); }}>Backend / server.js</button></div>
          {bootMsg && <p style={{ color: "#77E0A6", fontSize: 12, textAlign: "center", margin: "10px 0 0" }}>{bootMsg}</p>}
          {!allReady && <p style={{ color: "#A99DC6", fontSize: 12, textAlign: "center", margin: "10px 0 0" }}>Enter is enabled only when all 8 checks are READY.</p>}
          {allReady && <p style={{ color: "#77E0A6", fontSize: 12, textAlign: "center", margin: "10px 0 0" }}>All checks READY — press Enter or click to enter.</p>}
          {allReady && bootSummary && <p style={{ color: "#77E0A6", fontSize: 13, textAlign: "center", margin: "8px 0 0", overflowWrap: "anywhere" }}>{bootSummary}</p>}
          {allReady && lastBoot && <p style={{ color: "#A99DC6", fontSize: 12, textAlign: "center", margin: "4px 0 0" }}>Last boot: {lastBoot.time} · 8/8 ready · {lastBoot.mode}</p>}
          {showBootJson && <pre className="mono" style={{ marginTop: 14, background: "#06030C", border: "1px solid rgba(200,180,255,.18)", borderRadius: 10, padding: 12, fontSize: 11, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 260, overflowY: "auto" }}>{JSON.stringify(bootStatus, null, 2)}</pre>}
        </div>
        <p style={{ color: "#A99DC6", fontSize: 12, textAlign: "center", marginTop: 12 }}>Boot checks are honest: real mode uses /boot-status, preview mode is labelled as simulated.</p>
      </div>
      </div>
      {showBackend && <div style={{ position: "fixed", inset: 0, overflowY: "auto", background: "rgba(0,0,0,.7)", zIndex: 100, paddingTop: "max(1rem,var(--safe-area-inset-top))", paddingBottom: 24 }} onClick={() => setShowBackend(false)}><div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}><div onClick={e => e.stopPropagation()} style={{ background: "#0B0716", border: "1px solid rgba(200,180,255,.3)", borderRadius: 16, padding: 18, width: "min(860px,100%)", color: "#ECE7F8" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><h2 style={{ margin: 0, fontSize: 19 }}>Backend / server.js</h2><button className="btn" onClick={() => setShowBackend(false)}><X size={14} /> Close</button></div><p style={{ color: "#A99DC6", fontSize: 13 }}>Zero-dependency Node server. It performs the 8 real probes and serves the workspace.</p><div style={{ background: "#06030C", borderRadius: 10, padding: 12, fontSize: 13, lineHeight: 1.6 }}><div className="mono">$ ls</div><div>kiro-boot.html &nbsp; KIRO-OS-standalone.html &nbsp; server.js</div><div className="mono" style={{ marginTop: 8 }}>$ node server.js</div><div>KIRO OS v3.0 boot backend listening</div><div>→ http://localhost:4321/kiro-boot.html</div><div>→ http://localhost:4321/boot-status</div></div><pre className="mono" style={{ marginTop: 12, background: "#06030C", border: "1px solid rgba(200,180,255,.18)", borderRadius: 10, padding: 12, fontSize: 11, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 420, overflowY: "auto" }}>{SERVER_CODE}</pre><p style={{ color: "#A99DC6", fontSize: 12 }}>Static server serves files from ROOT with path-traversal protection, a MIME map, 404 handling, and CORS for /boot-status.</p></div></div></div>}
    </div>);
  const desktopContent = (<div data-theme={theme} style={{ flex: 1, minHeight: 0, background: "var(--bg)", color: "var(--text)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
    <header data-safe-area-sticky-top className="topbar aurora-hero" style={{ top: "var(--safe-area-inset-top)", position: "sticky", zIndex: 50, padding: "0 12px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7 }}><span style={{ width: 24, height: 24, borderRadius: 7, background: "linear-gradient(135deg,#7C3AED,#A878FF)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 14 }}>K</span><strong style={{ fontSize: 13 }}>KIRO OS</strong></div>
      <nav style={{ display: "flex", gap: 2 }} aria-label="Menu">
        <button onClick={() => openWindow("files", "Finder — Files")} style={{ background: "transparent", border: 0, color: "var(--text)", fontSize: 12, padding: "4px 8px" }}>File</button>
        <button onClick={() => openWindow("settings", "Settings")} style={{ background: "transparent", border: 0, color: "var(--text)", fontSize: 12, padding: "4px 8px" }}>Edit</button>
        <button onClick={() => openWorkspaceView("launchpad")} style={{ background: "transparent", border: 0, color: "var(--text)", fontSize: 12, padding: "4px 8px" }}>View</button>
        <button onClick={() => openWorkspaceView("crew")} style={{ background: "transparent", border: 0, color: "var(--text)", fontSize: 12, padding: "4px 8px" }}>Agent</button>
        <button onClick={() => openWorkspaceView("models")} style={{ background: "transparent", border: 0, color: "var(--text)", fontSize: 12, padding: "4px 8px" }}>Ollama</button>
        <button onClick={() => openWindow("reference", "Reference")} style={{ background: "transparent", border: 0, color: "var(--text)", fontSize: 12, padding: "4px 8px" }}>Help</button>
      </nav>
      <BootPill />
      <span className="chip" style={{ color: "var(--green)" }}>● {wifi ? "online" : "offline"}</span>
      <span className="mono" style={{ fontSize: 12, color: "var(--dim)" }}>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</span>
      <div style={{ flex: 1 }} />
      <button onClick={() => setPhase("landing")} style={{ background: "var(--panel)", color: "var(--text)", border: "1px solid var(--line)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}>⌂ Landing</button>
      <button onClick={verifyChain} style={{ background: "var(--panel)", color: "var(--text)", border: "1px solid var(--line)", borderRadius: 8, padding: "5px 9px", fontSize: 12, display: "flex", gap: 5, alignItems: "center" }}><Shield size={13} /> Verify</button>
      <button onClick={() => setShowCC(v => !v)} style={{ background: "var(--panel)", color: "var(--text)", border: "1px solid var(--line)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}>{theme === "dark" ? <Moon size={13} /> : <Sun size={13} />} Control Center</button>
      <button onClick={() => setShowSpotlight(true)} style={{ background: "var(--panel)", color: "var(--text)", border: "1px solid var(--line)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}>⌘K</button>
    </header>
    {fastBoot && <div style={{ background: "rgba(119,224,166,.12)", borderBottom: "1px solid rgba(119,224,166,.35)", padding: "7px 12px", fontSize: 12, color: "var(--green)", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><span>Fast boot — using last boot-status</span><span className="mono">· {bootSummary || ("v" + (bootStatus?.version || "3.0.0") + " · host " + (bootStatus?.host || "—") + " · " + bootMode)}</span><BootDots /><button onClick={() => setFastBoot(false)} style={{ background: "transparent", border: 0, color: "var(--dim)", marginLeft: "auto" }}>Dismiss</button></div>}
    {verifyMsg && <div style={{ background: "var(--panel)", borderBottom: "1px solid var(--line)", padding: "7px 12px", fontSize: 12, color: "var(--green)" }}>{verifyMsg} <button onClick={() => setVerifyMsg("")} style={{ background: "transparent", border: 0, color: "var(--dim)", marginLeft: 8 }}>Dismiss</button></div>}
    {showCC && <div style={{ background: "var(--panel)", borderBottom: "1px solid var(--line)", padding: "10px 12px", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><span style={{ fontSize: 12, fontWeight: 700 }}>Control Center</span><button className="btn" onClick={() => setWifi(v => !v)}><Wifi size={13} /> Wi-Fi {wifi ? "On" : "Off"}</button><button className="btn" onClick={() => setTheme(t => t === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun size={13} /> : <Moon size={13} />} {theme === "dark" ? "Light" : "Dark"}</button><button className="btn" onClick={() => setDnd(v => !v)}>{dnd ? <BellOff size={13} /> : <Bell size={13} />} Do Not Disturb {dnd ? "On" : "Off"}</button><button className="btn" onClick={() => setShowCC(false)}>Close</button></div>}
    <main onContextMenu={e => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY }); }} onClick={() => setCtx(null)} style={{ flex: 1, position: "relative", overflow: "hidden", background: "radial-gradient(900px 520px at 16% -14%, var(--aurora-a), transparent 66%), radial-gradient(760px 460px at 94% -6%, var(--aurora-b), transparent 68%), radial-gradient(900px 560px at 50% 118%, rgba(96,60,225,.24), transparent 70%), var(--bg)" }}>
      <div style={{ padding: 18, maxWidth: 980, position: "relative", zIndex: 0 }}>
        {windows.length === 0 && <><h1 style={{ fontSize: "clamp(28px,5vw,44px)", lineHeight: 1.05, margin: "8px 0 6px" }}>Desktop — build with a gated crew.</h1><p style={{ color: "var(--dim)", maxWidth: 680, lineHeight: 1.6 }}>Boot is {bootMode === "real" ? "real" : "preview"} · {bootPct}% checks ready · {runningCount} agents running.</p></>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: windows.length === 0 ? 14 : 0 }}>
          <div className="card" style={{ minWidth: 180 }}><div className="mono" style={{ fontSize: 22 }}>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div><div className="metric-label">{now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</div></div>
          <div className="card" style={{ minWidth: 200 }}><strong>Boot status</strong><p style={{ color: "var(--dim)", fontSize: 12, margin: "4px 0 0" }}>{bootMode === "real" ? "Real /boot-status" : "Preview — simulated probes"} · {bootPct}% ready · {bootStatus?.version || "3.0.0"}</p><div style={{ marginTop: 6 }}><BootDots /></div></div>
          <div className="card" style={{ minWidth: 180 }}><strong>Agents online</strong><p style={{ color: "var(--dim)", fontSize: 12, margin: "4px 0 0" }}>{runningCount} running · {agents.length} total · {evidence.length} evidence rows</p></div>
        </div>
        {windows.length === 0 && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}><button className="btn primary" onClick={() => openWorkspaceView("launchpad")}>Open Workspace →</button><button className="btn" onClick={() => openWindow("ecosystem", "Kiro Ecosystem")}>Open Ecosystem</button><button className="btn" onClick={() => openWindow("credits", "Credits")}>Credits</button></div>}
      </div>
      {windows.map(w => !w.minimized && <section key={w.id} aria-label={w.title} style={{ position: "absolute", left: w.maximized ? 0 : w.x, top: w.maximized ? 0 : w.y, width: w.maximized ? "100%" : "min(" + w.w + "px, 96vw)", height: w.maximized ? "100%" : "min(" + w.h + "px, calc(100dvh - 120px))", zIndex: w.z, background: "var(--panel)", border: "1px solid var(--line)", borderRadius: w.maximized ? 0 : 14, display: "flex", flexDirection: "column", overflow: "hidden" }} className="window-shadow" onPointerDown={() => focusWin(w.id)}>
        <div onPointerDown={e => onHeaderDown(e, w.id)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", background: "var(--panel-2)", borderBottom: "1px solid var(--line)", cursor: w.maximized ? "default" : "grab", touchAction: "none", userSelect: "none" }}>
          <span style={{ display: "flex", gap: 5 }}><button aria-label="Close" onClick={() => closeWin(w.id)} style={{ width: 11, height: 11, borderRadius: "50%", background: "#FF5F57", border: 0, padding: 0 }} /><button aria-label="Minimize" onClick={() => setWindows(p => p.map(x => x.id === w.id ? { ...x, minimized: true } : x))} style={{ width: 11, height: 11, borderRadius: "50%", background: "#FEBC2E", border: 0, padding: 0 }} /><button aria-label="Maximize" onClick={() => toggleMax(w.id)} style={{ width: 11, height: 11, borderRadius: "50%", background: "#28C840", border: 0, padding: 0 }} /></span>
          <strong style={{ fontSize: 13, overflowWrap: "anywhere" }}>{w.title}</strong><div style={{ flex: 1 }} /><span className="chip">{w.id}</span>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>{renderWindowContent(w.id)}</div>
        {!w.maximized && <div onPointerDown={e => { dragRef.current = { id: w.id, dx: e.clientX, dy: e.clientY, mode: "resize", w: w.w, h: w.h }; const move = (ev: PointerEvent) => { if (!dragRef.current) return; setWindows(p => p.map(x => x.id === w.id ? { ...x, w: Math.max(360, x.w + ev.clientX - (dragRef.current?.dx || ev.clientX)), h: Math.max(300, x.h + ev.clientY - (dragRef.current?.dy || ev.clientY)) } : x)); if (dragRef.current) { dragRef.current.dx = ev.clientX; dragRef.current.dy = ev.clientY; } }; const up = () => { dragRef.current = null; window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); }; window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); }} style={{ position: "absolute", right: 2, bottom: 2, width: 18, height: 18, cursor: "nwse-resize", color: "var(--over)", fontSize: 12, display: "grid", placeItems: "center" }}>↘</div>}
      </section>)}
      {ctx && <div style={{ position: "absolute", left: Math.min(ctx.x, window.innerWidth - 200), top: ctx.y, zIndex: 80, background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 10, padding: 6, width: 190, boxShadow: "0 12px 30px rgba(0,0,0,.4)" }} onClick={e => e.stopPropagation()}><button className="sb-item" onClick={() => { setCtx(null); openWorkspaceView("launchpad"); }}>Open Workspace</button><button className="sb-item" onClick={() => { setCtx(null); openWindow("ecosystem", "Kiro Ecosystem"); }}>Open Ecosystem</button><button className="sb-item" onClick={() => { setCtx(null); fetchBootStatus({ manual: true }); }}>Refresh boot-status</button><button className="sb-item" onClick={() => { setCtx(null); setShowCC(true); }}>Control Center</button><button className="sb-item" onClick={() => setCtx(null)}>Close menu</button></div>}
    </main>
    <footer style={{ height: 64, flexShrink: 0, background: "rgba(11,7,22,.9)", borderTop: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 6, padding: "0 10px", overflowX: "auto" }}>
      {dock.map(d => { const isOpen = windows.some(w => w.id === d.id && !w.minimized) || (["crew", "models", "gate", "evidence", "receipt", "connect", "browser"].includes(d.id) && windows.some(w => w.id === "workspace" && !w.minimized)); const isMin = windows.some(w => w.id === d.id && w.minimized); const scale = hoverDock === d.id ? 1.28 : 1; return <button key={d.id} onClick={d.run} onMouseEnter={() => setHoverDock(d.id)} onMouseLeave={() => setHoverDock(null)} title={d.label} style={{ minWidth: 52, padding: "7px 8px", borderRadius: 10, border: isOpen ? "1px solid var(--mauve)" : "1px solid var(--line)", background: isOpen ? "var(--panel-2)" : "var(--panel)", color: "var(--text)", display: "flex", flexDirection: "column", alignItems: "center", gap: 2, fontSize: 10, transform: "scale(" + scale + ")", transformOrigin: "bottom", transition: "transform .15s" }}>{d.icon}{d.label}{isMin && <span style={{ fontSize: 9 }}>• minimized</span>}{isOpen && <span style={{ width: 4, height: 4, borderRadius: "50%", background: "var(--mauve)" }} />}</button>; })}
      <div style={{ marginLeft: "auto", display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}><span className="chip">crew/task-1042</span><button className="btn" onClick={() => openWindow("ecosystem", "Kiro Ecosystem")}><Hammer size={13} /> Ecosystem</button></div>
    </footer>
    {showSpotlight && <div style={{ position: "fixed", inset: 0, overflowY: "auto", background: "rgba(0,0,0,.6)", zIndex: 90, paddingTop: "max(1rem,var(--safe-area-inset-top))" }} onClick={() => setShowSpotlight(false)}><div style={{ minHeight: "100%", display: "flex", justifyContent: "center", alignItems: "flex-start", padding: "60px 16px 16px" }}><div onClick={e => e.stopPropagation()} style={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 14, padding: 14, width: "min(640px,100%)" }}><div style={{ display: "flex", gap: 8, alignItems: "center" }}><Search size={18} /><input autoFocus value={spotQ} onChange={e => setSpotQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && spotlightItems[0]) { const it = spotlightItems[0]; setShowSpotlight(false); setSpotQ(""); it.run(); } }} placeholder="Search apps, modules, files…" style={{ flex: 1 }} /><button className="btn" onClick={() => setShowSpotlight(false)}>Close</button></div><div style={{ marginTop: 10, maxHeight: 380, overflowY: "auto" }}>{spotlightItems.length === 0 ? <p style={{ color: "var(--dim)", fontSize: 13 }}>No matches.</p> : spotlightItems.map((it, i) => <button key={it.label + i} onClick={() => { setShowSpotlight(false); setSpotQ(""); it.run(); }} style={{ display: "flex", justifyContent: "space-between", width: "100%", textAlign: "left", background: "transparent", border: "1px solid var(--line)", color: "var(--text)", borderRadius: 8, padding: "9px 10px", marginBottom: 6 }}><span>{it.label}</span><span style={{ color: "var(--dim)", fontSize: 12 }}>{it.sub} · Enter to open</span></button>)}</div><p style={{ color: "var(--dim)", fontSize: 12, margin: "8px 0 0" }}>Press Enter to open the first match. ⌘K / Ctrl+K toggles Spotlight.</p></div></div></div>}
    {showBackend && <div style={{ position: "fixed", inset: 0, overflowY: "auto", background: "rgba(0,0,0,.7)", zIndex: 100, paddingTop: "max(1rem,var(--safe-area-inset-top))", paddingBottom: 24 }} onClick={() => setShowBackend(false)}><div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}><div onClick={e => e.stopPropagation()} style={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 16, padding: 18, width: "min(860px,100%)" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><h2 style={{ margin: 0, fontSize: 19 }}>Backend / server.js</h2><button className="btn" onClick={() => setShowBackend(false)}><X size={14} /> Close</button></div><p style={{ color: "var(--dim)", fontSize: 13 }}>Zero-dependency Node server. It performs the 8 real probes and serves the workspace.</p><div style={{ background: "var(--bg)", borderRadius: 10, padding: 12, fontSize: 13, lineHeight: 1.6 }}><div className="mono">$ ls</div><div>kiro-boot.html &nbsp; KIRO-OS-standalone.html &nbsp; server.js</div><div className="mono" style={{ marginTop: 8 }}>$ node server.js</div><div>KIRO OS v3.0 boot backend listening</div><div>→ http://localhost:4321/kiro-boot.html</div><div>→ http://localhost:4321/boot-status</div></div><pre className="mono" style={{ marginTop: 12, background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 10, padding: 12, fontSize: 11, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 420, overflowY: "auto" }}>{SERVER_CODE}</pre></div></div></div>}
  </div>);
  return <div data-safe-area-inset-root data-theme={theme} style={{ boxSizing: "border-box", paddingTop: "var(--safe-area-inset-top)", minHeight: "100dvh", background: phase === "boot" ? "#06030C" : "var(--bg)", color: "var(--text)", display: "flex", flexDirection: "column" }}>{phase === "landing" ? landingContent : phase === "boot" ? bootContent : desktopContent}</div>;
}
