import type { CharacterNode } from "../types";

export const CARD_W = 152;
export const CARD_H = 52;
export const COUPLE_GAP = 10;
export const MIN_COL_GAP = 14;
export const LEVEL_H = 96;
export const PAD_LEFT = 78; // leaves clean breathing room for left generation rail
export const PAD_RIGHT = 16;
export const PAD_TOP = 24;
export const PAD_BOTTOM = 38;

export type LayoutMode = "couples" | "branches";
export type LineageSide = "root" | "paternal" | "maternal";
export type HighlightState = "none" | "ancestor" | "descendant";
export type ContourMap = Map<number, [number, number]>;

export interface LayoutCard {
  instanceId: string;
  charId: string;
  character: CharacterNode;
  x: number; // center X
  y: number; // center Y
  depth: number;
  side: LineageSide;
  hasParents: boolean;
  isExpanded: boolean;
  hiddenAncestorsCount: number;
  isDuplicate: boolean;
  isRootTwin?: boolean;
  lineageIds: string[];
}

export interface OrthogonalEdge {
  id: string;
  points: Array<[number, number]>; // strictly horizontal/vertical polyline
  kind: "lineage" | "union";
  fromCharId: string;
  toCharIds: string[];
  side: LineageSide;
}

export interface UnionJoint {
  id: string;
  x: number;
  y: number;
  parentIds: string[];
  childId: string;
}

export interface GenerationBand {
  depth: number;
  y: number; // center Y of cards in this generation
  label: string;
}

export interface RelatedLineage {
  selfId: string;
  ancestors: Set<string>;
  descendants: Set<string>;
  all: Set<string>;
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
