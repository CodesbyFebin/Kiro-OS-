'use client';
import Editor from '@monaco-editor/react';
export function CodeEditor() { return <section aria-label="Code editor"><h3>Editor scaffold</h3><Editor height="280px" defaultLanguage="typescript" defaultValue={'// Editor surface only. No runtime is connected.'} options={{ readOnly: true, minimap: { enabled: false } }} /></section>; }
