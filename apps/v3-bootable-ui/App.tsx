import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Bot, Check, ChevronRight, Cpu, FileText, Folder, HardDrive, Play, Plus, Search, Shield, Terminal as TerminalIcon, Trash2, Zap, Clock, Layers, Eye, Download, Pause, Power, RefreshCw, Sparkles, Globe, Lock, Network, Coins } from 'lucide-react';

const shellStyle: React.CSSProperties = { boxSizing: "border-box", paddingTop: "var(--safe-area-inset-top)" };
function Shell({ children }: { children: React.ReactNode }) {
  return <div data-safe-area-inset-root style={shellStyle} className="min-h-screen bg-[var(--bg)] text-[var(--text)] overflow-x-clip">{children}</div>;
}
type ApiRecord = { id: string; value: any; created_at: string; updated_at: string };
async function api(action: string, args: any): Promise<any> {
  const res = await fetch("actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, args }) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(json.error || `Request failed (${res.status})`);
  return json.data;
}
async function listKind(kind: string) {
  const data = await api("records.list", { collection: "kiro-os-v3", limit: 100 });
  const rec = (data.records || []).find((r: ApiRecord) => r.value && r.value.kind === kind);
  return rec as ApiRecord | undefined;
}
async function listAllKind(kind: string) {
  const data = await api("records.list", { collection: "kiro-os-v3", limit: 100 });
  return (data.records || []).filter((r: ApiRecord) => r.value && r.value.kind === kind);
}
async function saveKind(kind: string, payload: any, existingId?: string) {
  const value = { kind, data: payload, saved_at: new Date().toISOString() };
  if (existingId) return await api("records.replace", { collection: "kiro-os-v3", id: existingId, value });
  const key = `kiro-os-${kind}-${crypto.randomUUID()}`;
  return await api("records.create", { collection: "kiro-os-v3", value, idempotency_key: key });
}
function fmtTime(d: string | number) { try { return new Date(d).toLocaleString(); } catch { return String(d); } }
async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}
function downloadFile(name: string, content: string, type = "application/json") {
  const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 800);
}
type ProbeResult = { group: string; status: string; latency: number; detail: string };
type Project = { id: string; name: string; template: string; status: string; lastBootMs: number; createdAt: string };
type Agent = { id: string; pid: number; name: string; role: string; model: string; task: string; status: "Running" | "Paused"; startedAt: string };
type FileItem = { id: string; name: string; folder: string; content: string; updatedAt: string };
type LedgerEntry = { seq: number; timestamp: string; action: string; actor: string; hash: string; prevHash: string; detail: string };
type Note = { id: string; title: string; content: string; updatedAt: string };
type Task = { id: string; title: string; done: boolean; createdAt: string };
type WaitEntry = { name: string; email: string; useCase: string; createdAt: string };
const nowISO = () => new Date().toISOString();
const GENESIS: LedgerEntry = { seq: 0, timestamp: nowISO(), action: "GENESIS", actor: "KIRO OS", hash: "genesis", prevHash: "0", detail: "Ledger initialized" };
const BOOT_LINES = [
  "Kernel initialized (WASM)",
  "Runtime 4 vCPU • 2.4GB",
  "KIRO Crew — 4 agents standing by",
  "Ollama K8s bridge connected",
  "Evidence Ledger hash-chain verified",
  "Gate passports loaded",
  "Booting graphical workspace…",
];
const BOOT_TERMINAL_LINES = [
  "$ kiro-os boot",
  "✓ Kernel initialized (WASM)",
  "✓ Runtime 4 vCPU • 2.4GB",
  "✓ KIRO Crew — 4 agents standing by",
  "✓ Ollama K8s bridge connected",
  "✓ Evidence Ledger hash-chain verified",
  "✓ Gate passports loaded",
  "→ Booting graphical workspace…",
  "✓ KIRO OS ready — 0.23s",
];
const FEATURES = [
  { icon: Bot, title: "KIRO Crew", desc: "Agents as native OS processes — Researcher, Coder, Reviewer and Planner run beside your files, not inside a chat box.", tag: "NATIVE PROCESSES" },
  { icon: Shield, title: "Kiro Gate", desc: "Permission Passport allow / deny. High-risk actions wait for you. Nothing executes without approval.", tag: "PERMISSION PASSPORT" },
  { icon: FileText, title: "Kiro Evidence", desc: "Hash-chained ledger of every action, plus the Time-Travel Scrubber to replay exactly what happened.", tag: "HASH-CHAINED" },
  { icon: Cpu, title: "Kiro Runtime", desc: "Linux 7.3.4 in WASM, 0.23s boot, PTY, VFS and Node — a real runtime in your browser.", tag: "LINUX IN WASM" },
  { icon: Network, title: "Ollama K8s", desc: "Local WebGPU, Ollama on Kubernetes, or cloud. Scale to zero when idle, scale up when work arrives.", tag: "SCALE TO ZERO" },
  { icon: Layers, title: "Living Documents", desc: "Docs auto-update from the ledger. When the work changes, the document already knows.", tag: "AUTO-UPDATED" },
];
const FUTURE = [
  { icon: Sparkles, title: "Zero-UI Mode", desc: "Say the outcome. The OS builds the interface for that moment, then puts it away." },
  { icon: HardDrive, title: "Neural Filesystem", desc: "Files find themselves. Search by meaning, not by remembering where you saved it." },
  { icon: Lock, title: "Sovereign Identity", desc: "Your passport, your keys, your data. Verification without handing everything over." },
  { icon: Coins, title: "Agent Economy", desc: "Agents do work, earn receipts, and settle with evidence — not promises." },
];
const TABS = ["Desktop", "Terminal", "Files", "Notes", "Tasks", "Agents", "Evidence"] as const;

