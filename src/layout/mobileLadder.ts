import type { AncestryTreeData, CharacterNode } from "../types";
import { getGenerationLabel, isAutoExpanded } from "./lineage";

export type LadderSourceSlot = "center" | "left" | "right";

export interface MobileGenerationLevel {
  depth: number;
  label: string;
  fromName: string | null;
  sourceSlot: LadderSourceSlot;
  cards: CharacterNode[];
  activeIndex: number | null;
}

/**
 * Picks the most recognizable / highest-weight parent in a couple as the
 * default active climb branch when the user hasn't manually chosen one.
 */
export function pickDefaultActiveIndex(
  cards: CharacterNode[],
  nodes: Record<string, CharacterNode>,
  minWeight: number
): number | null {
  let bestIdx: number | null = null;
  let bestScore = -1;

  cards.forEach((c, idx) => {
    const validParents = c.parents.filter((pid) => Boolean(nodes[pid]));
    if (validParents.length === 0) return;
    const autoExp = isAutoExpanded(c, nodes, minWeight);
    const maxParentWeight = Math.max(
      ...validParents.map((pid) => nodes[pid]?.weight ?? 1)
    );
    const score =
      (autoExp ? 100 : 0) +
      c.weight * 10 +
      maxParentWeight * 3 +
      Math.min(c.ancestorsCount, 20) * 0.1;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });

  return bestIdx;
}

/**
 * Builds the ordered list of mobile generation levels from depth 0 (Raíz)
 * climbing upward into antiquity along the active couple ladder.
 */
