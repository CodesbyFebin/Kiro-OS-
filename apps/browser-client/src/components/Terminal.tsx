'use client';
import { useEffect, useRef } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
export function Terminal() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!host.current) return; const term = new XTerm({ convertEol: true, disableStdin: true, rows: 6 }); term.open(host.current); term.writeln('Terminal surface scaffold — no process is connected.'); return () => term.dispose(); }, []);
  return <section><h3>Terminal (read-only scaffold)</h3><div ref={host} /></section>;
}
