import type { AncestryTreeData } from "../types";
import { computeBranchesAncestryLayout } from "./branchesLayout";
import { computeCoupledAncestryLayout } from "./couplesLayout";
import { computeDescendantsLayout } from "./descendantsLayout";
import type { LayoutMode, TreeLayoutResult } from "./types";

export {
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
  type HighlightState,
  type LayoutCard,
  type LayoutMode,
  type LineageSide,
  type OrthogonalEdge,
  type RelatedLineage,
  type TreeLayoutResult,
  type UnionJoint,
} from "./types";

export {
  computeRelatedLineage,
  findPathToAncestor,
  getGenerationLabel,
  isAutoExpanded,
  searchCharacters,
} from "./lineage";

export {
  buildEdgePath,
  getEdgeHighlight,
  getJointHighlight,
} from "./geometry";

export {
  buildMobileLadderLevels,
  pickDefaultActiveIndex,
  type LadderSourceSlot,
  type MobileGenerationLevel,
} from "./mobileLadder";

export function computeAncestryLayout(
  data: AncestryTreeData,
  minWeight: number,
  manualOverrides: Record<string, boolean>,
  customLevelH?: number,
  mode: LayoutMode = "branches"
): TreeLayoutResult {
  if (data.direction === "descendants-down") {
    return computeDescendantsLayout(
      data,
      minWeight,
      manualOverrides,
      customLevelH
    );
  }
  if (mode === "couples") {
    return computeCoupledAncestryLayout(
      data,
      minWeight,
      manualOverrides,
      customLevelH
    );
  }
  return computeBranchesAncestryLayout(
    data,
    minWeight,
    manualOverrides,
    customLevelH
  );
}
