import type { CharacterNode } from "../types";
import { getGenerationLabel } from "./lineage";
import {
  CARD_H,
  CARD_W,
  COUPLE_GAP,
  type GenerationBand,
  type HighlightState,
  type LayoutCard,
  type OrthogonalEdge,
  type RelatedLineage,
  type UnionJoint,
} from "./types";

export function buildRootPairCards(
  rootPairIds: string[],
  nodes: Record<string, CharacterNode>,
  rootCenterX: number,
  rootY: number
): { cards: LayoutCard[]; leftTwinX: number; rightTwinX: number } {
  const leftTwinX = rootCenterX - (CARD_W + COUPLE_GAP) / 2;
  const rightTwinX = rootCenterX + (CARD_W + COUPLE_GAP) / 2;
  const [twinLeftId, twinRightId] = rootPairIds;
  const cards: LayoutCard[] = [];

  const entries: Array<[string, number]> = [
    [twinLeftId, leftTwinX],
    [twinRightId, rightTwinX],
  ];

  for (const [charId, x] of entries) {
    const character = nodes[charId];
    if (!character) continue;
    cards.push({
      instanceId: `root/${charId}`,
      charId,
      character,
      x,
      y: rootY,
      depth: 0,
      side: "root",
      hasParents: true,
      isExpanded: true,
      hiddenAncestorsCount: 0,
      isDuplicate: false,
      isRootTwin: true,
      lineageIds: [charId],
    });
  }

  return { cards, leftTwinX, rightTwinX };
}

export function buildTwinBracketEdge(
  twinLeftId: string,
  twinRightId: string,
  leftTwinX: number,
  rightTwinX: number,
  rootY: number,
  busOffset: number
): { edge: OrthogonalEdge; twinBusY: number } {
  const rootTopY = rootY - CARD_H / 2;
  const twinBusY = rootTopY - busOffset;
  return {
    twinBusY,
    edge: {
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
    },
  };
}

export function buildGenerationBands(
  maxDepth: number,
  depthToY: (depth: number) => number
): GenerationBand[] {
  const generations: GenerationBand[] = [];
  for (let d = 0; d <= maxDepth; d++) {
    generations.push({
      depth: d,
      y: depthToY(d),
      label: getGenerationLabel(d, "compact"),
    });
  }
  return generations;
}

/**
 * Converts an orthogonal polyline into an SVG path string with optional
 * quadratic-bezier rounded corners.
 */
export function buildEdgePath(
  points: Array<[number, number]>,
  rounded = true,
  radius = 10
): string {
  if (points.length === 0) return "";
  if (!rounded || points.length <= 2) {
    return points
      .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`)
      .join(" ");
  }

  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];

    const dx1 = x1 - x0;
    const dy1 = y1 - y0;
    const len1 = Math.hypot(dx1, dy1);
    const dx2 = x2 - x1;
    const dy2 = y2 - y1;
    const len2 = Math.hypot(dx2, dy2);

    const r = Math.min(radius, len1 / 2, len2 / 2);
    if (r < 0.5) {
      d += ` L ${x1} ${y1}`;
      continue;
    }

    const sx = x1 - (dx1 / len1) * r;
    const sy = y1 - (dy1 / len1) * r;
    const ex = x1 + (dx2 / len2) * r;
    const ey = y1 + (dy2 / len2) * r;

    d += ` L ${sx} ${sy} Q ${x1} ${y1} ${ex} ${ey}`;
  }

  const [lx, ly] = points[points.length - 1];
  d += ` L ${lx} ${ly}`;
  return d;
}

export function getEdgeHighlight(
  edge: OrthogonalEdge,
  related: RelatedLineage | null,
  rootIds: readonly string[]
): HighlightState {
  if (!related) return "none";

  const hasAnyRoot = rootIds.some((id) => related.all.has(id));
  const selfIsRoot = rootIds.includes(related.selfId);

  if (edge.id === "twin-bracket") {
    const allRoots = rootIds.every((id) => related.all.has(id));
    return allRoots ? "descendant" : "none";
  }

  if (edge.id === "root-stem") {
    const hasParent = edge.toCharIds.some((id) => related.all.has(id));
    if (!hasAnyRoot || !hasParent) return "none";
    return selfIsRoot ? "ancestor" : "descendant";
  }

  const isSharedRootEdge =
    edge.id === "root-to-paternal" || edge.id === "root-to-maternal";
  const fromIn = isSharedRootEdge
    ? hasAnyRoot
    : related.all.has(edge.fromCharId);
  const matchingTargets = edge.toCharIds.filter((id) => related.all.has(id));
  if (!fromIn || matchingTargets.length === 0) return "none";

  if (
    edge.fromCharId === related.selfId ||
    matchingTargets.some((id) => related.ancestors.has(id))
  ) {
    return "ancestor";
  }
  return "descendant";
}

export function getJointHighlight(
  joint: UnionJoint,
  related: RelatedLineage | null,
  rootIds: readonly string[]
): HighlightState {
  if (!related) return "none";

  const childIn =
    joint.id === "joint-root-parents"
      ? rootIds.some((id) => related.all.has(id))
      : related.all.has(joint.childId);
  const parentIn = joint.parentIds.some((id) => related.all.has(id));
  if (!childIn || !parentIn) return "none";

  if (
    joint.childId === related.selfId ||
    joint.parentIds.some((id) => related.ancestors.has(id))
  ) {
    return "ancestor";
  }
  return "descendant";
}
