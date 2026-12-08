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
  type LineageSide,
  type OrthogonalEdge,
  type TreeLayoutResult,
  type UnionJoint,
} from "./types";

interface CoupleUnit {
  unitId: string;
  depth: number;
  side: LineageSide;
  members: Array<{
    instanceId: string;
    charId: string;
    isExpanded: boolean;
    side: LineageSide;
  }>;
  parentUnits: Array<{
    fromMemberIdx: number;
    unit: CoupleUnit;
  }>;
  unitWidth: number;
  relX: number;
  x: number;
  contours: ContourMap;
}

function getMemberX(unit: CoupleUnit, idx: number): number {
  if (unit.members.length === 1) return unit.x;
  const offset = (CARD_W + COUPLE_GAP) / 2;
  return idx === 0 ? unit.x - offset : unit.x + offset;
}

/**
 * Coupled layout: every married Father + Mother pair stays fused side-by-side
 * (`COUPLE_GAP`), while orthogonal lineage lines fan out cleanly between generations.
 */
export function computeCoupledAncestryLayout(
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
    inheritedSide: LineageSide,
    forceExpand = false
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
        ? forceExpand
          ? true
          : manualOverrides[instanceId] !== undefined
            ? manualOverrides[instanceId]
            : defaultExp
        : false;
      const side: LineageSide =
        depth === 0 || (depth === 1 && inheritedSide === "root")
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

    let contours: ContourMap;
    if (parentUnits.length === 0) {
      contours = new Map([[0, [-halfW, halfW]]]);
    } else if (parentUnits.length === 1) {
      parentUnits[0].unit.relX = 0;
      contours = mergeContours(halfW, [
        { contours: parentUnits[0].unit.contours, offsetX: 0 },
      ]);
    } else {
      const [leftP, rightP] = parentUnits;
      const sep = computeMinSeparation(
        leftP.unit.contours,
        rightP.unit.contours,
        (leftP.unit.unitWidth + rightP.unit.unitWidth) / 2,
        MIN_COL_GAP + 10,
        MIN_COL_GAP + 6
      );
      leftP.unit.relX = -sep / 2;
      rightP.unit.relX = sep / 2;
      contours = mergeContours(halfW, [
        { contours: leftP.unit.contours, offsetX: leftP.unit.relX },
        { contours: rightP.unit.contours, offsetX: rightP.unit.relX },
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

  const hasSharedParents = rootPair.parentIds.length > 0;
  const isSeparateRoots =
    !hasSharedParents && rootPair.relation === "relatives";

  if (hasSharedParents) {
    for (const rid of rootPair.ids) {
      occurrenceCounts[rid] = (occurrenceCounts[rid] || 0) + 1;
    }
  }

  let rootUnits: CoupleUnit[];
  if (hasSharedParents) {
    rootUnits = [buildCoupleUnit(rootPair.parentIds, "root", 1, "root")];
  } else if (isSeparateRoots) {
    const leftUnit = buildCoupleUnit(
      [rootPair.ids[0]],
      "root",
      0,
      "paternal",
      true
    );
    const rightUnit = buildCoupleUnit(
      [rootPair.ids[1]],
      "root",
      0,
      "maternal",
      true
    );
    const sep = computeMinSeparation(
      leftUnit.contours,
      rightUnit.contours,
      CARD_W,
      96,
      MIN_COL_GAP + 36
    );
    leftUnit.relX = -sep / 2;
    rightUnit.relX = sep / 2;
    rootUnits = [leftUnit, rightUnit];
  } else {
    rootUnits = [buildCoupleUnit(rootPair.ids, "root", 0, "root", true)];
  }

  const topRootCouple = rootUnits[0];

  function assignRawX(unit: CoupleUnit, centerX: number) {
    unit.x = centerX + unit.relX;
    for (const pu of unit.parentUnits) assignRawX(pu.unit, unit.x);
  }
  for (const ru of rootUnits) assignRawX(ru, 0);

  const twinHalfSpan = CARD_W + COUPLE_GAP / 2;
  let minX = isSeparateRoots ? Infinity : -twinHalfSpan;
  let maxX = isSeparateRoots ? -Infinity : twinHalfSpan;
  let maxDepth = 0;

  function scanBounds(unit: CoupleUnit) {
    if (unit.depth > maxDepth) maxDepth = unit.depth;
    if (unit.x - unit.unitWidth / 2 < minX) minX = unit.x - unit.unitWidth / 2;
    if (unit.x + unit.unitWidth / 2 > maxX) maxX = unit.x + unit.unitWidth / 2;
    for (const pu of unit.parentUnits) scanBounds(pu.unit);
  }
  for (const ru of rootUnits) scanBounds(ru);

  const shiftX = PAD_LEFT - minX;
  function applyShift(unit: CoupleUnit) {
    unit.x += shiftX;
    for (const pu of unit.parentUnits) applyShift(pu.unit);
  }
  for (const ru of rootUnits) applyShift(ru);

  const rootCenterX = shiftX;
  const depthToY = (depth: number) =>
    PAD_TOP + (maxDepth - depth) * levelH + CARD_H / 2;

  const rootY = depthToY(0);
  const cards: LayoutCard[] = [];
  const edges: OrthogonalEdge[] = [];
  const joints: UnionJoint[] = [];

  if (hasSharedParents) {
    const { cards: rootCards, leftTwinX, rightTwinX } = buildRootPairCards(
      rootPair.ids,
      nodes,
      rootCenterX,
      rootY
    );
    cards.push(...rootCards);

    const [twinLeftId, twinRightId] = rootPair.ids;
    const { edge: twinBracket, twinBusY } = buildTwinBracketEdge(
      twinLeftId,
      twinRightId,
      leftTwinX,
      rightTwinX,
      rootY,
      12
    );
    edges.push(twinBracket);

    const d1BottomY = depthToY(1) + CARD_H / 2;
    const d1BusY = d1BottomY + 12;
    if (topRootCouple.members.length === 2) {
      const pLeftX = getMemberX(topRootCouple, 0);
      const pRightX = getMemberX(topRootCouple, 1);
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
  } else if (
    rootPair.relation === "spouses" &&
    topRootCouple.members.length === 2
  ) {
    const leftX = getMemberX(topRootCouple, 0);
    const rightX = getMemberX(topRootCouple, 1);
    edges.push({
      id: "root-spouse-bond",
      points: [
        [leftX + CARD_W / 2, rootY],
        [rightX - CARD_W / 2, rootY],
      ],
      kind: "union",
      fromCharId: topRootCouple.members[0].charId,
      toCharIds: [topRootCouple.members[1].charId],
      side: "root",
    });
  }

  function collectUnit(unit: CoupleUnit, ancestorTrail: string[]) {
    const y = depthToY(unit.depth);
    const childTopY = y - CARD_H / 2;
    const isRootUnit = unit.depth === 0;

    unit.members.forEach((m, idx) => {
      const char = nodes[m.charId];
      cards.push({
        instanceId: m.instanceId,
        charId: m.charId,
        character: char,
        x: getMemberX(unit, idx),
        y,
        depth: unit.depth,
        side: isRootUnit ? "root" : m.side,
        hasParents: char.parents.length > 0,
        isExpanded: m.isExpanded,
        hiddenAncestorsCount: m.isExpanded ? 0 : char.ancestorsCount,
        isDuplicate: (occurrenceCounts[m.charId] || 0) > 1,
        isRootTwin: isRootUnit,
        lineageIds: [...ancestorTrail, m.charId],
      });
    });

    for (const pu of unit.parentUnits) {
      const childMember = unit.members[pu.fromMemberIdx];
      const childX = getMemberX(unit, pu.fromMemberIdx);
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
        const pLeftX = getMemberX(pUnit, 0);
        const pRightX = getMemberX(pUnit, 1);
        const pLeftId = pUnit.members[0].charId;
        const pRightId = pUnit.members[1].charId;

        joints.push({
          id: `joint-${childMember.instanceId}`,
          x: pUnit.x,
          y: pBusY,
          parentIds: [pLeftId, pRightId],
          childId: childMember.charId,
        });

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

  for (const ru of rootUnits) {
    collectUnit(ru, hasSharedParents ? [...rootPair.ids] : []);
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
    paternalCenterX: isSeparateRoots
      ? rootUnits[0].x
      : getMemberX(topRootCouple, 0),
    maternalCenterX: isSeparateRoots
      ? (rootUnits[1]?.x ?? rootUnits[0].x)
      : topRootCouple.members.length > 1
        ? getMemberX(topRootCouple, 1)
        : topRootCouple.x,
  };
}
