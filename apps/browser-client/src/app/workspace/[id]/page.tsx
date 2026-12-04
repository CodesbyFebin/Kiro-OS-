export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main style={{ padding: 32 }}><h1>Workspace: {id}</h1><p>Workspace loading and runtime connection are not implemented.</p><p>Capabilities remain unavailable until a runtime probe and harness handshake exist.</p></main>;
}
