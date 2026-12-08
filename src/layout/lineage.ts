import type { AncestryTreeData, CharacterNode } from "../types";
import type { RelatedLineage } from "./types";

const COMPACT_GEN_LABELS: Record<number, string> = {
  0: "Raíz",
  1: "Padres",
  2: "Abuelos",
  3: "Bisabuelos",
};

const MOBILE_GEN_LABELS: Record<number, string> = {
  0: "Raíz · Gemelos",
  1: "Padres",
  2: "Abuelos",
  3: "Bisabuelos",
};

export function getGenerationLabel(
  depth: number,
  variant: "compact" | "mobile" = "compact"
): string {
  if (variant === "mobile") {
    return MOBILE_GEN_LABELS[depth] ?? `Generación -${depth}`;
  }
  return COMPACT_GEN_LABELS[depth] ?? `Gen -${depth}`;
}

export function isAutoExpanded(
  char: CharacterNode,
  nodes: Record<string, CharacterNode>,
  minWeight: number
): boolean {
  if (char.parents.length === 0) return false;
  if (minWeight <= 1) return true;
  if (char.weight < minWeight) return false;
  return char.parents.some((pid) => (nodes[pid]?.weight ?? 1) >= minWeight);
}

export function computeRelatedLineage(
  charId: string,
  nodes: Record<string, CharacterNode>
): RelatedLineage {
  const ancestors = new Set<string>();
  const descendants = new Set<string>();

  const upQueue = [...(nodes[charId]?.parents || [])];
  while (upQueue.length > 0) {
    const cur = upQueue.shift()!;
    if (ancestors.has(cur) || !nodes[cur]) continue;
    ancestors.add(cur);
    for (const p of nodes[cur].parents) upQueue.push(p);
  }

  const downQueue = [...(nodes[charId]?.children || [])];
  while (downQueue.length > 0) {
    const cur = downQueue.shift()!;
    if (descendants.has(cur) || !nodes[cur]) continue;
    descendants.add(cur);
    for (const c of nodes[cur].children) downQueue.push(c);
  }

  const all = new Set<string>([charId, ...ancestors, ...descendants]);
  return { selfId: charId, ancestors, descendants, all };
}

/**
 * Finds the shortest path of charIds from root parents up to `targetId`
 * (used by the mobile ladder to auto-route to search hits or tapped relatives).
 */
export function findPathToAncestor(
  targetId: string,
  treeData: AncestryTreeData
): string[] | null {
  const { nodes, rootPair } = treeData;
  if (rootPair.ids.includes(targetId)) return [];

  const rootParents = rootPair.parentIds.filter((pid) => Boolean(nodes[pid]));
  const queue: Array<{ id: string; path: string[] }> = rootParents.map(
    (pid) => ({ id: pid, path: [pid] })
  );
  const visited = new Set<string>(rootParents);

  while (queue.length > 0) {
    const { id, path } = queue.shift()!;
    if (id === targetId) return path;
    const char = nodes[id];
    if (!char) continue;
    for (const pid of char.parents) {
      if (!nodes[pid] || visited.has(pid)) continue;
      visited.add(pid);
      queue.push({ id: pid, path: [...path, pid] });
    }
  }
  return null;
}

export function searchCharacters(
  query: string,
  nodes: Record<string, CharacterNode>
): Set<string> {
  const q = query.trim().toLowerCase();
  if (!q) return new Set<string>();
  const matches = new Set<string>();
  for (const node of Object.values(nodes)) {
    const haystack =
      `${node.name} ${node.aka || ""} ${node.title || ""} ${node.roleTag || ""} ${node.groupLabel}`.toLowerCase();
    if (haystack.includes(q)) {
      matches.add(node.id);
    }
  }
  return matches;
}
