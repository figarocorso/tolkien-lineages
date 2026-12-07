import type { AncestryTreeData, CharacterNode } from "../types";

export const CARD_W = 152;
export const CARD_H = 52;
export const COUPLE_GAP = 10;
export const MIN_COL_GAP = 14;
export const LEVEL_H = 96;
export const PAD_LEFT = 78; // leaves clean breathing room for left generation rail
export const PAD_RIGHT = 16;
export const PAD_TOP = 24;
export const PAD_BOTTOM = 38;

export interface LayoutCard {
  instanceId: string;
  charId: string;
  character: CharacterNode;
  x: number; // center X
  y: number; // center Y
  depth: number;
  side: "root" | "paternal" | "maternal";
  hasParents: boolean;
  isExpanded: boolean;
  hiddenAncestorsCount: number;
  isDuplicate: boolean;
  isRootTwin?: boolean;
  lineageIds: string[]; // charIds along the path from root up to this card
}

export interface OrthogonalEdge {
  id: string;
  points: Array<[number, number]>; // strictly horizontal/vertical polyline
  kind: "lineage" | "union";
  fromCharId: string;
  toCharIds: string[];
  side: "root" | "paternal" | "maternal";
}

export interface RelatedLineage {
  selfId: string;
  ancestors: Set<string>;
  descendants: Set<string>;
  all: Set<string>;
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

export interface GenerationBand {
  depth: number;
  y: number; // center Y of cards in this generation
  label: string;
}

export interface UnionJoint {
  id: string;
  x: number;
  y: number;
  parentIds: string[];
  childId: string;
}

export interface TreeLayoutResult {
  cards: LayoutCard[];
  edges: OrthogonalEdge[];
  joints: UnionJoint[];
  generations: GenerationBand[];
  width: number;
  height: number;
  visibleCount: number;
  maxDepth: number;
  rootCenterX: number;
  rootCenterY: number;
  paternalCenterX: number;
  maternalCenterX: number;
}

interface Subtree {
  instanceId: string;
  charId: string;
  depth: number;
  side: "paternal" | "maternal";
  isExpanded: boolean;
  parents: Subtree[];
  // Relative X offset from this node's own center (initially 0)
  relX: number;
  // Final absolute X (assigned after contour packing)
  x: number;
  // Per-relative-depth [minLeftEdge, maxRightEdge] relative to this node's center
  contours: Map<number, [number, number]>;
}

const GEN_LABELS: Record<number, string> = {
  0: "Raíz",
  1: "Padres",
  2: "Abuelos",
  3: "Bisabuelos",
  4: "Gen -4",
  5: "Gen -5",
  6: "Gen -6",
  7: "Gen -7",
  8: "Gen -8",
  9: "Gen -9",
};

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

/**
 * Computes minimum horizontal shift `delta` to place `rightTree` to the right
 * of `leftTree` without any overlap at any shared generation depth.
 */
function computeMinSeparation(
  left: Subtree,
  right: Subtree,
  baseGap: number
): number {
  let maxNeeded = CARD_W + baseGap;
  for (const [d, [, leftMaxX]] of left.contours.entries()) {
    const rightSpan = right.contours.get(d);
    if (!rightSpan) continue;
    const [rightMinX] = rightSpan;
    // We need: leftMaxX + gap <= rightMinX + delta  =>  delta >= leftMaxX - rightMinX + gap
    const gap = d === 0 ? baseGap : MIN_COL_GAP;
    const needed = leftMaxX - rightMinX + gap;
    if (needed > maxNeeded) maxNeeded = needed;
  }
  return maxNeeded;
}

function mergeContours(
  selfHalfW: number,
  children: Array<{ tree: Subtree; offsetX: number }>
): Map<number, [number, number]> {
  const merged = new Map<number, [number, number]>();
  merged.set(0, [-selfHalfW, selfHalfW]);

  for (const { tree, offsetX } of children) {
    for (const [d, [minX, maxX]] of tree.contours.entries()) {
      const shiftedMin = minX + offsetX;
      const shiftedMax = maxX + offsetX;
      const key = d + 1;
      const existing = merged.get(key);
      if (!existing) {
        merged.set(key, [shiftedMin, shiftedMax]);
      } else {
        merged.set(key, [
          Math.min(existing[0], shiftedMin),
          Math.max(existing[1], shiftedMax),
        ]);
      }
    }
  }
  return merged;
}

export type LayoutMode = "couples" | "branches";

export function computeAncestryLayout(
  data: AncestryTreeData,
  minWeight: number,
  manualOverrides: Record<string, boolean>,
  customLevelH?: number,
  mode: LayoutMode = "branches"
): TreeLayoutResult {
  if (mode === "couples") {
    return computeCoupledAncestryLayout(
      data,
      minWeight,
      manualOverrides,
      customLevelH
    );
  }
  const levelH = customLevelH ?? LEVEL_H;
  const { nodes, rootPair } = data;
  const occurrenceCounts: Record<string, number> = {};

  function buildSubtree(
    charId: string,
    pathPrefix: string,
    depth: number,
    side: "paternal" | "maternal"
  ): Subtree {
    const instanceId = `${pathPrefix}/${charId}`;
    const char = nodes[charId];
    occurrenceCounts[charId] = (occurrenceCounts[charId] || 0) + 1;

    const hasParents = Boolean(char && char.parents.length > 0);
    const defaultExp = char ? isAutoExpanded(char, nodes, minWeight) : false;
    const isExpanded = hasParents
      ? manualOverrides[instanceId] !== undefined
        ? manualOverrides[instanceId]
        : defaultExp
      : false;

    const parentTrees: Subtree[] = isExpanded
      ? char.parents
          .filter((pid) => Boolean(nodes[pid]))
          .map((pid) => buildSubtree(pid, instanceId, depth + 1, side))
      : [];

    const halfW = CARD_W / 2;
    let contours: Map<number, [number, number]>;

    if (parentTrees.length === 0) {
      contours = new Map([[0, [-halfW, halfW]]]);
    } else if (parentTrees.length === 1) {
      parentTrees[0].relX = 0;
      contours = mergeContours(halfW, [{ tree: parentTrees[0], offsetX: 0 }]);
    } else {
      const [left, right] = parentTrees;
      const sep = computeMinSeparation(left, right, COUPLE_GAP);
      left.relX = -sep / 2;
      right.relX = sep / 2;
      contours = mergeContours(halfW, [
        { tree: left, offsetX: left.relX },
        { tree: right, offsetX: right.relX },
      ]);
    }

    return {
      instanceId,
      charId,
      depth,
      side,
      isExpanded,
      parents: parentTrees,
      relX: 0,
      x: 0,
      contours,
    };
  }

  // Count root twins once each
  for (const rid of rootPair.ids) {
    occurrenceCounts[rid] = (occurrenceCounts[rid] || 0) + 1;
  }

  const [paternalId, maternalId] = rootPair.parentIds;
  const paternalTree = nodes[paternalId]
    ? buildSubtree(paternalId, "root", 1, "paternal")
    : null;
  const maternalTree = nodes[maternalId]
    ? buildSubtree(maternalId, "root", 1, "maternal")
    : null;

  const rootParents = [paternalTree, maternalTree].filter(
    (t): t is Subtree => t !== null
  );

  // Pack paternal (left) and maternal (right) subtrees with contour separation
  if (paternalTree && maternalTree) {
    const sep = computeMinSeparation(paternalTree, maternalTree, 26);
    paternalTree.relX = -sep / 2;
    maternalTree.relX = sep / 2;
  } else if (rootParents.length === 1) {
    rootParents[0].relX = 0;
  }

  // Assign raw X coordinates centered around 0
  function assignRawX(node: Subtree, parentX: number) {
    node.x = parentX + node.relX;
    for (const p of node.parents) {
      assignRawX(p, node.x);
    }
  }
  for (const rp of rootParents) assignRawX(rp, 0);

  // Compute global horizontal bounds & max depth
  const twinHalfSpan = CARD_W + COUPLE_GAP / 2;
  let minX = -twinHalfSpan;
  let maxX = twinHalfSpan;
  let maxDepth = 0;

  function scanBounds(node: Subtree) {
    if (node.depth > maxDepth) maxDepth = node.depth;
    if (node.x - CARD_W / 2 < minX) minX = node.x - CARD_W / 2;
    if (node.x + CARD_W / 2 > maxX) maxX = node.x + CARD_W / 2;
    for (const p of node.parents) scanBounds(p);
  }
  for (const rp of rootParents) scanBounds(rp);

  const shiftX = PAD_LEFT - minX;
  function applyShift(node: Subtree) {
    node.x += shiftX;
    for (const p of node.parents) applyShift(p);
  }
  for (const rp of rootParents) applyShift(rp);

  const rootCenterX = shiftX;
  const depthToY = (depth: number) =>
    PAD_TOP + (maxDepth - depth) * levelH + CARD_H / 2;

  const cards: LayoutCard[] = [];
  const edges: OrthogonalEdge[] = [];
  const joints: UnionJoint[] = [];

  // Place root twin pair (Elrond & Elros) at bottom (depth 0)
  const rootY = depthToY(0);
  const leftTwinX = rootCenterX - (CARD_W + COUPLE_GAP) / 2;
  const rightTwinX = rootCenterX + (CARD_W + COUPLE_GAP) / 2;

  const [twinLeftId, twinRightId] = rootPair.ids;
  if (nodes[twinLeftId]) {
    cards.push({
      instanceId: `root/${twinLeftId}`,
      charId: twinLeftId,
      character: nodes[twinLeftId],
      x: leftTwinX,
      y: rootY,
      depth: 0,
      side: "root",
      hasParents: true,
      isExpanded: true,
      hiddenAncestorsCount: 0,
      isDuplicate: false,
      isRootTwin: true,
      lineageIds: [twinLeftId],
    });
  }
  if (nodes[twinRightId]) {
    cards.push({
      instanceId: `root/${twinRightId}`,
      charId: twinRightId,
      character: nodes[twinRightId],
      x: rightTwinX,
      y: rootY,
      depth: 0,
      side: "root",
      hasParents: true,
      isExpanded: true,
      hiddenAncestorsCount: 0,
      isDuplicate: false,
      isRootTwin: true,
      lineageIds: [twinRightId],
    });
  }

  // Orthogonal connector from twin pair up to Eärendil & Elwing
  const rootTopY = rootY - CARD_H / 2;
  const twinBusY = rootTopY - 14;
  edges.push({
    id: "twin-bracket",
    points: [
      [leftTwinX, rootTopY],
      [leftTwinX, twinBusY],
      [rightTwinX, twinBusY],
      [rightTwinX, rootTopY],
    ],
    kind: "union",
    fromCharId: twinLeftId,
    toCharIds: [twinRightId],
    side: "root",
  });

  if (paternalTree && maternalTree) {
    const parentBottomY = depthToY(1) + CARD_H / 2;
    const parentBusY = parentBottomY + 14;
    const unionMidX = (paternalTree.x + maternalTree.x) / 2;

    joints.push({
      id: "joint-root-parents",
      x: unionMidX,
      y: parentBusY,
      parentIds: [paternalTree.charId, maternalTree.charId],
      childId: twinLeftId,
    });

    // Vertical stem from twin bracket up to parent bus
    edges.push({
      id: "root-stem",
      points: [
        [rootCenterX, twinBusY],
        [rootCenterX, parentBusY],
        [unionMidX, parentBusY],
      ],
      kind: "lineage",
      fromCharId: twinLeftId,
      toCharIds: [paternalTree.charId, maternalTree.charId],
      side: "root",
    });
    // Left parent (Eärendil) orthogonal elbow
    edges.push({
      id: "root-to-paternal",
      points: [
        [unionMidX, parentBusY],
        [paternalTree.x, parentBusY],
        [paternalTree.x, parentBottomY],
      ],
      kind: "union",
      fromCharId: twinLeftId,
      toCharIds: [paternalTree.charId],
      side: "paternal",
    });
    // Right parent (Elwing) orthogonal elbow
    edges.push({
      id: "root-to-maternal",
      points: [
        [unionMidX, parentBusY],
        [maternalTree.x, parentBusY],
        [maternalTree.x, parentBottomY],
      ],
      kind: "union",
      fromCharId: twinRightId,
      toCharIds: [maternalTree.charId],
      side: "maternal",
    });
  }

  // Recursively collect cards and 100% straight orthogonal edges
  function collect(node: Subtree, ancestorTrail: string[]) {
    const char = nodes[node.charId];
    const y = depthToY(node.depth);
    const trail = [...ancestorTrail, node.charId];

    cards.push({
      instanceId: node.instanceId,
      charId: node.charId,
      character: char,
      x: node.x,
      y,
      depth: node.depth,
      side: node.side,
      hasParents: char.parents.length > 0,
      isExpanded: node.isExpanded,
      hiddenAncestorsCount: node.isExpanded ? 0 : char.ancestorsCount,
      isDuplicate: (occurrenceCounts[node.charId] || 0) > 1,
      lineageIds: trail,
    });

    const childTopY = y - CARD_H / 2;

    if (node.parents.length === 1) {
      const p = node.parents[0];
      const parentBottomY = depthToY(p.depth) + CARD_H / 2;
      const midY = (childTopY + parentBottomY) / 2;
      edges.push({
        id: `${node.instanceId}->${p.instanceId}`,
        points:
          Math.abs(node.x - p.x) < 0.5
            ? [
                [node.x, childTopY],
                [p.x, parentBottomY],
              ]
            : [
                [node.x, childTopY],
                [node.x, midY],
                [p.x, midY],
                [p.x, parentBottomY],
              ],
        kind: "lineage",
        fromCharId: node.charId,
        toCharIds: [p.charId],
        side: node.side,
      });
      collect(p, trail);
    } else if (node.parents.length === 2) {
      const [pLeft, pRight] = node.parents;
      const parentBottomY = depthToY(pLeft.depth) + CARD_H / 2;
      const busY = parentBottomY + 14;
      const midX = (pLeft.x + pRight.x) / 2;

      joints.push({
        id: `joint-${node.instanceId}`,
        x: midX,
        y: busY,
        parentIds: [pLeft.charId, pRight.charId],
        childId: node.charId,
      });

      // Child top -> straight up to busY (with clean horizontal jog if needed)
      edges.push({
        id: `${node.instanceId}->bus`,
        points:
          Math.abs(node.x - midX) < 0.5
            ? [
                [node.x, childTopY],
                [node.x, busY],
              ]
            : [
                [node.x, childTopY],
                [node.x, busY],
                [midX, busY],
              ],
        kind: "lineage",
        fromCharId: node.charId,
        toCharIds: [pLeft.charId, pRight.charId],
        side: node.side,
      });

      // Left parent branch
      edges.push({
        id: `${node.instanceId}->${pLeft.instanceId}`,
        points: [
          [midX, busY],
          [pLeft.x, busY],
          [pLeft.x, parentBottomY],
        ],
        kind: "union",
        fromCharId: node.charId,
        toCharIds: [pLeft.charId],
        side: node.side,
      });

      // Right parent branch
      edges.push({
        id: `${node.instanceId}->${pRight.instanceId}`,
        points: [
          [midX, busY],
          [pRight.x, busY],
          [pRight.x, parentBottomY],
        ],
        kind: "union",
        fromCharId: node.charId,
        toCharIds: [pRight.charId],
        side: node.side,
      });

      collect(pLeft, trail);
      collect(pRight, trail);
    }
  }

  for (const rp of rootParents) collect(rp, [...rootPair.ids]);

  const generations: GenerationBand[] = [];
  for (let d = 0; d <= maxDepth; d++) {
    generations.push({
      depth: d,
      y: depthToY(d),
      label: GEN_LABELS[d] || `Gen -${d}`,
    });
  }

  const width = maxX - minX + PAD_LEFT + PAD_RIGHT;
  const height = maxDepth * levelH + CARD_H + PAD_TOP + PAD_BOTTOM;

  return {
    cards,
    edges,
    joints,
    generations,
    width,
    height,
    visibleCount: cards.length,
    maxDepth,
    rootCenterX,
    rootCenterY: rootY,
    paternalCenterX: paternalTree ? paternalTree.x : rootCenterX - 120,
    maternalCenterX: maternalTree ? maternalTree.x : rootCenterX + 120,
  };
}

interface CoupleUnit {
  unitId: string;
  depth: number;
  side: "root" | "paternal" | "maternal";
  members: Array<{
    instanceId: string;
    charId: string;
    isExpanded: boolean;
    side: "root" | "paternal" | "maternal";
  }>;
  /** Parent CoupleUnits ordered left-to-right matching members that expand */
  parentUnits: Array<{
    fromMemberIdx: number;
    unit: CoupleUnit;
  }>;
  unitWidth: number;
  relX: number;
  x: number;
  contours: Map<number, [number, number]>;
}

function computeUnitMinSeparation(
  left: CoupleUnit,
  right: CoupleUnit,
  baseGap: number
): number {
  let maxNeeded = (left.unitWidth + right.unitWidth) / 2 + baseGap;
  for (const [d, [, leftMaxX]] of left.contours.entries()) {
    const rightSpan = right.contours.get(d);
    if (!rightSpan) continue;
    const [rightMinX] = rightSpan;
    const gap = d === 0 ? baseGap : MIN_COL_GAP + 6;
    const needed = leftMaxX - rightMinX + gap;
    if (needed > maxNeeded) maxNeeded = needed;
  }
  return maxNeeded;
}

function mergeUnitContours(
  selfHalfW: number,
  children: Array<{ unit: CoupleUnit; offsetX: number }>
): Map<number, [number, number]> {
  const merged = new Map<number, [number, number]>();
  merged.set(0, [-selfHalfW, selfHalfW]);

  for (const { unit, offsetX } of children) {
    for (const [d, [minX, maxX]] of unit.contours.entries()) {
      const shiftedMin = minX + offsetX;
      const shiftedMax = maxX + offsetX;
      const key = d + 1;
      const existing = merged.get(key);
      if (!existing) {
        merged.set(key, [shiftedMin, shiftedMax]);
      } else {
        merged.set(key, [
          Math.min(existing[0], shiftedMin),
          Math.max(existing[1], shiftedMax),
        ]);
      }
    }
  }
  return merged;
}

/**
 * Alternative layout where every married Father + Mother pair stays fused
 * side-by-side (`COUPLE_GAP`), while orthogonal lineage lines fan out cleanly
 * between generations.
 */
function computeCoupledAncestryLayout(
  data: AncestryTreeData,
  minWeight: number,
  manualOverrides: Record<string, boolean>,
  customLevelH?: number
): TreeLayoutResult {
  const levelH = customLevelH ?? LEVEL_H;
  const { nodes, rootPair } = data;
  const occurrenceCounts: Record<string, number> = {};

  function buildCoupleUnit(
    memberIds: string[],
    pathPrefix: string,
    depth: number,
    inheritedSide: "root" | "paternal" | "maternal"
  ): CoupleUnit {
    const validIds = memberIds.filter((id) => Boolean(nodes[id]));
    const unitId = `${pathPrefix}[${validIds.join("+")}]`;

    const members = validIds.map((charId, idx) => {
      occurrenceCounts[charId] = (occurrenceCounts[charId] || 0) + 1;
      const char = nodes[charId];
      const instanceId = `${pathPrefix}/${charId}`;
      const hasParents = char.parents.length > 0;
      const defaultExp = isAutoExpanded(char, nodes, minWeight);
      const isExpanded = hasParents
        ? manualOverrides[instanceId] !== undefined
          ? manualOverrides[instanceId]
          : defaultExp
        : false;
      const side: "root" | "paternal" | "maternal" =
        depth === 1
          ? idx === 0
            ? "paternal"
            : "maternal"
          : inheritedSide;
      return { instanceId, charId, isExpanded, side };
    });

    const parentUnits: Array<{ fromMemberIdx: number; unit: CoupleUnit }> = [];
    members.forEach((m, idx) => {
      if (!m.isExpanded) return;
      const char = nodes[m.charId];
      if (!char || char.parents.length === 0) return;
      parentUnits.push({
        fromMemberIdx: idx,
        unit: buildCoupleUnit(char.parents, m.instanceId, depth + 1, m.side),
      });
    });

    const unitWidth =
      members.length >= 2 ? CARD_W * 2 + COUPLE_GAP : CARD_W;
    const halfW = unitWidth / 2;

    let contours: Map<number, [number, number]>;
    if (parentUnits.length === 0) {
      contours = new Map([[0, [-halfW, halfW]]]);
    } else if (parentUnits.length === 1) {
      parentUnits[0].unit.relX = 0;
      contours = mergeUnitContours(halfW, [
        { unit: parentUnits[0].unit, offsetX: 0 },
      ]);
    } else {
      const [leftP, rightP] = parentUnits;
      const sep = computeUnitMinSeparation(
        leftP.unit,
        rightP.unit,
        MIN_COL_GAP + 10
      );
      leftP.unit.relX = -sep / 2;
      rightP.unit.relX = sep / 2;
      contours = mergeUnitContours(halfW, [
        { unit: leftP.unit, offsetX: leftP.unit.relX },
        { unit: rightP.unit, offsetX: rightP.unit.relX },
      ]);
    }

    return {
      unitId,
      depth,
      side: inheritedSide,
      members,
      parentUnits,
      unitWidth,
      relX: 0,
      x: 0,
      contours,
    };
  }

  for (const rid of rootPair.ids) {
    occurrenceCounts[rid] = (occurrenceCounts[rid] || 0) + 1;
  }

  // Depth 1 is ALWAYS the fused couple [Eärendil, Elwing] directly above [Elrond, Elros]
  const topRootCouple = buildCoupleUnit(rootPair.parentIds, "root", 1, "root");

  function assignRawX(unit: CoupleUnit, centerX: number) {
    unit.x = centerX + unit.relX;
    for (const pu of unit.parentUnits) {
      assignRawX(pu.unit, unit.x);
    }
  }
  assignRawX(topRootCouple, 0);

  const twinHalfSpan = CARD_W + COUPLE_GAP / 2;
  let minX = -twinHalfSpan;
  let maxX = twinHalfSpan;
  let maxDepth = 0;

  function scanBounds(unit: CoupleUnit) {
    if (unit.depth > maxDepth) maxDepth = unit.depth;
    if (unit.x - unit.unitWidth / 2 < minX) minX = unit.x - unit.unitWidth / 2;
    if (unit.x + unit.unitWidth / 2 > maxX) maxX = unit.x + unit.unitWidth / 2;
    for (const pu of unit.parentUnits) scanBounds(pu.unit);
  }
  scanBounds(topRootCouple);

  const shiftX = PAD_LEFT - minX;
  function applyShift(unit: CoupleUnit) {
    unit.x += shiftX;
    for (const pu of unit.parentUnits) applyShift(pu.unit);
  }
  applyShift(topRootCouple);

  const rootCenterX = shiftX;
  const depthToY = (depth: number) =>
    PAD_TOP + (maxDepth - depth) * levelH + CARD_H / 2;

  const cards: LayoutCard[] = [];
  const edges: OrthogonalEdge[] = [];
  const joints: UnionJoint[] = [];

  // Depth 0: Elrond & Elros twin pair
  const rootY = depthToY(0);
  const leftTwinX = rootCenterX - (CARD_W + COUPLE_GAP) / 2;
  const rightTwinX = rootCenterX + (CARD_W + COUPLE_GAP) / 2;
  const [twinLeftId, twinRightId] = rootPair.ids;

  if (nodes[twinLeftId]) {
    cards.push({
      instanceId: `root/${twinLeftId}`,
      charId: twinLeftId,
      character: nodes[twinLeftId],
      x: leftTwinX,
      y: rootY,
      depth: 0,
      side: "root",
      hasParents: true,
      isExpanded: true,
      hiddenAncestorsCount: 0,
      isDuplicate: false,
      isRootTwin: true,
      lineageIds: [twinLeftId],
    });
  }
  if (nodes[twinRightId]) {
    cards.push({
      instanceId: `root/${twinRightId}`,
      charId: twinRightId,
      character: nodes[twinRightId],
      x: rightTwinX,
      y: rootY,
      depth: 0,
      side: "root",
      hasParents: true,
      isExpanded: true,
      hiddenAncestorsCount: 0,
      isDuplicate: false,
      isRootTwin: true,
      lineageIds: [twinRightId],
    });
  }

  // Connect twin pair straight up to [Eärendil + Elwing]
  const rootTopY = rootY - CARD_H / 2;
  const twinBusY = rootTopY - 12;
  edges.push({
    id: "twin-bracket",
    points: [
      [leftTwinX, rootTopY],
      [leftTwinX, twinBusY],
      [rightTwinX, twinBusY],
      [rightTwinX, rootTopY],
    ],
    kind: "union",
    fromCharId: twinLeftId,
    toCharIds: [twinRightId],
    side: "root",
  });

  function memberX(unit: CoupleUnit, idx: number): number {
    if (unit.members.length === 1) return unit.x;
    const offset = (CARD_W + COUPLE_GAP) / 2;
    return idx === 0 ? unit.x - offset : unit.x + offset;
  }

  // Root stem to Depth 1 couple [Eärendil + Elwing]
  const d1BottomY = depthToY(1) + CARD_H / 2;
  const d1BusY = d1BottomY + 12;
  if (topRootCouple.members.length === 2) {
    const pLeftX = memberX(topRootCouple, 0);
    const pRightX = memberX(topRootCouple, 1);
    const pLeftId = topRootCouple.members[0].charId;
    const pRightId = topRootCouple.members[1].charId;

    joints.push({
      id: "joint-root-parents",
      x: topRootCouple.x,
      y: d1BusY,
      parentIds: [pLeftId, pRightId],
      childId: twinLeftId,
    });
    edges.push({
      id: "root-stem",
      points: [
        [rootCenterX, twinBusY],
        [topRootCouple.x, d1BusY],
      ],
      kind: "lineage",
      fromCharId: twinLeftId,
      toCharIds: [pLeftId, pRightId],
      side: "root",
    });
    edges.push({
      id: "root-to-paternal",
      points: [
        [topRootCouple.x, d1BusY],
        [pLeftX, d1BusY],
        [pLeftX, d1BottomY],
      ],
      kind: "union",
      fromCharId: twinLeftId,
      toCharIds: [pLeftId],
      side: "paternal",
    });
    edges.push({
      id: "root-to-maternal",
      points: [
        [topRootCouple.x, d1BusY],
        [pRightX, d1BusY],
        [pRightX, d1BottomY],
      ],
      kind: "union",
      fromCharId: twinRightId,
      toCharIds: [pRightId],
      side: "maternal",
    });
  }

  function collectUnit(unit: CoupleUnit, ancestorTrail: string[]) {
    const y = depthToY(unit.depth);
    const childTopY = y - CARD_H / 2;

    unit.members.forEach((m, idx) => {
      const char = nodes[m.charId];
      const mx = memberX(unit, idx);
      cards.push({
        instanceId: m.instanceId,
        charId: m.charId,
        character: char,
        x: mx,
        y,
        depth: unit.depth,
        side: m.side,
        hasParents: char.parents.length > 0,
        isExpanded: m.isExpanded,
        hiddenAncestorsCount: m.isExpanded ? 0 : char.ancestorsCount,
        isDuplicate: (occurrenceCounts[m.charId] || 0) > 1,
        lineageIds: [...ancestorTrail, m.charId],
      });
    });

    for (const pu of unit.parentUnits) {
      const childMember = unit.members[pu.fromMemberIdx];
      const childX = memberX(unit, pu.fromMemberIdx);
      const pUnit = pu.unit;
      const parentBottomY = depthToY(pUnit.depth) + CARD_H / 2;
      const pBusY = parentBottomY + 12;
      const routeY = (childTopY + pBusY) / 2;
      const parentIds = pUnit.members.map((pm) => pm.charId);

      if (pUnit.members.length === 1) {
        const px = pUnit.x;
        edges.push({
          id: `${childMember.instanceId}->${pUnit.unitId}`,
          points:
            Math.abs(childX - px) < 0.5
              ? [
                  [childX, childTopY],
                  [px, parentBottomY],
                ]
              : [
                  [childX, childTopY],
                  [childX, routeY],
                  [px, routeY],
                  [px, parentBottomY],
                ],
          kind: "lineage",
          fromCharId: childMember.charId,
          toCharIds: parentIds,
          side: childMember.side,
        });
      } else {
        const pLeftX = memberX(pUnit, 0);
        const pRightX = memberX(pUnit, 1);
        const pLeftId = pUnit.members[0].charId;
        const pRightId = pUnit.members[1].charId;

        joints.push({
          id: `joint-${childMember.instanceId}`,
          x: pUnit.x,
          y: pBusY,
          parentIds: [pLeftId, pRightId],
          childId: childMember.charId,
        });

        // Clean orthogonal route from child top up to parent couple's union joint
        edges.push({
          id: `${childMember.instanceId}->bus`,
          points:
            Math.abs(childX - pUnit.x) < 0.5
              ? [
                  [childX, childTopY],
                  [pUnit.x, pBusY],
                ]
              : [
                  [childX, childTopY],
                  [childX, routeY],
                  [pUnit.x, routeY],
                  [pUnit.x, pBusY],
                ],
          kind: "lineage",
          fromCharId: childMember.charId,
          toCharIds: [pLeftId, pRightId],
          side: childMember.side,
        });

        edges.push({
          id: `${childMember.instanceId}->${pUnit.members[0].instanceId}`,
          points: [
            [pUnit.x, pBusY],
            [pLeftX, pBusY],
            [pLeftX, parentBottomY],
          ],
          kind: "union",
          fromCharId: childMember.charId,
          toCharIds: [pLeftId],
          side: childMember.side,
        });

        edges.push({
          id: `${childMember.instanceId}->${pUnit.members[1].instanceId}`,
          points: [
            [pUnit.x, pBusY],
            [pRightX, pBusY],
            [pRightX, parentBottomY],
          ],
          kind: "union",
          fromCharId: childMember.charId,
          toCharIds: [pRightId],
          side: childMember.side,
        });
      }

      collectUnit(pUnit, [...ancestorTrail, childMember.charId]);
    }
  }

  collectUnit(topRootCouple, [...rootPair.ids]);

  const generations: GenerationBand[] = [];
  for (let d = 0; d <= maxDepth; d++) {
    generations.push({
      depth: d,
      y: depthToY(d),
      label: GEN_LABELS[d] || `Gen -${d}`,
    });
  }

  const width = maxX - minX + PAD_LEFT + PAD_RIGHT;
  const height = maxDepth * levelH + CARD_H + PAD_TOP + PAD_BOTTOM;

  return {
    cards,
    edges,
    joints,
    generations,
    width,
    height,
    visibleCount: cards.length,
    maxDepth,
    rootCenterX,
    rootCenterY: rootY,
    paternalCenterX: memberX(topRootCouple, 0),
    maternalCenterX:
      topRootCouple.members.length > 1
        ? memberX(topRootCouple, 1)
        : topRootCouple.x,
  };
}
