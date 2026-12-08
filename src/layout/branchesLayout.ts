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
    side: "paternal" | "maternal",
    forceExpand = false
  ): Subtree {
    const instanceId = `${pathPrefix}/${charId}`;
    const char = nodes[charId];
    occurrenceCounts[charId] = (occurrenceCounts[charId] || 0) + 1;

    const hasParents = Boolean(char && char.parents.length > 0);
    const defaultExp = char ? isAutoExpanded(char, nodes, minWeight) : false;
    const isExpanded = hasParents
      ? forceExpand
        ? true
        : manualOverrides[instanceId] !== undefined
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

  const hasSharedParents = rootPair.parentIds.length > 0;
  const isSeparateRoots =
    !hasSharedParents && rootPair.relation === "relatives";

  if (!isSeparateRoots) {
    for (const rid of rootPair.ids) {
      occurrenceCounts[rid] = (occurrenceCounts[rid] || 0) + 1;
    }
  }

  // Shared-parent siblings vs coupled spouses vs separate relative roots
  let paternalTree: Subtree | null = null;
  let maternalTree: Subtree | null = null;
  let rootParents: Subtree[] = [];
  let separateRootTrees: Subtree[] = [];
  let independentRootGroups: Array<{
    rootId: string;
    side: "paternal" | "maternal";
    parents: Subtree[];
  }> = [];

  if (hasSharedParents) {
    const [paternalId, maternalId] = rootPair.parentIds;
    paternalTree = nodes[paternalId]
      ? buildSubtree(paternalId, "root", 1, "paternal")
      : null;
    maternalTree = nodes[maternalId]
      ? buildSubtree(maternalId, "root", 1, "maternal")
      : null;

    rootParents = [paternalTree, maternalTree].filter(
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
  } else if (isSeparateRoots) {
    const [leftRootId, rightRootId] = rootPair.ids;
    const leftTree = buildSubtree(leftRootId, "root", 0, "paternal", true);
    const rightTree = buildSubtree(rightRootId, "root", 0, "maternal", true);
    const sep = computeMinSeparation(
      leftTree.contours,
      rightTree.contours,
      CARD_W,
      96,
      MIN_COL_GAP + 36
    );
    leftTree.relX = -sep / 2;
    rightTree.relX = sep / 2;
    separateRootTrees = [leftTree, rightTree];
    rootParents = separateRootTrees;
  } else {
    const [leftRootId, rightRootId] = rootPair.ids;
    const buildGroup = (
      rootId: string,
      side: "paternal" | "maternal"
    ): { parents: Subtree[]; contours: ContourMap } => {
      const char = nodes[rootId];
      const pTrees = (char?.parents ?? [])
        .filter((pid) => Boolean(nodes[pid]))
        .map((pid) => buildSubtree(pid, `root/${rootId}`, 1, side));
      if (pTrees.length === 0) {
        return { parents: [], contours: new Map([[0, [-CARD_W / 2, CARD_W / 2]]]) };
      }
      if (pTrees.length === 1) {
        pTrees[0].relX = 0;
        return { parents: pTrees, contours: pTrees[0].contours };
      }
      const [pL, pR] = pTrees;
      const sep = computeMinSeparation(
        pL.contours,
        pR.contours,
        CARD_W,
        COUPLE_GAP,
        MIN_COL_GAP
      );
      pL.relX = -sep / 2;
      pR.relX = sep / 2;
      const merged: ContourMap = new Map();
      for (const { c, off } of [
        { c: pL.contours, off: pL.relX },
        { c: pR.contours, off: pR.relX },
      ]) {
        for (const [d, [l, r]] of c.entries()) {
          const prev = merged.get(d);
          merged.set(
            d,
            prev ? [Math.min(prev[0], l + off), Math.max(prev[1], r + off)] : [l + off, r + off]
          );
        }
      }
      return { parents: pTrees, contours: merged };
    };

    const leftG = buildGroup(leftRootId, "paternal");
    const rightG = buildGroup(rightRootId, "maternal");
    const groupSep = computeMinSeparation(
      leftG.contours,
      rightG.contours,
      CARD_W,
      26,
      MIN_COL_GAP + 8
    );

    for (const p of leftG.parents) p.relX -= groupSep / 2;
    for (const p of rightG.parents) p.relX += groupSep / 2;

    independentRootGroups = [
      { rootId: leftRootId, side: "paternal", parents: leftG.parents },
      { rootId: rightRootId, side: "maternal", parents: rightG.parents },
    ];
    rootParents = [...leftG.parents, ...rightG.parents];
  }

  function assignRawX(node: Subtree, parentX: number) {
    node.x = parentX + node.relX;
    for (const p of node.parents) assignRawX(p, node.x);
  }
  for (const rp of rootParents) assignRawX(rp, 0);

  const twinHalfSpan = CARD_W + COUPLE_GAP / 2;
  let minX = isSeparateRoots ? Infinity : -twinHalfSpan;
  let maxX = isSeparateRoots ? -Infinity : twinHalfSpan;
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
  const cards: LayoutCard[] = [];
  const edges: OrthogonalEdge[] = [];
  const joints: UnionJoint[] = [];

  let leftTwinX = rootCenterX - (CARD_W + COUPLE_GAP) / 2;
  let rightTwinX = rootCenterX + (CARD_W + COUPLE_GAP) / 2;
  if (!isSeparateRoots) {
    const built = buildRootPairCards(rootPair.ids, nodes, rootCenterX, rootY);
    cards.push(...built.cards);
    leftTwinX = built.leftTwinX;
    rightTwinX = built.rightTwinX;
  }

  const [twinLeftId, twinRightId] = rootPair.ids;

  if (hasSharedParents) {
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
  } else if (!isSeparateRoots) {
    if (rootPair.relation === "spouses") {
      edges.push({
        id: "root-spouse-bond",
        points: [
          [leftTwinX + CARD_W / 2, rootY],
          [rightTwinX - CARD_W / 2, rootY],
        ],
        kind: "union",
        fromCharId: twinLeftId,
        toCharIds: [twinRightId],
        side: "root",
      });
    }

    const rootTopY = rootY - CARD_H / 2;
    const parentBottomY = depthToY(1) + CARD_H / 2;
    const busY = parentBottomY + 14;
    const routeY = (rootTopY + busY) / 2;

    independentRootGroups.forEach((group, idx) => {
      const childX = idx === 0 ? leftTwinX : rightTwinX;
      if (group.parents.length === 1) {
        const p = group.parents[0];
        edges.push({
          id: `root/${group.rootId}->${p.instanceId}`,
          points:
            Math.abs(childX - p.x) < 0.5
              ? [
                  [childX, rootTopY],
                  [p.x, parentBottomY],
                ]
              : [
                  [childX, rootTopY],
                  [childX, routeY],
                  [p.x, routeY],
                  [p.x, parentBottomY],
                ],
          kind: "lineage",
          fromCharId: group.rootId,
          toCharIds: [p.charId],
          side: group.side,
        });
      } else if (group.parents.length === 2) {
        const [pLeft, pRight] = group.parents;
        const midX = (pLeft.x + pRight.x) / 2;
        joints.push({
          id: `joint-root/${group.rootId}`,
          x: midX,
          y: busY,
          parentIds: [pLeft.charId, pRight.charId],
          childId: group.rootId,
        });
        edges.push({
          id: `root/${group.rootId}->bus`,
          points:
            Math.abs(childX - midX) < 0.5
              ? [
                  [childX, rootTopY],
                  [midX, busY],
                ]
              : [
                  [childX, rootTopY],
                  [childX, routeY],
                  [midX, routeY],
                  [midX, busY],
                ],
          kind: "lineage",
          fromCharId: group.rootId,
          toCharIds: [pLeft.charId, pRight.charId],
          side: group.side,
        });
        edges.push({
          id: `root/${group.rootId}->${pLeft.instanceId}`,
          points: [
            [midX, busY],
            [pLeft.x, busY],
            [pLeft.x, parentBottomY],
          ],
          kind: "union",
          fromCharId: group.rootId,
          toCharIds: [pLeft.charId],
          side: group.side,
        });
        edges.push({
          id: `root/${group.rootId}->${pRight.instanceId}`,
          points: [
            [midX, busY],
            [pRight.x, busY],
            [pRight.x, parentBottomY],
          ],
          kind: "union",
          fromCharId: group.rootId,
          toCharIds: [pRight.charId],
          side: group.side,
        });
      }
    });
  }

  function collect(node: Subtree, ancestorTrail: string[]) {
    const char = nodes[node.charId];
    const y = depthToY(node.depth);
    const trail = [...ancestorTrail, node.charId];

    const isRootNode = node.depth === 0;
    cards.push({
      instanceId: node.instanceId,
      charId: node.charId,
      character: char,
      x: node.x,
      y,
      depth: node.depth,
      side: isRootNode ? "root" : node.side,
      hasParents: char.parents.length > 0,
      isExpanded: node.isExpanded,
      hiddenAncestorsCount: node.isExpanded ? 0 : char.ancestorsCount,
      isDuplicate: (occurrenceCounts[node.charId] || 0) > 1,
      isRootTwin: isRootNode,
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

  if (hasSharedParents) {
    for (const rp of rootParents) collect(rp, [...rootPair.ids]);
  } else if (isSeparateRoots) {
    for (const rt of separateRootTrees) collect(rt, []);
  } else {
    for (const group of independentRootGroups) {
      for (const rp of group.parents) collect(rp, [group.rootId]);
    }
  }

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
