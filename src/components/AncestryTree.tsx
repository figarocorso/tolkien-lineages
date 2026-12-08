import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Minus, Plus, Repeat2, RotateCcw } from "lucide-react";
import {
  CARD_H,
  CARD_W,
  LEVEL_H,
  PAD_BOTTOM,
  PAD_TOP,
  buildEdgePath,
  computeAncestryLayout,
  computeRelatedLineage,
  getEdgeHighlight,
  getJointHighlight,
  type LayoutCard,
  type LayoutMode,
} from "../layout";
import type { AncestryTreeData, CharacterNode } from "../types";
import { formatShortRole, getHouseStyle } from "../utils/houseTheme";
import { HouseLegendFooter } from "./HouseLegend";
import { HouseSigil } from "./HouseSigil";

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

  // Adapt vertical generation spacing so the tree uses the viewport naturally.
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

  const fitScale = useMemo(() => {
    const availW = Math.max(240, viewportSize.w - 12);
    const availH = Math.max(200, viewportSize.h - 12);
    const sx = availW / layout.width;
    const sy = availH / layout.height;
    return Math.min(2.2, Math.max(0.2, Math.min(sx, sy)));
  }, [viewportSize, layout.width, layout.height]);

  // Persistent highlight on click (while drawer is open), or hover preview.
  const focusCharId = selectedCharId ?? hoveredCharId;
  const related = useMemo(
    () => (focusCharId ? computeRelatedLineage(focusCharId, allNodes) : null),
    [focusCharId, allNodes]
  );

  const scaledW = Math.round(layout.width * fitScale);
  const scaledH = Math.round(layout.height * fitScale);
  const rootIds = treeData.rootPair.ids;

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
            {/* Horizontal generation rails (bottom -> top into antiquity) */}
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

            {/* Bottom focal pedestal behind root pair */}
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

            {/* Orthogonal SVG edges + couple union joints */}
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
                const state = getEdgeHighlight(edge, related, rootIds);
                const dimmed = Boolean(related && state === "none");
                return (
                  <path
                    key={edge.id}
                    d={buildEdgePath(edge.points, true, 10)}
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
                const state = getJointHighlight(joint, related, rootIds);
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

            {/* Character Cards */}
            {layout.cards.map((card: LayoutCard) => {
              const style = getHouseStyle(card.character.group);
              const isSelected = selectedCharId === card.charId;
              const isSearchHit = highlightedIds.has(card.charId);
              const isAncestorHit = Boolean(related?.ancestors.has(card.charId));
              const isDescendantHit = Boolean(
                related?.descendants.has(card.charId)
              );
              const isInLineage = Boolean(related?.all.has(card.charId));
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
                      <div className="card-role">
                        {formatShortRole(card.character, 24)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <HouseLegendFooter
        actions={
          <>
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
          </>
        }
      />
    </div>
  );
}
