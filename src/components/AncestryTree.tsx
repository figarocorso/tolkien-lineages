import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Plus, Minus, Repeat2, ArrowUp } from "lucide-react";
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
  // vertical space naturally without distorting cards.
  const layout = useMemo(() => {
    const base = computeAncestryLayout(
      treeData,
      minWeight,
      manualOverrides,
      undefined,
      layoutMode
    );
    if (base.maxDepth === 0) return base;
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
  }, [treeData, minWeight, manualOverrides, viewportSize, layoutMode]);

  // Always fit the entire tree cleanly to the available width & height,
  // both in compact views and as branches are expanded.
  const fitScale = useMemo(() => {
    const availW = Math.max(240, viewportSize.w - 12);
    const availH = Math.max(200, viewportSize.h - 12);
    const sx = availW / layout.width;
    const sy = availH / layout.height;
    return Math.min(2.2, Math.max(0.2, Math.min(sx, sy)));
  }, [viewportSize, layout.width, layout.height]);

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
        className="tree-viewport"
        onClick={(e) => {
          if (
            selectedCharId &&
            !(e.target as HTMLElement).closest(".tree-card, .branch-toggle")
          ) {
            onClearSelection();
          }
        }}
      >
        <div
          className="tree-scroll-spacer"
          style={{ width: scaledW, height: scaledH }}
        >
          <div
            className="tree-stage"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `scale(${fitScale})`,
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
