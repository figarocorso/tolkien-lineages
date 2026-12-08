import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  RotateCcw,
  Plus,
  Minus,
  Repeat2,
  ArrowUp,
  Maximize2,
  LocateFixed,
} from "lucide-react";
import {
  CARD_H,
  CARD_W,
  LEVEL_H,
  PAD_BOTTOM,
  PAD_TOP,
  computeAncestryLayout,
  computeRelatedLineage,
} from "../utils/treeLayout";
import type { AncestryTreeData, CharacterNode } from "../types";
import { getHouseStyle } from "../utils/houseTheme";
import { HouseSigil } from "./HouseSigil";

import type {
  LayoutCard,
  LayoutMode,
  OrthogonalEdge,
  UnionJoint,
} from "../utils/treeLayout";

interface AncestryTreeProps {
  treeData: AncestryTreeData;
  minWeight: number;
  layoutMode: LayoutMode;
  manualOverrides: Record<string, boolean>;
  allNodes: Record<string, CharacterNode>;
  selectedCharId: string | null;
  highlightedIds: Set<string>;
  onSelectChar: (charId: string) => void;
  onClearSelection: () => void;
  onToggleBranch: (instanceId: string, currentlyExpanded: boolean) => void;
  onResetBranches: () => void;
  hasManualOverrides: boolean;
}

const LEGEND_ITEMS = [
  { group: "halfelven", label: "Peredhil" },
  { group: "noldor", label: "Noldor" },
  { group: "vanyar", label: "Vanyar" },
  { group: "sindar", label: "Sindar" },
  { group: "maia", label: "Maiar" },
  { group: "beor", label: "Casa de Bëor" },
  { group: "hador", label: "Casa de Hador" },
  { group: "haladin", label: "Haladin" },
];