export function buildMobileLadderLevels(
  treeData: AncestryTreeData,
  minWeight: number,
  branchChoices: Record<number, string>,
  forceExpandedIds: Set<string>,
  lang: "es" | "en" = "es"
): MobileGenerationLevel[] {
  const { nodes, rootPair } = treeData;
  const result: MobileGenerationLevel[] = [];

  const rootCards: CharacterNode[] = rootPair.ids
    .map((id) => nodes[id])
    .filter((c): c is CharacterNode => Boolean(c));
  if (rootCards.length === 0) return result;

  if (treeData.direction === "descendants-down") {
    let currentCards = rootCards;
    let depth = 0;
    let fromName: string | null = null;
    let sourceSlot: LadderSourceSlot = "center";

    while (currentCards.length > 0 && depth <= 10) {
      const chosenId = branchChoices[depth];
      let activeIndex: number | null = null;

      if (chosenId) {
        const idx = currentCards.findIndex((c) => c.id === chosenId);
        if (idx !== -1 && currentCards[idx].children.some((c) => nodes[c])) {
          activeIndex = idx;
        }
      }

      if (activeIndex === null) {
        let bestIdx: number | null = null;
        let bestScore = -1;
        currentCards.forEach((c, idx) => {
          const validKids = c.children.filter((cid) => Boolean(nodes[cid]));
          if (validKids.length === 0) return;
          const score =
            c.weight * 10 +
            (c.maxWeightBelow ?? 1) * 3 +
            Math.min(c.descendantsCount ?? 0, 20) * 0.2;
          if (score > bestScore) {
            bestScore = score;
            bestIdx = idx;
          }
        });
        activeIndex = bestIdx;
      }

      const activeChar = activeIndex !== null ? currentCards[activeIndex] : null;
      const validKids = activeChar
        ? activeChar.children.map((cid) => nodes[cid]).filter(Boolean)
        : [];
      const filteredKids =
        minWeight <= 1 || (activeChar && forceExpandedIds.has(activeChar.id))
          ? validKids
          : validKids.filter(
              (k) => k.weight >= minWeight || (k.maxWeightBelow ?? 0) >= minWeight
            );
      const nextCards = filteredKids.length > 0 ? filteredKids : validKids;
      const canStep =
        activeChar !== null &&
        nextCards.length > 0 &&
        (depth === 0 ||
          minWeight <= 1 ||
          forceExpandedIds.has(activeChar.id) ||
          filteredKids.length > 0);

      const displayCards =
        currentCards.length === 1 &&
        (Boolean(treeData.showSpouses) ||
          Boolean(treeData.spousesFor?.includes(currentCards[0].id)))
          ? (() => {
              const primary = currentCards[0];
              const spouseId = primary.spouses.find(
                (sid) => Boolean(nodes[sid]) && !rootPair.ids.includes(sid)
              );
              return spouseId && nodes[spouseId]
                ? [primary, nodes[spouseId]]
                : currentCards;
            })()
          : currentCards;

      result.push({
        depth,
        label: getGenerationLabel(depth, "mobile", "descendants-down", lang),
        fromName,
        sourceSlot,
        cards: displayCards,
        activeIndex: canStep ? activeIndex : null,
      });

      if (!canStep || !activeChar) break;

      sourceSlot =
        currentCards.length === 1
          ? "center"
          : activeIndex === 0
            ? "left"
            : activeIndex === currentCards.length - 1
              ? "right"
              : "center";
      fromName = activeChar.name;
      currentCards = nextCards;
      depth += 1;
    }

    return result;
  }

  const hasSharedParents = rootPair.parentIds.length > 0;

  let currentCards: CharacterNode[];
  let depth = 1;
  let fromName: string | null;
  let sourceSlot: LadderSourceSlot;

  if (hasSharedParents) {
    result.push({
      depth: 0,
      label: getGenerationLabel(0, "mobile", "ancestors-up", lang),
      fromName: null,
      sourceSlot: "center",
      cards: rootCards,
      activeIndex: null,
    });

    const firstParents: CharacterNode[] = rootPair.parentIds
      .map((pid) => nodes[pid])
      .filter((c): c is CharacterNode => Boolean(c));
    if (firstParents.length === 0) return result;

    currentCards = firstParents;
    fromName = rootCards.map((c) => c.name).join(lang === "en" ? " & " : " y ");
    sourceSlot = "center";
  } else {
    const chosenRootId = branchChoices[0];
    let rootActiveIndex: number | null = null;
    if (chosenRootId) {
      const idx = rootCards.findIndex((c) => c.id === chosenRootId);
      if (idx !== -1 && rootCards[idx].parents.some((p) => nodes[p])) {
        rootActiveIndex = idx;
      }
    }
    if (rootActiveIndex === null) {
      rootActiveIndex =
        pickDefaultActiveIndex(rootCards, nodes, minWeight) ?? 0;
    }

    const activeRoot = rootCards[rootActiveIndex];
    const firstParents = activeRoot
      ? activeRoot.parents.map((pid) => nodes[pid]).filter(Boolean)
      : [];

    result.push({
      depth: 0,
      label: getGenerationLabel(0, "mobile", "ancestors-up", lang),
      fromName: null,
      sourceSlot: "center",
      cards: rootCards,
      activeIndex: firstParents.length > 0 ? rootActiveIndex : null,
    });

    if (firstParents.length === 0 || !activeRoot) return result;

    currentCards = firstParents;
    fromName = activeRoot.name;
    sourceSlot =
      rootCards.length === 1
        ? "center"
        : rootActiveIndex === 0
          ? "left"
          : "right";
  }

  while (currentCards.length > 0 && depth <= 10) {
    const chosenId = branchChoices[depth];
    let activeIndex: number | null = null;

    if (chosenId) {
      const idx = currentCards.findIndex((c) => c.id === chosenId);
      if (idx !== -1 && currentCards[idx].parents.some((p) => nodes[p])) {
        activeIndex = idx;
      }
    }

    if (activeIndex === null) {
      activeIndex = pickDefaultActiveIndex(currentCards, nodes, minWeight);
    }

    let canClimb = false;
    if (activeIndex !== null) {
      const activeChar = currentCards[activeIndex];
      canClimb =
        isAutoExpanded(activeChar, nodes, minWeight) ||
        forceExpandedIds.has(activeChar.id);
    }

    result.push({
      depth,
      label: getGenerationLabel(depth, "mobile", "ancestors-up", lang),
      fromName,
      sourceSlot,
      cards: currentCards,
      activeIndex: canClimb ? activeIndex : null,
    });

    if (!canClimb || activeIndex === null) break;

    const activeChar = currentCards[activeIndex];
    const nextParents = activeChar.parents
      .map((pid) => nodes[pid])
      .filter(Boolean);

    if (nextParents.length === 0) break;

    sourceSlot =
      currentCards.length === 1
        ? "center"
        : activeIndex === 0
          ? "left"
          : "right";
    fromName = activeChar.name;
    currentCards = nextParents;
    depth += 1;
  }

  return result;
}
