import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Minus, Plus, Repeat2, RotateCcw } from "lucide-react";
import {
  UI,
  getLocalizedPruneHint,
  getLocalizedRootLabel,
  type Lang,
} from "../i18n";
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
  getGenerationLabel,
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
  lang: Lang;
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
  lang,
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
  const isDescendants = treeData.direction === "descendants-down";
  const t = UI[lang];
  const rootLabelText = getLocalizedRootLabel(treeData, lang);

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
            {/* Horizontal generation rails */}
            {layout.generations.map((gen) => (
              <div
                key={gen.depth}
                className={`gen-rail ${gen.depth === 0 ? "root-rail" : ""}`}
                style={{ top: gen.y }}
              >
                <span className="gen-label">
                  {getGenerationLabel(
                    gen.depth,
                    "compact",
                    treeData.direction,
                    lang
                  )}
                </span>
                {!isDescendants && <div className="gen-line" />}
              </div>
            ))}

            {/* Focal pedestal(s) behind root character(s) */}
            {treeData.rootPair.relation === "founder" ? (
              (() => {
                const primary = layout.cards.find(
                  (c) => c.depth === 0 && c.charId === treeData.rootPair.ids[0]
                );
                const spouseCard =
                  primary &&
                  (treeData.showSpouses ||
                    treeData.spousesFor?.includes(primary.charId))
                    ? layout.cards.find(
                        (c) =>
                          c.depth === 0 &&
                          c.instanceId.startsWith(`${primary.instanceId}+`)
                      )
                    : undefined;
                const pedWidth = spouseCard ? CARD_W * 2 + 30 : CARD_W + 24;
                return (
                  <div
                    className="root-pedestal founder-pedestal"
                    style={{
                      left: layout.rootCenterX,
                      top: layout.rootCenterY,
                      width: pedWidth,
                      height: CARD_H + 22,
                    }}
                  >
                    <span className="root-pedestal-caption founder-caption">
                      <ArrowDown size={11} /> {t.founderCaption(rootLabelText)}
                    </span>
                  </div>
                );
              })()
            ) : treeData.rootPair.relation === "founders" ? (
              treeData.rootPair.ids.map((rid) => {
                const primary = layout.cards.find(
                  (c) => c.depth === 0 && c.charId === rid
                );
                if (!primary) return null;
                const spouseCard = treeData.showSpouses
                  ? layout.cards.find(
                      (c) =>
                        c.depth === 0 &&
                        c.instanceId.startsWith(`${primary.instanceId}+`)
                    )
                  : undefined;
                const centerX = spouseCard
                  ? (primary.x + spouseCard.x) / 2
                  : primary.x;
                const pedWidth = spouseCard ? CARD_W * 2 + 30 : CARD_W + 22;
                const captionName = spouseCard
                  ? `${primary.character.name}${lang === "en" ? " & " : " y "}${spouseCard.character.name}`
                  : primary.character.name;
                return (
                  <div
                    key={`pedestal-${rid}`}
                    className="root-pedestal founder-pedestal"
                    style={{
                      left: centerX,
                      top: primary.y,
                      width: pedWidth,
                      height: CARD_H + 22,
                    }}
                  >
                    <span className="root-pedestal-caption founder-caption">
                      <ArrowDown size={11} /> {t.lineageOf(captionName)}
                    </span>
                  </div>
                );
              })
            ) : treeData.rootPair.relation === "relatives" ? (
              layout.cards
                .filter((c) => c.depth === 0)
                .map((rootCard) => (
                  <div
                    key={`pedestal-${rootCard.charId}`}
                    className="root-pedestal"
                    style={{
                      left: rootCard.x,
                      top: rootCard.y,
                      width: CARD_W + 22,
                      height: CARD_H + 22,
                    }}
                  >
                    <span className="root-pedestal-caption">
                      <ArrowUp size={11} /> {t.lineageOf(rootCard.character.name)}
                    </span>
                  </div>
                ))
            ) : (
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
                  <ArrowUp size={11} /> {t.startingPoint} · {rootLabelText}
                </span>
              </div>
            )}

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
                  {(isDescendants
                    ? card.hasParents &&
                      (card.hiddenAncestorsCount > 0 ||
                        (!card.isRootTwin && card.isExpanded))
                    : !card.isRootTwin && card.hasParents) && (
                    <>
                      {!card.isExpanded && (
                        <div
                          className={`prune-stub ${isDescendants ? "down" : ""}`}
                        />
                      )}
                      <button
                        type="button"
                        className={`branch-toggle ${
                          card.isExpanded ? "expanded" : "collapsed"
                        } ${isDescendants ? "down" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBranch(card.instanceId, card.isExpanded);
                        }}
                        title={
                          card.isExpanded
                            ? t.collapseBranch(card.character.name)
                            : getLocalizedPruneHint(card.character, lang)
                              ? t.expandWithHint(
                                  card.hiddenAncestorsCount,
                                  getLocalizedPruneHint(card.character, lang)!
                                )
                              : isDescendants
                                ? t.expandDescendants(card.hiddenAncestorsCount)
                                : t.expandAncestors(card.hiddenAncestorsCount)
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
                            title={t.dupBadgeTitle}
                          >
                            <Repeat2 size={10} />
                          </span>
                        )}
                      </div>
                      <div className="card-role">
                        {formatShortRole(card.character, 24, lang)}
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
        nodes={allNodes}
        lang={lang}
        actions={
          <>
            <span className="bottom-hint">
              {t.bottomHintPrefix} <span className="hint-pill">+N</span>{" "}
              {t.bottomHintSuffix}
            </span>
            {hasManualOverrides && (
              <button
                type="button"
                className="reset-btn"
                onClick={onResetBranches}
              >
                <RotateCcw size={12} />
                {t.resetBranches}
              </button>
            )}
          </>
        }
      />
    </div>
  );
}