function buildEdgePath(
  points: Array<[number, number]>,
  rounded: boolean,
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

function shortRole(card: LayoutCard): string {
  const raw =
    card.character.roleTag || card.character.title || card.character.groupLabel;
  const parts = raw.split("·").map((s) => s.trim());
  if (parts[0].length <= 24) return parts[0];
  return raw;
}

interface CameraState {
  x: number;
  y: number;
  scale: number;
}

const MOBILE_BREAKPOINT = 768;

export function AncestryTree({
  treeData,
  minWeight,
  layoutMode,
  manualOverrides,
  allNodes,
  selectedCharId,
  highlightedIds,
  onSelectChar,
  onClearSelection,
  onToggleBranch,
  onResetBranches,
  hasManualOverrides,
}: AncestryTreeProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ w: 1280, h: 720 });
  const [hoveredCharId, setHoveredCharId] = useState<string | null>(null);
  const [camera, setCamera] = useState<CameraState>({ x: 0, y: 0, scale: 0.85 });
  const [isAnimatingCamera, setIsAnimatingCamera] = useState(false);

  // Active pointers for smooth 1-finger pan & 2-finger pinch-to-zoom on mobile
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    isDragging: boolean;
    didMove: boolean;
    startX: number;
    startY: number;
    startCam: CameraState;
    pinchStartDist: number;
    pinchStartMidX: number;
    pinchStartMidY: number;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const initializedMobileRef = useRef(false);

  const isMobile = viewportSize.w <= MOBILE_BREAKPOINT;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      setViewportSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute adaptive vertical generation spacing so the tree uses available
  // vertical space naturally on desktop, and stays crisp & balanced on mobile.
  const layout = useMemo(() => {
    const base = computeAncestryLayout(
      treeData,
      minWeight,
      manualOverrides,
      undefined,
      layoutMode
    );
    if (base.maxDepth === 0) return base;
    if (isMobile) {
      return computeAncestryLayout(
        treeData,
        minWeight,
        manualOverrides,
        104,
        layoutMode
      );
    }
    const availW = Math.max(240, viewportSize.w - 12);
    const availH = Math.max(200, viewportSize.h - 12);
    const desiredHeight = base.width * (availH / availW);
    const idealLevelH =
      (desiredHeight - CARD_H - PAD_TOP - PAD_BOTTOM) / base.maxDepth;
    const clampedLevelH = Math.round(Math.min(144, Math.max(82, idealLevelH)));
    if (Math.abs(clampedLevelH - LEVEL_H) <= 2) return base;
    return computeAncestryLayout(
      treeData,
      minWeight,
      manualOverrides,
      clampedLevelH,
      layoutMode
    );
  }, [treeData, minWeight, manualOverrides, viewportSize, layoutMode, isMobile]);

  // Fit-all scale for desktop auto-fit and mobile "Ver todo" button.
  const fitScale = useMemo(() => {
    const availW = Math.max(240, viewportSize.w - 12);
    const availH = Math.max(200, viewportSize.h - 12);
    const sx = availW / layout.width;
    const sy = availH / layout.height;
    return Math.min(2.2, Math.max(0.2, Math.min(sx, sy)));
  }, [viewportSize, layout.width, layout.height]);

  const minMobileScale = useMemo(
    () => Math.min(0.28, fitScale * 0.92),
    [fitScale]
  );
  const maxMobileScale = 1.65;

  const clampCamera = useCallback(
    (cam: CameraState, sheetOpen = false): CameraState => {
      const scale = Math.min(maxMobileScale, Math.max(minMobileScale, cam.scale));
      const contentW = layout.width * scale;
      const contentH = layout.height * scale;
      const marginX = Math.min(120, viewportSize.w * 0.35);
      const topMargin = Math.min(160, viewportSize.h * 0.35);
      const bottomMargin = sheetOpen
        ? Math.max(260, viewportSize.h * 0.62)
        : Math.min(160, viewportSize.h * 0.35);

      let x = cam.x;
      let y = cam.y;

      if (contentW <= viewportSize.w) {
        x = (viewportSize.w - contentW) / 2;
      } else {
        const minX = viewportSize.w - contentW - marginX;
        const maxX = marginX;
        x = Math.min(maxX, Math.max(minX, x));
      }

      if (contentH <= viewportSize.h && !sheetOpen) {
        y = (viewportSize.h - contentH) / 2;
      } else {
        const minY = viewportSize.h - contentH - bottomMargin;
        const maxY = topMargin;
        y = Math.min(maxY, Math.max(minY, y));
      }

      return { x, y, scale };
    },
    [layout.width, layout.height, viewportSize.w, viewportSize.h, minMobileScale]
  );

  // Comfortable readable mobile camera anchored on Elros & Elrond at the bottom
  const getRootFocusCamera = useCallback((): CameraState => {
    const readableScale = Math.min(
      0.96,
      Math.max(0.76, (viewportSize.w - 32) / 410)
    );
    const x = viewportSize.w / 2 - layout.rootCenterX * readableScale;
    const bottomPad = 72;
    const y = viewportSize.h - bottomPad - layout.height * readableScale;
    return clampCamera({ x, y, scale: readableScale });
  }, [viewportSize.w, viewportSize.h, layout.rootCenterX, layout.height, clampCamera]);

  const getFitAllCamera = useCallback((): CameraState => {
    const pad = 16;
    const sx = Math.max(200, viewportSize.w - pad) / layout.width;
    const sy = Math.max(180, viewportSize.h - pad) / layout.height;
    const scale = Math.min(1.1, Math.max(minMobileScale, Math.min(sx, sy)));
    const x = (viewportSize.w - layout.width * scale) / 2;
    const y = (viewportSize.h - layout.height * scale) / 2;
    return { x, y, scale };
  }, [viewportSize.w, viewportSize.h, layout.width, layout.height, minMobileScale]);

  const animateCameraTo = useCallback((next: CameraState) => {
    setIsAnimatingCamera(true);
    setCamera(next);
  }, []);

  // Initialize mobile camera centered on Elros & Elrond when entering mobile or changing preset/mode
  useEffect(() => {
    if (!isMobile || viewportSize.w === 0 || viewportSize.h === 0) return;
    if (!initializedMobileRef.current) {
      initializedMobileRef.current = true;
      setIsAnimatingCamera(false);
      setCamera(getRootFocusCamera());
    } else {
      animateCameraTo(getRootFocusCamera());
    }
  }, [isMobile, minWeight, layoutMode, getRootFocusCamera, animateCameraTo, viewportSize.w, viewportSize.h]);

  // Auto-pan to selected character on mobile so it stays visible above the bottom sheet
  useEffect(() => {
    if (!isMobile || !selectedCharId) return;
    const targetCard = layout.cards.find((c) => c.charId === selectedCharId);
    if (!targetCard) return;
    setCamera((prev) => {
      const targetScale = Math.max(prev.scale, 0.82);
      const targetX = viewportSize.w / 2 - targetCard.x * targetScale;
      // Place in upper ~28% of viewport so it sits cleanly above the 52dvh bottom sheet
      const targetY = viewportSize.h * 0.26 - targetCard.y * targetScale;
      setIsAnimatingCamera(true);
      return clampCamera({ x: targetX, y: targetY, scale: targetScale }, true);
    });
  }, [isMobile, selectedCharId, layout.cards, viewportSize.w, viewportSize.h, clampCamera]);

  // Auto-pan to first search match on mobile
  useEffect(() => {
    if (!isMobile || highlightedIds.size === 0) return;
    const matchCard = layout.cards.find((c) => highlightedIds.has(c.charId));
    if (!matchCard) return;
    setCamera((prev) => {
      const targetScale = Math.max(prev.scale, 0.82);
      const targetX = viewportSize.w / 2 - matchCard.x * targetScale;
      const targetY = viewportSize.h * 0.45 - matchCard.y * targetScale;
      setIsAnimatingCamera(true);
      return clampCamera({ x: targetX, y: targetY, scale: targetScale });
    });
  }, [isMobile, highlightedIds, layout.cards, viewportSize.w, viewportSize.h, clampCamera]);

  const handleZoomBy = useCallback(
    (factor: number) => {
      setIsAnimatingCamera(true);
      setCamera((prev) => {
        const nextScale = Math.min(
          maxMobileScale,
          Math.max(minMobileScale, prev.scale * factor)
        );
        const cx = viewportSize.w / 2;
        const cy = viewportSize.h / 2;
        const ratio = nextScale / prev.scale;
        const nextX = cx - (cx - prev.x) * ratio;
        const nextY = cy - (cy - prev.y) * ratio;
        return clampCamera({ x: nextX, y: nextY, scale: nextScale });
      });
    },
    [viewportSize.w, viewportSize.h, minMobileScale, clampCamera]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobile) return;
    // Ignore clicks on floating controls
    if ((e.target as HTMLElement).closest(".mobile-canvas-controls")) return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setIsAnimatingCamera(false);

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      gestureRef.current = {
        isDragging: true,
        didMove: false,
        startX: pts[0].x,
        startY: pts[0].y,
        startCam: camera,
        pinchStartDist: 0,
        pinchStartMidX: 0,
        pinchStartMidY: 0,
      };
    } else if (pts.length === 2) {
      const rect = viewportRef.current?.getBoundingClientRect();
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const midX = (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0);
      const midY = (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0);
      gestureRef.current = {
        isDragging: true,
        didMove: true,
        startX: midX,
        startY: midY,
        startCam: camera,
        pinchStartDist: Math.max(10, Math.hypot(dx, dy)),
        pinchStartMidX: midX,
        pinchStartMidY: midY,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobile || !pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;
    if (!g) return;

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      const dx = pts[0].x - g.startX;
      const dy = pts[0].y - g.startY;
      if (!g.didMove && Math.hypot(dx, dy) > 8) {
        g.didMove = true;
        suppressClickRef.current = true;
      }
      if (g.didMove) {
        setCamera(
          clampCamera(
            {
              x: g.startCam.x + dx,
              y: g.startCam.y + dy,
              scale: g.startCam.scale,
            },
            Boolean(selectedCharId)
          )
        );
      }
    } else if (pts.length >= 2) {
      const rect = viewportRef.current?.getBoundingClientRect();
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.max(10, Math.hypot(dx, dy));
      const midX = (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0);
      const midY = (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0);

      const scaleFactor = dist / Math.max(10, g.pinchStartDist);
      const nextScale = Math.min(
        maxMobileScale,
        Math.max(minMobileScale, g.startCam.scale * scaleFactor)
      );
      const ratio = nextScale / g.startCam.scale;
      const nextX =
        midX - (g.pinchStartMidX - g.startCam.x) * ratio;
      const nextY =
        midY - (g.pinchStartMidY - g.startCam.y) * ratio;

      suppressClickRef.current = true;
      setCamera(
        clampCamera(
          { x: nextX, y: nextY, scale: nextScale },
          Boolean(selectedCharId)
        )
      );
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobile) return;
    pointersRef.current.delete(e.pointerId);

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      // Seamlessly transition from 2-finger pinch back to 1-finger pan
      gestureRef.current = {
        isDragging: true,
        didMove: true,
        startX: pts[0].x,
        startY: pts[0].y,
        startCam: camera,
        pinchStartDist: 0,
        pinchStartMidX: 0,
        pinchStartMidY: 0,
      };
    } else {
      gestureRef.current = null;
      if (suppressClickRef.current) {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
      }
    }
  };

  // Persistent highlight on click (stays active while CharacterDrawer is open),
  // or preview on hover when nothing is selected.
  const focusCharId = selectedCharId ?? hoveredCharId;

  const related = useMemo(() => {
    if (!focusCharId) return null;
    return computeRelatedLineage(focusCharId, allNodes);
  }, [focusCharId, allNodes]);

  const scaledW = Math.round(layout.width * fitScale);
  const scaledH = Math.round(layout.height * fitScale);

  const getEdgeHighlight = (
    edge: OrthogonalEdge
  ): "none" | "ancestor" | "descendant" => {
    if (!related) return "none";

    // Special case: twin bracket between Elrond & Elros
    if (edge.id === "twin-bracket") {
      const bothTwins =
        related.all.has("elrond") && related.all.has("elros");
      if (bothTwins) return "descendant";
      return "none";
    }

    // Special case: root stem connects Elrond/Elros up to Eärendil/Elwing
    if (edge.id === "root-stem") {
      const hasRoot = related.all.has("elrond") || related.all.has("elros");
      const hasParent = edge.toCharIds.some((id) => related.all.has(id));
      if (!hasRoot || !hasParent) return "none";
      if (related.selfId === "elrond" || related.selfId === "elros") {
        return "ancestor";
      }
      return "descendant";
    }

    const fromIn =
      edge.fromCharId === "elrond" || edge.fromCharId === "elros"
        ? related.all.has("elrond") || related.all.has("elros")
        : related.all.has(edge.fromCharId);
    const matchingTargets = edge.toCharIds.filter((id) => related.all.has(id));
    if (!fromIn || matchingTargets.length === 0) return "none";

    // If any target is in `ancestors` (or from is self), this edge goes UP into ancestry
    if (
      edge.fromCharId === related.selfId ||
      matchingTargets.some((id) => related.ancestors.has(id))
    ) {
      return "ancestor";
    }
    return "descendant";
  };

  const getJointHighlight = (
    joint: UnionJoint
  ): "none" | "ancestor" | "descendant" => {
    if (!related) return "none";
    const childIn =
      joint.id === "joint-root-parents"
        ? related.all.has("elrond") || related.all.has("elros")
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
  };

  return (
    <div className="tree-shell">
      <div
        ref={viewportRef}
        className={`tree-viewport ${isMobile ? "mobile-interactive" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onClick={(e) => {
          if (suppressClickRef.current) return;
          if (
            selectedCharId &&
            !(e.target as HTMLElement).closest(
              ".tree-card, .branch-toggle, .mobile-canvas-controls"
            )
          ) {
            onClearSelection();
          }
        }}
      >
        <div
          className={`tree-scroll-spacer ${isMobile ? "mobile-free" : ""}`}
          style={isMobile ? undefined : { width: scaledW, height: scaledH }}
        >
          <div
            className={`tree-stage ${isMobile ? "mobile-stage" : ""} ${
              isMobile && isAnimatingCamera ? "camera-animating" : ""
            }`}
            style={{
              width: layout.width,
              height: layout.height,
              transform: isMobile
                ? `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`
                : `scale(${fitScale})`,
            }}
          >
            {/* Subtle horizontal generation rails (bottom -> top into antiquity) */}
            {layout.generations.map((gen) => (
              <div
                key={gen.depth}
                className={`gen-rail ${gen.depth === 0 ? "root-rail" : ""}`}
                style={{ top: gen.y }}
              >
                <span className="gen-label">{gen.label}</span>
                <div className="gen-line" />
              </div>
            ))}

            {/* Bottom focal pedestal behind Elros & Elrond */}
            <div
              className="root-pedestal"
              style={{
                left: layout.rootCenterX,
                top: layout.rootCenterY,
                width: CARD_W * 2 + 30,
                height: CARD_H + 22,
              }}
            >
              <span className="root-pedestal-caption">
                <ArrowUp size={11} /> Punto de partida · Gemelos Peredhil
              </span>
            </div>

            {/* 100% Straight Orthogonal SVG Edges + Couple Union Joints */}
            <svg
              className="tree-edges-svg"
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              shapeRendering="geometricPrecision"
            >
              <defs>
                <filter
                  id="edge-glow-sky"
                  filterUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width={layout.width}
                  height={layout.height}
                >
                  <feGaussianBlur stdDeviation="2.4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter
                  id="edge-glow-gold"
                  filterUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width={layout.width}
                  height={layout.height}
                >
                  <feGaussianBlur stdDeviation="2.4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {layout.edges.map((edge) => {
                const state = getEdgeHighlight(edge);
                const dimmed = Boolean(related && state === "none");
                const d = buildEdgePath(edge.points, true, 10);
                return (
                  <path
                    key={edge.id}
                    d={d}
                    className={`tree-edge ${edge.kind} ${
                      state !== "none" ? `active-${state}` : ""
                    } ${dimmed ? "dimmed" : ""}`}
                    filter={
                      state === "ancestor"
                        ? "url(#edge-glow-sky)"
                        : state === "descendant"
                          ? "url(#edge-glow-gold)"
                          : undefined
                    }
                  />
                );
              })}

              {layout.joints.map((joint) => {
                const state = getJointHighlight(joint);
                const dimmed = Boolean(related && state === "none");
                return (
                  <circle
                    key={joint.id}
                    cx={joint.x}
                    cy={joint.y}
                    r={state !== "none" ? 3.2 : 2.3}
                    className={`union-joint ${
                      state !== "none" ? `active-${state}` : ""
                    } ${dimmed ? "dimmed" : ""}`}
                  />
                );
              })}
            </svg>

            {/* Compact Character Cards */}
            {layout.cards.map((card: LayoutCard) => {
              const style = getHouseStyle(card.character.group);
              const isSelected = selectedCharId === card.charId;
              const isSearchHit = highlightedIds.has(card.charId);
              const isAncestorHit = Boolean(
                related && related.ancestors.has(card.charId)
              );
              const isDescendantHit = Boolean(
                related && related.descendants.has(card.charId)
              );
              const isInLineage = Boolean(
                related && related.all.has(card.charId)
              );
              const isDimmed =
                (highlightedIds.size > 0 && !isSearchHit && !isSelected) ||
                (Boolean(related) && !isInLineage && !isSelected);

              return (
                <div
                  key={card.instanceId}
                  className="tree-node-wrapper"
                  style={{
                    left: card.x - CARD_W / 2,
                    top: card.y - CARD_H / 2,
                    width: CARD_W,
                    height: CARD_H,
                  }}
                >
                  {/* Straight vertical stub + compact expand/collapse trigger above card */}
                  {!card.isRootTwin && card.hasParents && (
                    <>
                      {!card.isExpanded && <div className="prune-stub" />}
                      <button
                        type="button"
                        className={`branch-toggle ${
                          card.isExpanded ? "expanded" : "collapsed"
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (suppressClickRef.current) return;
                          onToggleBranch(card.instanceId, card.isExpanded);
                        }}
                        title={
                          card.isExpanded
                            ? `Contraer rama de ${card.character.name}`
                            : card.character.pruneHint
                              ? `Expandir +${card.hiddenAncestorsCount}: ${card.character.pruneHint}`
                              : `Expandir +${card.hiddenAncestorsCount} ancestros`
                        }
                      >
                        {card.isExpanded ? (
                          <Minus size={10} />
                        ) : (
                          <>
                            <Plus size={10} />
                            <span>{card.hiddenAncestorsCount}</span>
                          </>
                        )}
                      </button>
                    </>
                  )}

                  {/* Heraldic Modern Plaque Node */}
                  <div
                    role="button"
                    tabIndex={0}
                    className={`tree-card ${isSelected ? "selected" : ""} ${
                      isSearchHit ? "highlighted" : ""
                    } ${isAncestorHit ? "lineage-ancestor" : ""} ${
                      isDescendantHit ? "lineage-descendant" : ""
                    } ${isDimmed ? "dimmed" : ""} ${
                      card.isRootTwin ? "root-twin" : ""
                    } ${card.character.weight >= 5 ? "legendary" : ""}`}
                    style={
                      {
                        "--card-accent": style.accent,
                        "--card-tint": style.bgTint,
                        borderColor: isSelected
                          ? style.accent
                          : isAncestorHit
                            ? "rgba(86, 204, 242, 0.85)"
                            : isDescendantHit
                              ? "rgba(245, 201, 122, 0.85)"
                              : style.border,
                        boxShadow: isSelected
                          ? `0 0 0 1.5px ${style.accent}, 0 0 24px ${style.bgTint}, 0 10px 24px rgba(0,0,0,0.55)`
                          : undefined,
                      } as React.CSSProperties
                    }
                    onMouseEnter={() => {
                      if (!selectedCharId) setHoveredCharId(card.charId);
                    }}
                    onMouseLeave={() => {
                      if (!selectedCharId) setHoveredCharId(null);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (suppressClickRef.current) return;
                      onSelectChar(card.charId);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectChar(card.charId);
                      }
                    }}
                  >
                    {/* Illuminated House Sigil Medallion */}
                    <div
                      className="sigil-medallion"
                      style={{
                        borderColor: style.border,
                        background: `radial-gradient(circle at 35% 30%, ${style.bgTint}, rgba(8, 12, 22, 0.92))`,
                      }}
                    >
                      <HouseSigil
                        group={card.character.group}
                        color={style.accent}
                      />
                    </div>

                    <div className="card-content">
                      <div className="card-top-row">
                        <span className="card-name">{card.character.name}</span>
                        {card.isDuplicate && (
                          <span
                            className="dup-badge"
                            title="También aparece en otra rama"
                          >
                            <Repeat2 size={10} />
                          </span>
                        )}
                      </div>
                      <div className="card-role">{shortRole(card)}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Mobile Pan/Zoom Controls */}
        {isMobile && !selectedCharId && (
          <div
            className="mobile-canvas-controls"
            role="group"
            aria-label="Controles de zoom y vista"
          >
            <button
              type="button"
              className="canvas-ctrl-btn"
              onClick={() => handleZoomBy(1.25)}
              title="Acercar"
              aria-label="Acercar"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              className="canvas-ctrl-btn"
              onClick={() => handleZoomBy(0.8)}
              title="Alejar"
              aria-label="Alejar"
            >
              <Minus size={16} />
            </button>
            <div className="canvas-ctrl-divider" />
            <button
              type="button"
              className="canvas-ctrl-btn"
              onClick={() => animateCameraTo(getFitAllCamera())}
              title="Ver árbol completo"
              aria-label="Ver árbol completo"
            >
              <Maximize2 size={15} />
            </button>
            <button
              type="button"
              className="canvas-ctrl-btn accent"
              onClick={() => animateCameraTo(getRootFocusCamera())}
              title="Centrar en Elros y Elrond"
              aria-label="Centrar en Elros y Elrond"
            >
              <LocateFixed size={15} />
            </button>
          </div>
        )}
      </div>

      {/* Slim Bottom Legend & Status Strip */}
      <footer className="bottom-strip">
        <div className="house-legend" aria-label="Leyenda de linajes">
          {LEGEND_ITEMS.map((item) => {
            const s = getHouseStyle(item.group);
            return (
              <span key={item.group} className="legend-chip">
                <span
                  className="legend-dot"
                  style={{ backgroundColor: s.accent }}
                />
                {item.label}
              </span>
            );
          })}
        </div>

        <div className="bottom-actions">
          <span className="bottom-hint">
            Haz click para fijar ascendencia y descendencia · Pulsa en{" "}
            <span className="hint-pill">+N</span> para abrir ramas cortadas
          </span>
          {hasManualOverrides && (
            <button
              type="button"
              className="reset-btn"
              onClick={onResetBranches}
            >
              <RotateCcw size={12} />
              Restablecer ramas
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
