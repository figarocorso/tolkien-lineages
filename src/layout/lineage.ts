import type { AncestryTreeData, CharacterNode } from "../types";
import type { RelatedLineage } from "./types";

const COMPACT_GEN_LABELS_ES: Record<number, string> = {
  0: "Raíz",
  1: "Padres",
  2: "Abuelos",
  3: "Bisabuelos",
};

const COMPACT_GEN_LABELS_EN: Record<number, string> = {
  0: "Root",
  1: "Parents",
  2: "Grandparents",
  3: "Great-gp.",
};

const DESC_GEN_LABELS_ES: Record<number, string> = {
  0: "Fundador",
  1: "Hijos",
  2: "Nietos",
  3: "Bisnietos",
  4: "Tataranietos",
};

const DESC_GEN_LABELS_EN: Record<number, string> = {
  0: "Founder",
  1: "Children",
  2: "Grandkids",
  3: "Great-grand.",
  4: "4th Gen.",
};

export function getGenerationLabel(
  depth: number,
  variant: "compact" | "mobile" = "compact",
  direction: "ancestors-up" | "descendants-down" = "ancestors-up",
  lang: "es" | "en" = "es"
): string {
  if (direction === "descendants-down") {
    const map = lang === "en" ? DESC_GEN_LABELS_EN : DESC_GEN_LABELS_ES;
    if (map[depth]) return map[depth];
    return lang === "en" ? `Gen +${depth}` : `Gen +${depth}`;
  }
  const map = lang === "en" ? COMPACT_GEN_LABELS_EN : COMPACT_GEN_LABELS_ES;
  if (map[depth]) return map[depth];
  if (variant === "mobile") {
    return lang === "en" ? `Generation -${depth}` : `Generación -${depth}`;
  }
  return `Gen -${depth}`;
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
 * Finds the shortest path of charIds from root up to `targetId`
 * (used by the mobile ladder to auto-route to search hits or tapped relatives).
 * For sibling-root trees (shared parentIds), path[0] is at depth 1.
 * For independent-root trees (empty parentIds), path[0] is at depth 0 (the root char).
 */
export function findPathToAncestor(
  targetId: string,
  treeData: AncestryTreeData
): string[] | null {
  const { nodes, rootPair } = treeData;

  if (treeData.direction === "descendants-down") {
    const startIds = rootPair.ids.filter((rid) => Boolean(nodes[rid]));
    const queue: Array<{ id: string; path: string[] }> = startIds.map((id) => ({
      id,
      path: [id],
    }));
    const visited = new Set<string>(startIds);

    while (queue.length > 0) {
      const { id, path } = queue.shift()!;
      if (id === targetId) return path;
      const char = nodes[id];
      if (!char) continue;
      for (const cid of char.children) {
        if (!nodes[cid] || visited.has(cid)) continue;
        visited.add(cid);
        queue.push({ id: cid, path: [...path, cid] });
      }
    }
    return null;
  }

  const hasSharedParents = rootPair.parentIds.length > 0;

  if (hasSharedParents && rootPair.ids.includes(targetId)) return [];

  const startIds = hasSharedParents
    ? rootPair.parentIds.filter((pid) => Boolean(nodes[pid]))
    : rootPair.ids.filter((rid) => Boolean(nodes[rid]));

  const queue: Array<{ id: string; path: string[] }> = startIds.map((id) => ({
    id,
    path: [id],
  }));
  const visited = new Set<string>(startIds);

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
      `${node.name} ${node.aka || ""} ${node.title || ""} ${node.roleTag || ""} ${node.roleTagEn || ""} ${node.groupLabel}`.toLowerCase();
    if (haystack.includes(q)) {
      matches.add(node.id);
    }
  }
  return matches;
}
