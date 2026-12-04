export interface TaskNode { readonly id: string; readonly dependsOn: readonly string[]; readonly title: string; readonly specRef: string; }
export interface TaskGraph { readonly nodes: readonly TaskNode[]; }
export interface TaskGraphValidation { readonly valid: boolean; readonly errors: readonly string[]; readonly topologicalOrder: readonly string[]; }

export function validateTaskGraph(graph: TaskGraph): TaskGraphValidation {
  const errors: string[] = [];
  const byId = new Map<string, TaskNode>();
  for (const node of graph.nodes) {
    if (!node.id.trim()) errors.push('Task id must not be empty');
    if (byId.has(node.id)) errors.push(`Duplicate task id: ${node.id}`);
    byId.set(node.id, node);
  }
  for (const node of graph.nodes) for (const dep of node.dependsOn) if (!byId.has(dep)) errors.push(`Unknown dependency ${dep} referenced by ${node.id}`);
  const temporary = new Set<string>();
  const permanent = new Set<string>();
  const order: string[] = [];
  const visit = (id: string): void => {
    if (permanent.has(id) || !byId.has(id)) return;
    if (temporary.has(id)) { errors.push(`Cycle detected at ${id}`); return; }
    temporary.add(id);
    for (const dep of byId.get(id)?.dependsOn ?? []) visit(dep);
    temporary.delete(id); permanent.add(id); order.push(id);
  };
  for (const id of byId.keys()) visit(id);
  return { valid: errors.length === 0, errors, topologicalOrder: errors.length === 0 ? order : [] };
}
