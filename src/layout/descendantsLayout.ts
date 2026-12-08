import type { AncestryTreeData, CharacterNode } from "../types";
import { computeMinSeparation, mergeContours } from "./contours";
import { getGenerationLabel } from "./lineage";
import {
  CARD_H,
  CARD_W,
  COUPLE_GAP,
  LEVEL_H,
  MIN_COL_GAP,
  PAD_BOTTOM,
  PAD_LEFT,
  PAD_RIGHT,
  PAD_TOP,
  type ContourMap,
  type GenerationBand,
  type LayoutCard,
  type OrthogonalEdge,
  type TreeLayoutResult,
  type UnionJoint,
} from "./types";

interface DescSubtree {
  instanceId: string;
  charId: string;
  spouseId: string | null;
  unitWidth: number;
  depth: number;
  isExpanded: boolean;
  allChildrenCount: number;
  visibleChildren: DescSubtree[];
  hiddenDescendantsCount: number;
  relX: number;
  x: number;
  contours: ContourMap;
}

function getVisibleChildIds(
  char: CharacterNode,
  nodes: Record<string, CharacterNode>,
  minWeight: number,
  override: boolean | undefined
): string[] {
  const valid = char.children.filter((cid) => Boolean(nodes[cid]));
  if (valid.length === 0) return [];
  if (override === false) return [];
  if (override === true || minWeight <= 1) return valid;
  return valid.filter((cid) => {
    const child = nodes[cid];
    return child.weight >= minWeight || (child.maxWeightBelow ?? 0) >= minWeight;
  });
}

function countSubtreeDescendants(
  charId: string,
  nodes: Record<string, CharacterNode>,
  seen = new Set<string>()
): number {
  const char = nodes[charId];
  if (!char) return 0;
  let total = 0;
  for (const cid of char.children) {
    if (!nodes[cid] || seen.has(cid)) continue;
    seen.add(cid);
    total += 1 + countSubtreeDescendants(cid, nodes, seen);
  }
  return total;
}

/**
 * Top-down descendants layout (used for founder-rooted trees like House of Finwë / Noldor Elves).
 * Oldest generation (depth 0) sits at the top and descendants flow downward with strictly
 * orthogonal connectors and zero horizontal overlaps.
 */