function Particles({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    let raf = 0; let w = 0; let h = 0;
    const resize = () => { w = canvas.width = canvas.offsetWidth * devicePixelRatio; h = canvas.height = canvas.offsetHeight * devicePixelRatio; };
    resize(); window.addEventListener("resize", resize);
    type P = { x: number; y: number; vx: number; vy: number; r: number; c: string };
    const pts: P[] = Array.from({ length: 80 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .0006, vy: (Math.random() - .5) * .0006, r: 1 + Math.random() * 1.8, c: Math.random() > .5 ? "0,240,255" : "112,0,255" }));
    const draw = () => {
      if (!paused) {
        ctx.clearRect(0, 0, w, h);
        pts.forEach(p => { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > 1) p.vx *= -1; if (p.y < 0 || p.y > 1) p.vy *= -1; });
        for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
          const dx = (pts[i].x - pts[j].x) * w, dy = (pts[i].y - pts[j].y) * h, d = Math.sqrt(dx * dx + dy * dy);
          if (d < 150 * devicePixelRatio) { ctx.strokeStyle = `rgba(0,240,255,${(1 - d / (150 * devicePixelRatio)) * .18})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pts[i].x * w, pts[i].y * h); ctx.lineTo(pts[j].x * w, pts[j].y * h); ctx.stroke(); }
        }
        pts.forEach(p => { ctx.fillStyle = `rgba(${p.c},0.6)`; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, p.r * devicePixelRatio, 0, Math.PI * 2); ctx.fill(); });
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, [paused]);
  return <canvas ref={ref} aria-hidden="true" className="fixed inset-0 w-full h-full pointer-events-none" style={{ opacity: paused ? .12 : 1 }} />;
}
function Reveal({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ob = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { el.classList.add("is-visible"); ob.disconnect(); } }), { threshold: .12 });
    ob.observe(el); return () => ob.disconnect();
  }, []);
  return <div ref={ref} className={`reveal ${className}`}>{children}</div>;
}

export default function App() {
  const [stage, setStage] = useState<"boot" | "landing" | "workspace">("boot");
  const [bootIdx, setBootIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [bootDone, setBootDone] = useState(false);
  const [clock, setClock] = useState(new Date());
  const [tick, setTick] = useState(0);
  const [tab, setTab] = useState<typeof TABS[number]>("Desktop");
  const [search, setSearch] = useState("");
  const [persistNote, setPersistNote] = useState<string | null>(null);
  const [recordIds, setRecordIds] = useState<Record<string, string>>({});

  const [projects, setProjects] = useState<Project[]>([
    { id: "p1", name: "AgentBrowser Live", template: "Browser Agent", status: "Ready", lastBootMs: 412, createdAt: nowISO() },
    { id: "p2", name: "KIRO OS Harness", template: "Workspace", status: "Ready", lastBootMs: 388, createdAt: nowISO() },
    { id: "p3", name: "PayPal Vibe Trading", template: "Agent App", status: "Ready", lastBootMs: 455, createdAt: nowISO() },
  ]);
  const [agents, setAgents] = useState<Agent[]>([
    { id: "a1", pid: 101, name: "Researcher", role: "Researcher", model: "Kiro Auto", task: "Check runtime facts", status: "Running", startedAt: nowISO() },
    { id: "a2", pid: 102, name: "Coder", role: "Coder", model: "Kiro Sonnet-class", task: "Implement boot probes", status: "Running", startedAt: nowISO() },
    { id: "a3", pid: 103, name: "Reviewer", role: "Reviewer", model: "Kiro Haiku-class", task: "Review evidence chain", status: "Running", startedAt: nowISO() },
    { id: "a4", pid: 104, name: "Planner", role: "Planner", model: "Kiro Auto", task: "Plan the next boot", status: "Running", startedAt: nowISO() },
  ]);
  const [files, setFiles] = useState<FileItem[]>([
    { id: "f1", name: "README.md", folder: "/kiro-os", content: "# KIRO OS\n\nBuild. Delegate. Execute. Verify.\n\nOpen Terminal and type `help` to begin.\n", updatedAt: nowISO() },
    { id: "f2", name: "boot.log", folder: "/kiro-os", content: "Kernel initialized (WASM)\nRuntime 4 vCPU • 2.4GB\nEvidence Ledger hash-chain verified\nKIRO OS ready — 0.23s\n", updatedAt: nowISO() },
    { id: "f3", name: "agents.md", folder: "/kiro-os", content: "# KIRO Crew\n\n- Researcher — checks facts\n- Coder — builds\n- Reviewer — verifies\n- Planner — plans\n", updatedAt: nowISO() },
  ]);
  const [folders, setFolders] = useState<string[]>(["/kiro-os", "/projects", "/evidence"]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([GENESIS]);
  const [notes, setNotes] = useState<Note[]>([{ id: "n1", title: "Welcome to KIRO OS", content: "This is your first note. Create, edit and search notes — everything is saved.", updatedAt: nowISO() }]);
  const [tasks, setTasks] = useState<Task[]>([
    { id: "t1", title: "Run the boot sequence", done: true, createdAt: nowISO() },
    { id: "t2", title: "Spawn an agent in the Crew", done: false, createdAt: nowISO() },
    { id: "t3", title: "Create a file and save it", done: false, createdAt: nowISO() },
  ]);
  const [waitlist, setWaitlist] = useState<WaitEntry[]>([]);
  const [history, setHistory] = useState<string[]>(["https://example.com"]);
  const [selectedFileId, setSelectedFileId] = useState("f1");
  const [fileFolder, setFileFolder] = useState("/kiro-os");
  const [editorContent, setEditorContent] = useState("");
  const [newFileName, setNewFileName] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [renameName, setRenameName] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState("n1");
  const [noteSearch, setNoteSearch] = useState("");
  const [newTask, setNewTask] = useState("");
  const [taskFilter, setTaskFilter] = useState<"All" | "Active" | "Done">("All");
  const [newAgentName, setNewAgentName] = useState("");
  const [newAgentRole, setNewAgentRole] = useState("Coder");
  const [confirmKill, setConfirmKill] = useState<string | null>(null);
  const [termLines, setTermLines] = useState<string[]>(["KIRO OS Terminal — type `help`"]);
  const [termInput, setTermInput] = useState("");
  const [termHist, setTermHist] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [terminalVisibleLines, setTerminalVisibleLines] = useState(0);
  const [wlName, setWlName] = useState("");
  const [wlEmail, setWlEmail] = useState("");
  const [wlUse, setWlUse] = useState("Developer");
  const [wlError, setWlError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<string | null>(null);
  const [wlSuccess, setWlSuccess] = useState<string | null>(null);
  const [wlSaving, setWlSaving] = useState(false);
  const termRef = useRef<HTMLDivElement>(null);
  const landingTermRef = useRef<HTMLDivElement>(null);

  useEffect(() => { const t = setInterval(() => { setClock(new Date()); setTick(v => v + 1); }, 1000); return () => clearInterval(t); }, []);
  useEffect(() => { termRef.current?.scrollTo({ top: termRef.current.scrollHeight }); }, [termLines]);

  // Boot sequence
  useEffect(() => {
    if (stage !== "boot") return;
    if (bootIdx < BOOT_LINES.length) {
      const t = setTimeout(() => setBootIdx(v => v + 1), 520);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => { setProgress(100); setBootDone(true); }, 350);
    return () => clearTimeout(t);
  }, [stage, bootIdx]);
  useEffect(() => {
    if (stage !== "boot") return;
    const target = Math.min(100, Math.round((bootIdx / BOOT_LINES.length) * 100));
    const t = setInterval(() => setProgress(p => p >= target ? p : Math.min(target, p + 2)), 28);
    return () => clearInterval(t);
  }, [stage, bootIdx]);
  useEffect(() => {
    if (!bootDone) return;
    const t = setTimeout(() => setStage("landing"), 900);
    return () => clearTimeout(t);
  }, [bootDone]);

  const loadAll = useCallback(async () => {
    try {
      const kinds = ["projects", "agents", "files", "ledger", "history", "notes", "tasks", "folders"];
      const ids: Record<string, string> = {};
      for (const k of kinds) {
        const rec = await listKind(k);
        if (rec) { ids[k] = rec.id; const d = rec.value.data;
          if (k === "projects" && Array.isArray(d) && d.length) setProjects(d);
          if (k === "agents" && Array.isArray(d) && d.length) setAgents(d);
          if (k === "files" && Array.isArray(d) && d.length) setFiles(d);
          if (k === "ledger" && Array.isArray(d) && d.length) setLedger(d);
          if (k === "history" && Array.isArray(d)) setHistory(d);
          if (k === "notes" && Array.isArray(d) && d.length) setNotes(d);
          if (k === "tasks" && Array.isArray(d)) setTasks(d);
          if (k === "folders" && Array.isArray(d) && d.length) setFolders(d);
        }
      }
      setRecordIds(ids); setPersistNote(null);
      const wl = await listAllKind("waitlist-entry");
      setWaitlist(wl.map((r: ApiRecord) => r.value.data).filter(Boolean).sort((a: WaitEntry, b: WaitEntry) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    } catch { setPersistNote("Records API unavailable — changes stay in this session only."); }
  }, []);
  useEffect(() => { loadAll(); }, [loadAll]);

  const persist = useCallback(async (kind: string, data: any) => {
    try { const rec = await saveKind(kind, data, recordIds[kind]); if (rec?.id) setRecordIds(prev => ({ ...prev, [kind]: rec.id })); setPersistNote(null); }
    catch (e: any) { setPersistNote(e?.message || "Could not save — changes stay in this session."); }
  }, [recordIds]);

  const addLedger = useCallback(async (action: string, detail: string, currentLedger: LedgerEntry[]) => {
    const prev = currentLedger[currentLedger.length - 1];
    const seq = prev ? prev.seq + 1 : 0; const timestamp = nowISO(); const prevHash = prev ? prev.hash : "0";
    const hash = await sha256Hex(`${prevHash}|${seq}|${action}|KIRO OS|${timestamp}|${detail}`);
    const entry: LedgerEntry = { seq, timestamp, action, actor: "KIRO OS", hash, prevHash, detail };
    const next = [...currentLedger, entry]; setLedger(next); persist("ledger", next); return entry;
  }, [persist]);

  const selectedFile = files.find(f => f.id === selectedFileId) || files[0];
  const selectedNote = notes.find(n => n.id === selectedNoteId) || notes[0];
  useEffect(() => { if (selectedFile) { setEditorContent(selectedFile.content); setRenameName(selectedFile.name); } }, [selectedFileId]); // eslint-disable-line
  useEffect(() => {
    const el = landingTermRef.current; if (!el || stage !== "landing") return;
    const ob = new IntersectionObserver(es => { if (es[0].isIntersecting) { setTerminalVisibleLines(0); const iv = setInterval(() => setTerminalVisibleLines(v => { if (v >= BOOT_TERMINAL_LINES.length) { clearInterval(iv); return v; } return v + 1; }), 320); ob.disconnect(); } }, { threshold: .3 });
    ob.observe(el); return () => ob.disconnect();
  }, [stage]);

  const enterWorkspace = () => { setStage("workspace"); setTab("Desktop"); window.scrollTo({ top: 0 }); };
  const replayBoot = () => { setBootIdx(0); setProgress(0); setBootDone(false); setStage("boot"); };

  // Terminal
  const runCommand = useCallback(async (raw: string): Promise<string[] | "clear"> => {
    const input = raw.trim(); if (!input) return [];
    const parts = input.split(/\s+/); const cmd = parts[0];
    if (cmd === "clear") return "clear";
    if (cmd === "help") return ["Commands:", "  help • ls • pwd • echo <text> • clear", "  kiro status • kiro agents • kiro boot", "  open <app>  — Desktop, Terminal, Files, Notes, Tasks, Agents, Evidence"];
    if (cmd === "ls") return ["Files:", ...files.map(f => `  ${f.folder}/${f.name}`), "Notes:", ...notes.map(n => `  ${n.title}`)];
    if (cmd === "pwd") return ["/kiro-os"];
    if (cmd === "echo") return [parts.slice(1).join(" ")];
    if (input === "kiro status") return ["KIRO OS status:", `  Agents ${agents.length} • Files ${files.length} • Notes ${notes.length} • Tasks ${tasks.filter(t => !t.done).length} active`, `  Evidence ${ledger.length} entries • Ledger hash ${ledger[ledger.length - 1]?.hash.slice(0, 12) || "—"}`];
    if (input === "kiro agents") return ["KIRO Crew:", ...agents.map(a => `  PID ${a.pid} ${a.name} (${a.role}) — ${a.status}`)];
    if (input === "kiro boot") return ["Boot already complete. Use Replay Boot on the landing page to run the opening again."];
    if (cmd === "open") {
      const target = parts[1]?.toLowerCase();
      const found = TABS.find(t => t.toLowerCase() === target);
      if (found) { setTab(found); return [`Opening ${found}…`]; }
      return [`No app: ${parts[1]} — try open Files`];
    }
    return [`Unknown command: ${input} — type help`];
  }, [files, notes, agents, ledger]);
  const submitTerm = async () => {
    const input = termInput; if (!input.trim()) return;
    setTermHist(h => [input, ...h]); setHistIdx(-1); setTermInput("");
    const out = await runCommand(input);
    if (out === "clear") setTermLines([]); else { setTermLines(prev => [...prev, `$ ${input}`, ...out]); await addLedger("TERMINAL_COMMAND", input, ledger); }
  };

  // Files
  const saveFile = async () => {
    if (!selectedFile) return;
    const h = await sha256Hex(editorContent);
    const next = files.map(f => f.id === selectedFile.id ? { ...f, content: editorContent, name: renameName.trim() || f.name, updatedAt: nowISO() } : f);
    setFiles(next); persist("files", next); await addLedger("FILE_SAVE", `Saved ${selectedFile.folder}/${renameName} SHA-256 ${h.slice(0, 12)}`, ledger);
  };
  const createFile = async () => {
    if (!newFileName.trim()) return;
    const f: FileItem = { id: `f-${Date.now()}`, name: newFileName.trim(), folder: fileFolder, content: "", updatedAt: nowISO() };
    const next = [...files, f]; setFiles(next); persist("files", next); setSelectedFileId(f.id); setNewFileName("");
    await addLedger("FILE_CREATE", `Created ${f.folder}/${f.name}`, ledger);
  };
  const createFolder = async () => {
    const name = newFolderName.trim(); if (!name) return;
    const folder = name.startsWith("/") ? name : `/${name}`;
    if (folders.includes(folder)) return;
    const next = [...folders, folder]; setFolders(next); persist("folders", next); setFileFolder(folder); setNewFolderName("");
    await addLedger("FOLDER_CREATE", `Created folder ${folder}`, ledger);
  };
  const deleteFile = async () => {
    if (!selectedFile) return;
    const next = files.filter(f => f.id !== selectedFile.id); setFiles(next); persist("files", next);
    await addLedger("FILE_DELETE", `Deleted ${selectedFile.folder}/${selectedFile.name}`, ledger);
  };

  // Notes
  const createNote = async () => {
    const n: Note = { id: `n-${Date.now()}`, title: "Untitled note", content: "", updatedAt: nowISO() };
    const next = [...notes, n]; setNotes(next); persist("notes", next); setSelectedNoteId(n.id);
    await addLedger("NOTE_CREATE", `Created note ${n.title}`, ledger);
  };
  const saveNote = async (patch: Partial<Note>) => {
    if (!selectedNote) return;
    const next = notes.map(n => n.id === selectedNote.id ? { ...n, ...patch, updatedAt: nowISO() } : n);
    setNotes(next); persist("notes", next);
  };
  const deleteNote = async () => {
    if (!selectedNote) return;
    const next = notes.filter(n => n.id !== selectedNote.id); setNotes(next); persist("notes", next);
    await addLedger("NOTE_DELETE", `Deleted note ${selectedNote.title}`, ledger);
  };

  // Tasks
  const addTask = async () => {
    if (!newTask.trim()) return;
    const t: Task = { id: `t-${Date.now()}`, title: newTask.trim(), done: false, createdAt: nowISO() };
    const next = [...tasks, t]; setTasks(next); persist("tasks", next); setNewTask("");
    await addLedger("TASK_ADD", `Added task ${t.title}`, ledger);
  };
  const toggleTask = async (t: Task) => {
    const next = tasks.map(x => x.id === t.id ? { ...x, done: !x.done } : x); setTasks(next); persist("tasks", next);
    await addLedger("TASK_TOGGLE", `${t.title} ${!t.done ? "done" : "reopened"}`, ledger);
  };
  const deleteTask = async (t: Task) => {
    const next = tasks.filter(x => x.id !== t.id); setTasks(next); persist("tasks", next);
    await addLedger("TASK_DELETE", `Deleted task ${t.title}`, ledger);
  };

  // Agents
  const spawnAgent = async () => {
    if (!newAgentName.trim()) return;
    const a: Agent = { id: `a-${Date.now()}`, pid: 200 + agents.length + Math.floor(Math.random() * 50), name: newAgentName.trim(), role: newAgentRole, model: "Kiro Auto", task: "New task", status: "Running", startedAt: nowISO() };
    const next = [...agents, a]; setAgents(next); persist("agents", next); setNewAgentName("");
    await addLedger("AGENT_SPAWN", `Spawned ${a.name} (${a.role}) PID ${a.pid}`, ledger);
  };
  const toggleAgent = async (a: Agent) => {
    const next = agents.map(x => x.id === a.id ? { ...x, status: x.status === "Running" ? "Paused" as const : "Running" as const } : x); setAgents(next); persist("agents", next);
    await addLedger("AGENT_TOGGLE", `${a.name} ${a.status === "Running" ? "paused" : "resumed"}`, ledger);
  };
  const killAgent = async (a: Agent) => {
    const next = agents.filter(x => x.id !== a.id); setAgents(next); persist("agents", next); setConfirmKill(null);
    await addLedger("AGENT_KILL", `Killed ${a.name} PID ${a.pid}`, ledger);
  };
  const snapshot = async () => { await addLedger("SNAPSHOT", `Snapshot — ${files.length} files • ${notes.length} notes • ${tasks.length} tasks • ${agents.length} agents`, ledger); };
  const verifyChain = async () => {
    let valid = true;
    for (let i = 1; i < ledger.length; i++) {
      const prev = ledger[i - 1]; const cur = ledger[i];
      const expected = await sha256Hex(`${prev.hash}|${cur.seq}|${cur.action}|${cur.actor}|${cur.timestamp}|${cur.detail}`);
      if (expected !== cur.hash || cur.prevHash !== prev.hash) { valid = false; break; }
    }
    setVerifyResult(valid ? "Chain Valid — hashes recomputed with SHA-256" : "Chain Invalid — mismatch found");
  };

  // Waitlist
  const submitWaitlist = async (e: React.FormEvent) => {
    e.preventDefault(); setWlError(null); setWlSuccess(null);
    const name = wlName.trim(); const email = wlEmail.trim();
    if (!name) { setWlError("Enter your name."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setWlError("Enter a valid email address."); return; }
    setWlSaving(true);
    const entry: WaitEntry = { name, email, useCase: wlUse, createdAt: nowISO() };
    try {
      const value = { kind: "waitlist-entry", data: entry, saved_at: entry.createdAt };
      await api("records.create", { collection: "kiro-os-v3", value, idempotency_key: `waitlist-${email.toLowerCase()}-${entry.createdAt}` });
      setWaitlist(prev => [entry, ...prev]); setWlSuccess(`Welcome aboard, ${name.split(" ")[0]}. You are on the list.`);
      setWlName(""); setWlEmail("");
    } catch (err: any) { setWlError(err?.message || "Could not save — please try again."); }
    setWlSaving(false);
  };

  const filteredTasks = tasks.filter(t => taskFilter === "All" ? true : taskFilter === "Active" ? !t.done : t.done);
  const filteredNotes = notes.filter(n => (n.title + n.content).toLowerCase().includes(noteSearch.toLowerCase()));
  const firstName = (n: string) => n.trim().split(/\s+/)[0];

  if (stage === "boot") {
    return (
      <Shell>
        <div className="fixed inset-0 bg-[#030305] flex flex-col items-center justify-center px-5 text-center overflow-y-auto pt-[max(1rem,var(--safe-area-inset-top))]">
          <div className="w-full max-w-[720px] py-10">
            <p className="text-[11px] tracking-[0.4em] text-[var(--muted)]">KIRO OS v3.0</p>
            <h1 className="text-[clamp(3rem,12vw,6.5rem)] font-bold leading-none tracking-tight mt-3">KIRO <span className="grad">OS</span></h1>
            <p className="text-[clamp(1rem,3vw,1.35rem)] text-[#e0e0e0] mt-3">The Future of Workspace</p>
            <div className="mt-10 text-left bg-[#0a0a0f]/80 border border-[var(--line)] rounded-xl p-4 sm:p-5 min-h-[210px] mono text-[13px] leading-7">
              {BOOT_LINES.slice(0, bootIdx).map((l, i) => <div key={i} className="text-[#e0e0e0]"><span className="text-[var(--accent)]">✓</span> {l}</div>)}
              {bootIdx < BOOT_LINES.length && <div className="text-[var(--accent)]">▍ <span className="text-[var(--muted)]">{BOOT_LINES[bootIdx]}</span></div>}
            </div>
            <div className="mt-5">
              <div className="flex justify-between text-[12px] text-[var(--muted)] mono"><span>BOOTING GRAPHICAL WORKSPACE</span><span>{progress}%</span></div>
              <div className="h-2 bg-white/10 rounded-full mt-2 overflow-hidden"><div className="h-full bg-gradient-to-r from-[#00f0ff] via-[#7000ff] to-[#ff0055] transition-all" style={{ width: `${progress}%` }} /></div>
            </div>
            <div className="flex flex-wrap justify-center gap-3 mt-6">
              <button className="btn" onClick={() => setStage("landing")}>Skip</button>
              {bootDone && <button className="btn btn-primary pulse-glow" onClick={() => setStage("landing")}>Enter Landing →</button>}
            </div>
          </div>
        </div>
      </Shell>
    );
  }

  if (stage === "landing") {
    return (
      <Shell>
        <Particles paused={false} />
        <div className="relative">
          <header data-safe-area-sticky-top style={{ top: "var(--safe-area-inset-top)" }} className="sticky z-30 bg-[#030305]/80 backdrop-blur border-b border-[var(--line)]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-[64px] flex items-center gap-4">
              <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="font-bold text-[18px] tracking-tight">KIRO <span className="grad">OS</span></button>
              <nav className="hidden md:flex gap-6 text-[13px] text-[var(--muted)] ml-4">
                <a href="#features" onClick={e => { e.preventDefault(); document.getElementById("features")?.scrollIntoView({ behavior: "smooth" }); }}>Features</a>
                <a href="#future" onClick={e => { e.preventDefault(); document.getElementById("future")?.scrollIntoView({ behavior: "smooth" }); }}>Future</a>
                <a href="#workspace" onClick={e => { e.preventDefault(); document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" }); }}>Workspace</a>
                <a href="#waitlist" onClick={e => { e.preventDefault(); document.getElementById("waitlist")?.scrollIntoView({ behavior: "smooth" }); }}>Waitlist</a>
              </nav>
              <div className="ml-auto flex gap-2">
                <button className="btn !py-2 !px-3 sm:!px-4 text-[12px]" onClick={() => { document.getElementById("waitlist")?.scrollIntoView({ behavior: "smooth" }); }}>Join Waitlist</button>
                <button className="btn btn-primary !py-2 !px-3 sm:!px-4 text-[12px]" onClick={enterWorkspace}>Launch OS →</button>
              </div>
            </div>
          </header>

          <main className="max-w-[1200px] mx-auto px-4 sm:px-6 pb-16 relative z-10">
            {/* HERO */}
            <section className="text-center pt-14 sm:pt-24 pb-10">
              <span className="chip !text-[11px] tracking-widest">✦ KIRO OS v3.0 — AGENTIC WORKSPACE</span>
              <h1 className="text-[clamp(2.4rem,7vw,5rem)] font-bold leading-[1.02] tracking-tight mt-5">KIRO OS — The<br /><span className="grad">Future of Workspace</span></h1>
              <p className="text-[clamp(1rem,2.5vw,1.2rem)] text-[var(--muted)] max-w-[640px] mx-auto mt-5 leading-relaxed">Agents as native OS processes. Evidence for every action. A runtime that boots in 0.23 seconds — in your browser.</p>
              <div className="flex flex-wrap justify-center gap-3 mt-7">
                <button className="btn btn-primary !px-7 !py-3.5 !text-[15px]" onClick={enterWorkspace}>Enter the Workspace →</button>
                <button className="btn !px-7 !py-3.5 !text-[15px]" onClick={replayBoot}>↺ Replay Boot</button>
              </div>
              <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-[12px] text-[var(--muted)] mt-6 mono"><span>✓ 0.23s boot</span><span>✓ 4 agents</span><span>✓ Hash-chained evidence</span></div>
            </section>

            {/* BOOT TERMINAL */}
            <Reveal>
              <section id="workspace" className="card glow p-4 sm:p-5 max-w-[860px] mx-auto">
                <div className="flex items-center gap-2"><span className="dot bg-[#ff5f57]" /><span className="dot bg-[#febc2e]" /><span className="dot bg-[#28c840]" /><span className="mono text-[12px] text-[var(--muted)] ml-2">kiro-os — boot terminal</span><button className="btn !py-1 !px-2.5 !text-[11px] ml-auto" onClick={() => { setTerminalVisibleLines(0); const iv = setInterval(() => setTerminalVisibleLines(v => { if (v >= BOOT_TERMINAL_LINES.length) { clearInterval(iv); return v; } return v + 1; }), 220); }}>Replay</button></div>
                <div ref={landingTermRef} className="mono text-[13px] leading-7 mt-4 min-h-[230px] bg-black/40 rounded-xl p-4 [overflow-wrap:anywhere]">
                  {BOOT_TERMINAL_LINES.slice(0, Math.max(1, terminalVisibleLines)).map((l, i) => <div key={i} className={l.startsWith("✓") ? "text-[#00e5a0]" : l.startsWith("→") ? "text-[var(--accent)]" : "text-[#e0e0e0]"}>{l}</div>)}
                  <span className="cursor-blink text-[var(--accent)]">▍</span>
                </div>
              </section>
            </Reveal>

            {/* FEATURES */}
            <section id="features" className="pt-20">
              <Reveal><h2 className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold text-center">Built like an OS.<br />Feels like the future.</h2><p className="text-center text-[var(--muted)] mt-3 max-w-[560px] mx-auto">Six systems, one workspace. Every action is executed, gated and proven.</p></Reveal>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">
                {FEATURES.map((f, i) => <Reveal key={f.title} className={`feature-card card p-5`}><div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#7000ff]/25 flex items-center justify-center text-[var(--accent)]"><f.icon size={22} /></div><p className="text-[10px] tracking-[0.18em] text-[var(--muted)] mt-4">{f.tag}</p><h3 className="font-bold text-[19px] mt-1">{f.title}</h3><p className="text-[13.5px] text-[var(--muted)] leading-relaxed mt-2">{f.desc}</p></Reveal>)}
              </div>
            </section>

            {/* FUTURE */}
            <section id="future" className="pt-20">
              <Reveal><h2 className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold">This is the <span className="grad">Future of Workspace</span></h2><p className="text-[var(--muted)] mt-3 max-w-[560px]">Not a better chat window. A workspace that acts, remembers and proves its work.</p></Reveal>
              <div className="grid md:grid-cols-2 gap-3 mt-7">
                {FUTURE.map(f => <Reveal key={f.title}><button onClick={enterWorkspace} className="future-item w-full text-left card p-5 flex gap-4 items-start"><span className="w-10 h-10 shrink-0 rounded-xl bg-white/5 flex items-center justify-center text-[var(--accent)]"><f.icon size={20} /></span><span><span className="font-bold block">{f.title}</span><span className="text-[13px] text-[var(--muted)] leading-relaxed block mt-1">{f.desc}</span></span><ChevronRight size={18} className="ml-auto shrink-0 text-[var(--muted)]" /></button></Reveal>)}
              </div>
              <div className="text-center mt-8"><button className="btn btn-primary !px-7 !py-3" onClick={enterWorkspace}>Enter the Workspace →</button></div>
            </section>

            {/* WAITLIST */}
            <section id="waitlist" className="pt-20">
              <Reveal>
                <div className="card glow p-5 sm:p-8 grid lg:grid-cols-[1fr_380px] gap-8">
                  <div>
                    <h2 className="text-[clamp(1.7rem,4vw,2.3rem)] font-bold">Join the waitlist</h2>
                    <p className="text-[var(--muted)] mt-2 leading-relaxed">Be first into the agentic workspace. Tell us who you are and how you will use it.</p>
                    <form onSubmit={submitWaitlist} className="mt-6 space-y-3">
                      <label className="block text-[13px]">Name<input className="input mt-1" value={wlName} onChange={e => setWlName(e.target.value)} placeholder="Ada Lovelace" autoComplete="name" /></label>
                      <label className="block text-[13px]">Email<input className="input mt-1" value={wlEmail} onChange={e => setWlEmail(e.target.value)} placeholder="ada@example.com" autoComplete="email" inputMode="email" /></label>
                      <label className="block text-[13px]">Use case<select className="input mt-1" value={wlUse} onChange={e => setWlUse(e.target.value)}>{["Developer", "Creator", "Team", "Research"].map(u => <option key={u}>{u}</option>)}</select></label>
                      {wlError && <p className="text-[13px] text-[#ff6b6b]">{wlError}</p>}
                      {wlSuccess && <p className="text-[13px] text-[#00e5a0]">{wlSuccess}</p>}
                      <button className="btn btn-primary w-full !py-3" disabled={wlSaving}>{wlSaving ? "Joining…" : "Join Waitlist →"}</button>
                    </form>
                    {persistNote && <p className="text-[12px] text-[var(--amber)] mt-3">{persistNote}</p>}
                  </div>
                  <div>
                    <div className="bg-black/30 border border-[var(--line)] rounded-2xl p-5"><p className="text-[12px] text-[var(--muted)]">LIVE WAITLIST</p><p className="text-[clamp(2rem,5vw,2.8rem)] font-bold leading-none mt-2">{waitlist.length}<span className="text-[16px] text-[var(--muted)]"> joined</span></p></div>
                    <h3 className="font-bold mt-5 text-[15px]">Recent joiners</h3>
                    {waitlist.length === 0 ? <p className="text-[13px] text-[var(--muted)] mt-2">No joiners yet — be the first.</p> : <ul className="mt-3 space-y-2">{waitlist.slice(0, 6).map((w, i) => <li key={i} className="flex justify-between gap-2 bg-black/20 border border-[var(--line)] rounded-xl px-3 py-2.5 text-[13px]"><span className="[overflow-wrap:anywhere]">{firstName(w.name)}</span><span className="chip shrink-0">{w.useCase}</span></li>)}</ul>}
                  </div>
                </div>
              </Reveal>
            </section>

            <footer className="border-t border-[var(--line)] mt-20 pt-8 flex flex-wrap gap-4 justify-between text-[13px] text-[var(--muted)]">
              <span className="font-bold text-[var(--text)]">KIRO <span className="grad">OS</span></span>
              <span className="flex gap-5"><button onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })}>Features</button><button onClick={() => document.getElementById("future")?.scrollIntoView({ behavior: "smooth" })}>Future</button><button onClick={() => document.getElementById("waitlist")?.scrollIntoView({ behavior: "smooth" })}>Waitlist</button></span>
              <span>Built for the agentic era</span>
            </footer>
          </main>
        </div>
      </Shell>
    );
  }

  // WORKSPACE
  return (
    <Shell>
      <Particles paused={true} />
      <header data-safe-area-sticky-top style={{ top: "var(--safe-area-inset-top)" }} className="sticky z-30 bg-[#0a0a0f]/95 backdrop-blur border-b border-[var(--line)]">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-5 h-[58px] flex items-center gap-3">
          <span className="font-bold">KIRO <span className="grad">OS</span></span>
          <div className="hidden md:flex items-center gap-2 bg-black/30 border border-[var(--line)] rounded-full px-3 py-1.5 flex-1 max-w-[300px]"><Search size={14} className="text-[var(--muted)]" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search files, notes, tasks…" className="bg-transparent outline-none text-[13px] w-full min-w-0" /></div>
          <span className="hidden lg:flex items-center gap-1.5 text-[12px] text-[#00e5a0]"><span className="w-2 h-2 rounded-full bg-[#00e5a0] inline-block" /> All Systems OK</span>
          <span className="hidden sm:flex items-center gap-1 text-[12px] mono"><Clock size={13} /> {clock.toLocaleTimeString()}</span>
          <button className="btn !py-1.5 !px-3 !text-[12px] ml-auto" onClick={() => setStage("landing")}>← Back to Landing</button>
        </div>
        <div className="max-w-[1400px] mx-auto px-3 sm:px-5 pb-2 flex gap-1 overflow-x-auto">
          {TABS.map(t => <button key={t} onClick={() => setTab(t)} className={`shrink-0 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold ${tab === t ? "bg-gradient-to-r from-[#00f0ff] to-[#7000ff] text-black" : "text-[var(--muted)] hover:text-white"}`}>{t}</button>)}
        </div>
      </header>
      {persistNote && <div className="max-w-[1400px] mx-auto px-3 sm:px-5 mt-2"><div className="text-[12px] bg-[#2a1a08] border border-[var(--amber)] rounded-lg px-3 py-2">{persistNote}</div></div>}
      <main className="max-w-[1400px] mx-auto px-3 sm:px-5 py-5 pb-24 relative z-10">
        <h1 className="text-[clamp(1.4rem,3.5vw,2rem)] font-bold">{tab}</h1>
        {tab === "Desktop" && (
          <section className="mt-4 space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[["Projects", projects.length], ["Agents Running", agents.filter(a => a.status === "Running").length], ["Evidence Entries", ledger.length], ["Tasks Active", tasks.filter(t => !t.done).length]].map(([l, v]) => <div key={l as string} className="card p-4"><p className="text-[12px] text-[var(--muted)]">{l}</p><p className="text-[clamp(1.5rem,4vw,2rem)] font-bold leading-none mt-1">{v as number}</p></div>)}
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {projects.map(p => <article key={p.id} className="card p-4"><span className="chip">{p.template}</span><h2 className="font-bold mt-2 [overflow-wrap:anywhere]">{p.name}</h2><p className="text-[12px] text-[var(--muted)]">Last boot {p.lastBootMs}ms • {fmtTime(p.createdAt)}</p><button className="btn btn-primary !py-1.5 mt-3" onClick={() => setTab("Terminal")}>Open Terminal</button></article>)}
            </div>
            <div className="card p-4 flex flex-wrap gap-2"><span className="text-[13px] text-[var(--muted)] self-center">Quick open:</span>{TABS.filter(t => t !== "Desktop").map(t => <button key={t} className="btn !py-1.5" onClick={() => setTab(t)}>{t}</button>)}</div>
          </section>
        )}
        {tab === "Terminal" && (
          <section className="mt-4">
            <div ref={termRef} className="card p-4 bg-black/50 min-h-[340px] max-h-[520px] overflow-y-auto mono text-[12.5px] leading-6">{termLines.map((l, i) => <div key={i} className="[overflow-wrap:anywhere]">{l}</div>)}</div>
            <div className="flex gap-2 mt-3"><span className="self-center text-[var(--accent)] mono">$</span><input className="input" value={termInput} onChange={e => setTermInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void submitTerm(); if (e.key === "ArrowUp") { e.preventDefault(); const next = Math.min(histIdx + 1, termHist.length - 1); if (termHist[next]) { setHistIdx(next); setTermInput(termHist[next]); } } if (e.key === "ArrowDown") { setHistIdx(-1); setTermInput(""); } }} placeholder="help • ls • pwd • echo • kiro status • kiro agents • open Files" aria-label="Terminal input" /><button className="btn btn-primary" onClick={() => void submitTerm()}>Run</button></div>
            <p className="text-[12px] text-[var(--muted)] mt-2">ArrowUp recalls history. Commands are saved to Evidence.</p>
            <div className="card p-4 mt-4"><h2 className="font-bold text-[14px]">History</h2><ul className="mt-2 space-y-1">{history.map((h, i) => <li key={i} className="text-[13px] text-[var(--accent)] [overflow-wrap:anywhere]">{h}</li>)}</ul></div>
          </section>
        )}
        {tab === "Files" && (
          <section className="mt-4 grid lg:grid-cols-[260px_1fr] gap-3">
            <div className="card p-3 h-fit"><p className="font-semibold text-[13px] px-1 pb-2">Folders</p>{folders.map(f => <button key={f} onClick={() => setFileFolder(f)} className={`w-full text-left px-2 py-2 rounded-lg text-[13px] ${fileFolder === f ? "bg-[#232635]" : "hover:bg-white/5"}`}>📁 {f} <span className="text-[var(--muted)]">({files.filter(x => x.folder === f).length})</span></button>)}<div className="mt-3 border-t border-[var(--line)] pt-3 flex gap-2"><input className="input !py-2" placeholder="New folder" value={newFolderName} onChange={e => setNewFolderName(e.target.value)} /><button className="btn !py-2" onClick={() => void createFolder()}><Plus size={15} /></button></div></div>
            <div className="card p-4">
              <div className="flex flex-wrap gap-2"><input className="input !w-[180px]" placeholder="New file name" value={newFileName} onChange={e => setNewFileName(e.target.value)} /><button className="btn" onClick={() => void createFile()}>New File</button><span className="text-[12px] text-[var(--muted)] self-center">in {fileFolder}</span></div>
              <div className="flex flex-wrap gap-2 mt-3">{files.filter(f => f.folder === fileFolder).map(f => <button key={f.id} onClick={() => setSelectedFileId(f.id)} className={`btn !rounded-xl ${selectedFileId === f.id ? "!border-[var(--accent)]" : ""}`}>{f.name}</button>)}</div>
              {selectedFile ? <><div className="flex items-center gap-2 mt-4 flex-wrap"><input className="input !w-[240px]" value={renameName} onChange={e => setRenameName(e.target.value)} aria-label="Rename file" /><p className="text-[12px] text-[var(--muted)]">Updated {fmtTime(selectedFile.updatedAt)}</p></div><textarea className="input mt-2 !min-h-[220px] !leading-relaxed mono" value={editorContent} onChange={e => setEditorContent(e.target.value)} /><div className="flex gap-2 mt-3 flex-wrap"><button className="btn btn-primary" onClick={() => void saveFile()}>Save</button><button className="btn" onClick={() => downloadFile(selectedFile.name, editorContent, "text/plain")}><Download size={14} className="inline" /> Download</button><button className="btn !text-[var(--fail)]" onClick={() => void deleteFile()}><Trash2 size={14} className="inline" /> Delete</button></div></> : <p className="text-[13px] text-[var(--muted)] mt-4">No file in this folder.</p>}
            </div>
          </section>
        )}
        {tab === "Notes" && (
          <section className="mt-4 grid lg:grid-cols-[280px_1fr] gap-3">
            <div className="card p-3 h-fit"><div className="flex gap-2"><input className="input" placeholder="Search notes…" value={noteSearch} onChange={e => setNoteSearch(e.target.value)} /><button className="btn" onClick={() => void createNote()}><Plus size={15} /></button></div>{filteredNotes.map(n => <button key={n.id} onClick={() => setSelectedNoteId(n.id)} className={`w-full text-left p-3 rounded-xl mt-2 ${selectedNoteId === n.id ? "bg-[#232635]" : "hover:bg-white/5"}`}><span className="font-semibold text-[13px] block [overflow-wrap:anywhere]">{n.title || "Untitled"}</span><span className="text-[12px] text-[var(--muted)]">{fmtTime(n.updatedAt)}</span></button>)}{filteredNotes.length === 0 && <p className="text-[13px] text-[var(--muted)] mt-3">No notes match.</p>}</div>
            <div className="card p-4">{selectedNote ? <><input className="input !text-[17px] !font-bold" value={selectedNote.title} onChange={e => void saveNote({ title: e.target.value })} aria-label="Note title" /><textarea className="input mt-3 !min-h-[260px] !leading-relaxed" value={selectedNote.content} onChange={e => void saveNote({ content: e.target.value })} placeholder="Write…" /><div className="flex gap-2 mt-3"><button className="btn btn-primary" onClick={() => void saveNote({})}>Save</button><button className="btn !text-[var(--fail)]" onClick={() => void deleteNote()}>Delete</button></div></> : <p className="text-[13px] text-[var(--muted)]">Create a note.</p>}</div>
          </section>
        )}
        {tab === "Tasks" && (
          <section className="mt-4 max-w-[720px] space-y-3">
            <div className="card p-4 flex gap-2"><input className="input" placeholder="Add a task…" value={newTask} onChange={e => setNewTask(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void addTask(); }} /><button className="btn btn-primary" onClick={() => void addTask()}>Add</button></div>
            <div className="flex gap-2">{(["All", "Active", "Done"] as const).map(f => <button key={f} onClick={() => setTaskFilter(f)} className={`btn !py-1.5 ${taskFilter === f ? "!border-[var(--accent)]" : ""}`}>{f} ({f === "All" ? tasks.length : f === "Active" ? tasks.filter(t => !t.done).length : tasks.filter(t => t.done).length})</button>)}</div>
            {filteredTasks.map(t => <div key={t.id} className="card p-4 flex items-center gap-3"><button onClick={() => void toggleTask(t)} aria-label={t.done ? "Mark active" : "Mark done"} className={`w-6 h-6 shrink-0 rounded-md border flex items-center justify-center ${t.done ? "bg-[var(--accent)] border-[var(--accent)] text-black" : "border-[var(--line)]"}`}>{t.done && <Check size={15} />}</button><span className={`flex-1 [overflow-wrap:anywhere] ${t.done ? "line-through text-[var(--muted)]" : ""}`}>{t.title}</span><button className="btn !py-1 !text-[var(--fail)]" onClick={() => void deleteTask(t)}><Trash2 size={14} /></button></div>)}
            {filteredTasks.length === 0 && <p className="text-[13px] text-[var(--muted)]">No tasks in this filter.</p>}
          </section>
        )}
        {tab === "Agents" && (
          <section className="mt-4 space-y-3">
            <div className="card p-4 flex flex-col sm:flex-row gap-2"><input className="input" placeholder="Agent name" value={newAgentName} onChange={e => setNewAgentName(e.target.value)} /><select className="input" value={newAgentRole} onChange={e => setNewAgentRole(e.target.value)}>{["Researcher", "Coder", "Reviewer", "Planner"].map(r => <option key={r}>{r}</option>)}</select><button className="btn btn-primary whitespace-nowrap" onClick={() => void spawnAgent()}><Plus size={15} className="inline" /> Spawn Agent</button></div>
            <div className="grid sm:grid-cols-2 gap-3">{agents.map(a => { const cpu = Math.round(4 + ((performance.now() + a.pid * 137) % 28)); const mem = Math.round(18 + ((a.pid * 29 + tick) % 42)); return <article key={a.id} className="card p-4"><div className="flex justify-between gap-2"><div><p className="font-bold [overflow-wrap:anywhere]">{a.name}</p><p className="text-[12px] text-[var(--muted)] mono">PID {a.pid} • {a.role} • {a.model}</p></div><span className={`chip ${a.status === "Running" ? "!text-[var(--success)]" : "!text-[var(--amber)]"}`}>{a.status}</span></div><p className="text-[13px] mt-2 [overflow-wrap:anywhere]">Task: {a.task}</p><div className="mt-3 space-y-2 text-[12px]"><div><div className="flex justify-between"><span>CPU</span><span>{cpu}%</span></div><div className="h-1.5 bg-white/10 rounded-full mt-1"><div className="h-full bg-[#00f0ff] rounded-full" style={{ width: `${cpu}%` }} /></div></div><div><div className="flex justify-between"><span>Memory</span><span>{mem}%</span></div><div className="h-1.5 bg-white/10 rounded-full mt-1"><div className="h-full bg-[#7000ff] rounded-full" style={{ width: `${mem}%` }} /></div></div></div><div className="flex gap-2 mt-3 flex-wrap"><button className="btn !py-1.5" onClick={() => void toggleAgent(a)}>{a.status === "Running" ? <><Pause size={13} className="inline" /> Pause</> : <><Play size={13} className="inline" /> Resume</>}</button><button className="btn !py-1.5 !text-[var(--fail)]" onClick={() => setConfirmKill(a.id)}><Power size={13} className="inline" /> Kill</button></div>{confirmKill === a.id && <div className="mt-3 bg-[#2a0f0f] border border-[var(--fail)] rounded-xl p-3 text-[13px]">Kill {a.name} (PID {a.pid})?<div className="flex gap-2 mt-2"><button className="btn !bg-[var(--fail)] !text-white" onClick={() => void killAgent(a)}>Confirm Kill</button><button className="btn" onClick={() => setConfirmKill(null)}>Cancel</button></div></div>}</article>; })}</div>
            {agents.length === 0 && <p className="text-[13px] text-[var(--muted)]">No agents running.</p>}
          </section>
        )}
        {tab === "Evidence" && (
          <section className="mt-4 space-y-3">
            <div className="flex gap-2 flex-wrap"><button className="btn btn-primary" onClick={() => void snapshot()}>Snapshot</button><button className="btn" onClick={() => void verifyChain()}>Verify Chain</button>{verifyResult && <span className="text-[13px] self-center">{verifyResult}</span>}<button className="btn" onClick={() => downloadFile("kiro-evidence.json", JSON.stringify(ledger, null, 2))}><Download size={14} className="inline" /> Export JSON</button></div>
            <div className="card p-4 overflow-x-auto"><table className="w-full text-[12.5px] min-w-[640px]"><thead><tr className="text-left text-[var(--muted)]"><th>Seq</th><th>Timestamp</th><th>Action</th><th>Hash</th></tr></thead><tbody>{[...ledger].reverse().map(e => <tr key={e.seq} className="border-t border-[var(--line)]"><td className="py-2 mono">{e.seq}</td><td>{fmtTime(e.timestamp)}</td><td className="font-medium [overflow-wrap:anywhere]">{e.action}<div className="text-[var(--muted)] font-normal">{e.detail}</div></td><td className="mono [overflow-wrap:anywhere]">{e.hash.slice(0, 16)}…</td></tr>)}</tbody></table></div>
          </section>
        )}
      </main>
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-[#0a0a0f]/95 backdrop-blur border-t border-[var(--line)] md:hidden"><div className="flex overflow-x-auto px-2 py-2 gap-1">{TABS.map(t => <button key={t} onClick={() => setTab(t)} className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] ${tab === t ? "bg-[var(--accent)] text-black" : "text-[var(--muted)]"}`}>{t}</button>)}</div></div>
    </Shell>
  );
}
