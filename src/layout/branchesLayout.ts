import type { AncestryTreeData } from "../types";
import { computeMinSeparation, mergeContours } from "./contours";
import {
  buildGenerationBands,
  buildRootPairCards,
  buildTwinBracketEdge,
} from "./geometry";
import { isAutoExpanded } from "./lineage";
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
  type LayoutCard,
  type OrthogonalEdge,
  type TreeLayoutResult,
  type UnionJoint,
} from "./types";

interface Subtree {
  instanceId: string;
  charId: string;
  depth: number;
  side: "paternal" | "maternal";
  isExpanded: boolean;
  parents: Subtree[];
  relX: number;
  x: number;
  contours: ContourMap;
}

/**
 * Branch-centered layout: each ancestor's paternal/maternal subtrees are packed
 * symmetrically above that character with zero overlaps.
 */
export function computeBranchesAncestryLayout(
  data: AncestryTreeData,
  minWeight: number,
  manualOverrides: Record<string, boolean>,
  customLevelH?: number
): TreeLayoutResult {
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
    let contours: ContourMap;

    if (parentTrees.length === 0) {
      contours = new Map([[0, [-halfW, halfW]]]);
    } else if (parentTrees.length === 1) {
      parentTrees[0].relX = 0;
      contours = mergeContours(halfW, [
        { contours: parentTrees[0].contours, offsetX: 0 },
      ]);
    } else {
      const [left, right] = parentTrees;
      const sep = computeMinSeparation(
        left.contours,
        right.contours,
        CARD_W,
        COUPLE_GAP,
        MIN_COL_GAP
      );
      left.relX = -sep / 2;
      right.relX = sep / 2;
      contours = mergeContours(halfW, [
        { contours: left.contours, offsetX: left.relX },
        { contours: right.contours, offsetX: right.relX },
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

  if (paternalTree && maternalTree) {
    const sep = computeMinSeparation(
      paternalTree.contours,
      maternalTree.contours,
      CARD_W,
      26,
      MIN_COL_GAP
    );
    paternalTree.relX = -sep / 2;
    maternalTree.relX = sep / 2;
  } else if (rootParents.length === 1) {
    rootParents[0].relX = 0;
  }

  function assignRawX(node: Subtree, parentX: number) {
    node.x = parentX + node.relX;
    for (const p of node.parents) assignRawX(p, node.x);
  }
  for (const rp of rootParents) assignRawX(rp, 0);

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

  const rootY = depthToY(0);
  const { cards: rootCards, leftTwinX, rightTwinX } = buildRootPairCards(
    rootPair.ids,
    nodes,
    rootCenterX,
    rootY
  );
  const cards: LayoutCard[] = [...rootCards];
  const edges: OrthogonalEdge[] = [];
  const joints: UnionJoint[] = [];

  const [twinLeftId, twinRightId] = rootPair.ids;
  const { edge: twinBracket, twinBusY } = buildTwinBracketEdge(
    twinLeftId,
    twinRightId,
    leftTwinX,
    rightTwinX,
    rootY,
    14
  );
  edges.push(twinBracket);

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

  return {
    cards,
    edges,
    joints,
    generations: buildGenerationBands(maxDepth, depthToY),
    width: maxX - minX + PAD_LEFT + PAD_RIGHT,
    height: maxDepth * levelH + CARD_H + PAD_TOP + PAD_BOTTOM,
    visibleCount: cards.length,
    maxDepth,
    rootCenterX,
    rootCenterY: rootY,
    paternalCenterX: paternalTree ? paternalTree.x : rootCenterX - 120,
    maternalCenterX: maternalTree ? maternalTree.x : rootCenterX + 120,
  };
}