export function computeDescendantsLayout(
  data: AncestryTreeData,
  minWeight: number,
  manualOverrides: Record<string, boolean>,
  customLevelH?: number
): TreeLayoutResult {
  const levelH = customLevelH ?? LEVEL_H;
  const { nodes, rootPair } = data;
  const rootIds = rootPair.ids.filter((rid) => Boolean(nodes[rid]));
  const occurrenceCounts: Record<string, number> = {};

  function buildSubtree(
    charId: string,
    pathPrefix: string,
    depth: number
  ): DescSubtree {
    const instanceId = `${pathPrefix}/${charId}`;
    const char = nodes[charId];
    occurrenceCounts[charId] = (occurrenceCounts[charId] || 0) + 1;

    const allowSpouse =
      Boolean(data.showSpouses) || Boolean(data.spousesFor?.includes(charId));
    const spouseId = allowSpouse
      ? char.spouses.find((sid) => Boolean(nodes[sid]) && !rootIds.includes(sid)) ?? null
      : null;
    if (spouseId) {
      occurrenceCounts[spouseId] = (occurrenceCounts[spouseId] || 0) + 1;
    }
    const unitWidth = spouseId ? CARD_W * 2 + COUPLE_GAP : CARD_W;

    const validChildIds = char.children.filter((cid) => Boolean(nodes[cid]));
    const override = manualOverrides[instanceId];
    const visIds = getVisibleChildIds(char, nodes, minWeight, override);
    const visibleChildren = visIds.map((cid) =>
      buildSubtree(cid, instanceId, depth + 1)
    );

    const visibleDescCount = visibleChildren.reduce(
      (sum, c) => sum + 1 + (nodes[c.charId]?.descendantsCount ?? 0) - c.hiddenDescendantsCount,
      0
    );
    const totalDescCount = countSubtreeDescendants(charId, nodes);
    const hiddenDescendantsCount = Math.max(0, totalDescCount - visibleDescCount);
    const isExpanded =
      validChildIds.length > 0 && visibleChildren.length === validChildIds.length;

    const halfW = unitWidth / 2;
    let contours: ContourMap;

    if (visibleChildren.length === 0) {
      contours = new Map([[0, [-halfW, halfW]]]);
    } else if (visibleChildren.length === 1) {
      visibleChildren[0].relX = 0;
      contours = mergeContours(halfW, [
        { contours: visibleChildren[0].contours, offsetX: 0 },
      ]);
    } else {
      // Pack siblings left-to-right using contour separation
      const placed: Array<{ child: DescSubtree; x: number }> = [];
      let combinedContours: ContourMap = new Map();

      visibleChildren.forEach((child, idx) => {
        if (idx === 0) {
          placed.push({ child, x: 0 });
          combinedContours = new Map(child.contours);
          return;
        }
        const sep = computeMinSeparation(
          combinedContours,
          child.contours,
          CARD_W,
          MIN_COL_GAP + 4,
          MIN_COL_GAP + 4
        );
        // `sep` is the offset relative to combinedContours's origin (0)
        const childX = sep;
        placed.push({ child, x: childX });

        const nextCombined: ContourMap = new Map(combinedContours);
        for (const [d, [l, r]] of child.contours.entries()) {
          const prev = nextCombined.get(d);
          nextCombined.set(
            d,
            prev
              ? [Math.min(prev[0], l + childX), Math.max(prev[1], r + childX)]
              : [l + childX, r + childX]
          );
        }
        combinedContours = nextCombined;
      });

      // Center parent symmetrically over first & last child
      const midOffset = (placed[0].x + placed[placed.length - 1].x) / 2;
      for (const item of placed) {
        item.child.relX = item.x - midOffset;
      }

      contours = mergeContours(
        halfW,
        placed.map((item) => ({
          contours: item.child.contours,
          offsetX: item.child.relX,
        }))
      );
    }

    return {
      instanceId,
      charId,
      spouseId,
      unitWidth,
      depth,
      isExpanded,
      allChildrenCount: validChildIds.length,
      visibleChildren,
      hiddenDescendantsCount,
      relX: 0,
      x: 0,
      contours,
    };
  }

  const rootTrees = rootIds.map((rid) => buildSubtree(rid, "root", 0));

  if (rootTrees.length > 1) {
    let combinedContours: ContourMap = new Map(rootTrees[0].contours);
    rootTrees[0].relX = 0;
    for (let i = 1; i < rootTrees.length; i++) {
      const sep = computeMinSeparation(
        combinedContours,
        rootTrees[i].contours,
        CARD_W,
        MIN_COL_GAP + 72,
        MIN_COL_GAP + 48
      );
      rootTrees[i].relX = sep;
      const nextCombined: ContourMap = new Map(combinedContours);
      for (const [d, [l, r]] of rootTrees[i].contours.entries()) {
        const prev = nextCombined.get(d);
        nextCombined.set(
          d,
          prev
            ? [Math.min(prev[0], l + sep), Math.max(prev[1], r + sep)]
            : [l + sep, r + sep]
        );
      }
      combinedContours = nextCombined;
    }
  }

  function assignRawX(node: DescSubtree, parentX: number) {
    node.x = parentX + node.relX;
    for (const c of node.visibleChildren) assignRawX(c, node.x);
  }
  for (const rt of rootTrees) assignRawX(rt, 0);

  let minX = Infinity;
  let maxX = -Infinity;
  let maxDepth = 0;

  function scanBounds(node: DescSubtree) {
    if (node.depth > maxDepth) maxDepth = node.depth;
    if (node.x - node.unitWidth / 2 < minX) minX = node.x - node.unitWidth / 2;
    if (node.x + node.unitWidth / 2 > maxX) maxX = node.x + node.unitWidth / 2;
    for (const c of node.visibleChildren) scanBounds(c);
  }
  for (const rt of rootTrees) scanBounds(rt);

  const shiftX = PAD_LEFT - minX;
  function applyShift(node: DescSubtree) {
    node.x += shiftX;
    for (const c of node.visibleChildren) applyShift(c);
  }
  for (const rt of rootTrees) applyShift(rt);

  const depthToY = (depth: number) => PAD_TOP + depth * levelH + CARD_H / 2;

  const cards: LayoutCard[] = [];
  const edges: OrthogonalEdge[] = [];
  const joints: UnionJoint[] = [];

  function collect(node: DescSubtree, trail: string[]) {
    const char = nodes[node.charId];
    const y = depthToY(node.depth);
    const nextTrail = [...trail, node.charId];
    const offset = node.spouseId ? (CARD_W + COUPLE_GAP) / 2 : 0;
    const primaryX = node.x - offset;
    const spouseX = node.x + offset;

    cards.push({
      instanceId: node.instanceId,
      charId: node.charId,
      character: char,
      x: primaryX,
      y,
      depth: node.depth,
      side: node.depth === 0 ? "root" : "paternal",
      hasParents: node.allChildrenCount > 0,
      isExpanded: node.isExpanded,
      hiddenAncestorsCount: node.hiddenDescendantsCount,
      isDuplicate: (occurrenceCounts[node.charId] || 0) > 1,
      isRootTwin: node.depth === 0,
      lineageIds: nextTrail,
    });

    if (node.spouseId && nodes[node.spouseId]) {
      const spouseChar = nodes[node.spouseId];
      cards.push({
        instanceId: `${node.instanceId}+${node.spouseId}`,
        charId: node.spouseId,
        character: spouseChar,
        x: spouseX,
        y,
        depth: node.depth,
        side: node.depth === 0 ? "root" : "maternal",
        hasParents: false,
        isExpanded: false,
        hiddenAncestorsCount: 0,
        isDuplicate: (occurrenceCounts[node.spouseId] || 0) > 1,
        isRootTwin: node.depth === 0,
        lineageIds: [...trail, node.spouseId],
      });

      edges.push({
        id: `${node.instanceId}~spouse~${node.spouseId}`,
        points: [
          [primaryX + CARD_W / 2, y],
          [spouseX - CARD_W / 2, y],
        ],
        kind: "union",
        fromCharId: node.charId,
        toCharIds: [node.spouseId],
        side: "root",
      });

      joints.push({
        id: `joint-${node.instanceId}`,
        x: node.x,
        y,
        parentIds: [node.charId, node.spouseId],
        childId: node.visibleChildren[0]?.charId ?? node.charId,
      });
    }

    if (node.visibleChildren.length > 0) {
      const parentBottomY = node.spouseId ? y : y + CARD_H / 2;
      const childTopY = depthToY(node.depth + 1) - CARD_H / 2;
      const busY = Math.round((y + CARD_H / 2 + childTopY) / 2);
      const parentIds = node.spouseId
        ? [node.charId, node.spouseId]
        : [node.charId];

      for (const child of node.visibleChildren) {
        const childAnchorX = child.spouseId
          ? child.x - (CARD_W + COUPLE_GAP) / 2
          : child.x;
        edges.push({
          id: `${node.instanceId}->${child.instanceId}`,
          points:
            Math.abs(node.x - childAnchorX) < 0.5
              ? [
                  [node.x, parentBottomY],
                  [childAnchorX, childTopY],
                ]
              : [
                  [node.x, parentBottomY],
                  [node.x, busY],
                  [childAnchorX, busY],
                  [childAnchorX, childTopY],
                ],
          kind: "lineage",
          fromCharId: child.charId,
          toCharIds: parentIds,
          side: "paternal",
        });
        collect(child, nextTrail);
      }
    }
  }

  for (const rt of rootTrees) collect(rt, []);

  const generations: GenerationBand[] = [];
  for (let d = 0; d <= maxDepth; d++) {
    generations.push({
      depth: d,
      y: depthToY(d),
      label: getGenerationLabel(d, "compact", "descendants-down"),
    });
  }

  const firstRootX = rootTrees[0]?.x ?? PAD_LEFT + CARD_W / 2;
  const lastRootX = rootTrees[rootTrees.length - 1]?.x ?? firstRootX;

  return {
    cards,
    edges,
    joints,
    generations,
    width: maxX - minX + PAD_LEFT + PAD_RIGHT,
    height: maxDepth * levelH + CARD_H + PAD_TOP + PAD_BOTTOM,
    visibleCount: new Set(cards.map((c) => c.charId)).size,
    maxDepth,
    rootCenterX: (firstRootX + lastRootX) / 2,
    rootCenterY: depthToY(0),
    paternalCenterX: firstRootX,
    maternalCenterX: lastRootX,
  };
}
