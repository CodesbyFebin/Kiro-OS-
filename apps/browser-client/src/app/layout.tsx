import type { ReactNode } from 'react';
export const metadata = { title: 'Kiro OS — Agentic Browser Harness', description: 'Contract-first agentic work control plane.' };
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body style={{ margin: 0, background: '#0b1110', color: '#e8f0ed', fontFamily: 'Inter, system-ui, sans-serif' }}>{children}</body></html>;
}
