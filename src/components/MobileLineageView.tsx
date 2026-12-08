import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronUp,
  GitBranch,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  buildMobileLadderLevels,
  findPathToAncestor,
  isAutoExpanded,
} from "../layout";
import type { AncestryTreeData, CharacterNode } from "../types";
import { formatShortRole, getHouseStyle } from "../utils/houseTheme";
import { HouseLegendFooter } from "./HouseLegend";
import { HouseSigil } from "./HouseSigil";

interface MobileLineageViewProps {
  treeData: AncestryTreeData;
  minWeight: number;
  selectedCharId: string | null;
  highlightedIds: Set<string>;
  onSelectChar: (charId: string) => void;
  onClearSelection: () => void;
}

export function MobileLineageView({
  treeData,
  minWeight,
  selectedCharId,
  highlightedIds,
  onSelectChar,
  onClearSelection,
}: MobileLineageViewProps) {
  const [branchChoices, setBranchChoices] = useState<Record<number, string>>({});
  const [forceExpandedIds, setForceExpandedIds] = useState<Set<string>>(
    () => new Set()
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const didInitialScrollRef = useRef(false);

  // Reset forced expansions when weight preset changes
  useEffect(() => {
    setForceExpandedIds(new Set());
  }, [minWeight]);

  // Auto-route the active ladder when a search hit or selected relative isn't on the current path
  useEffect(() => {
    const targetId =
      selectedCharId ??
      (highlightedIds.size > 0 ? Array.from(highlightedIds)[0] : null);
    if (!targetId) return;

    const path = findPathToAncestor(targetId, treeData);
    if (!path || path.length === 0) return;

    setBranchChoices((prev) => {
      const next = { ...prev };
      let changed = false;
      for (let i = 0; i < path.length - 1; i++) {
        const depth = i + 1;
        if (next[depth] !== path[i]) {
          next[depth] = path[i];
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    setForceExpandedIds((prev) => {
      const next = new Set(prev);
      let changed = false;
      for (let i = 0; i < path.length - 1; i++) {
        const id = path[i];
        if (!isAutoExpanded(treeData.nodes[id], treeData.nodes, minWeight)) {
          if (!next.has(id)) {
            next.add(id);
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, [selectedCharId, highlightedIds, treeData, minWeight]);

  const levels = useMemo(
    () =>
      buildMobileLadderLevels(
        treeData,
        minWeight,
        branchChoices,
        forceExpandedIds
      ),
    [treeData, minWeight, branchChoices, forceExpandedIds]
  );

  // Start at the bottom (Raíz) so the user climbs upward into antiquity
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || didInitialScrollRef.current) return;
    didInitialScrollRef.current = true;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [levels.length]);

  const handleActivateBranch = (depth: number, char: CharacterNode) => {
    setBranchChoices((prev) => {
      const next: Record<number, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        const d = Number(k);
        if (d < depth) next[d] = v;
      }
      next[depth] = char.id;
      return next;
    });

    if (!isAutoExpanded(char, treeData.nodes, minWeight)) {
      setForceExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(char.id);
        return next;
      });
    }
  };

  const handleResetView = () => {
    setBranchChoices({});
    setForceExpandedIds(new Set());
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  };

  const hasCustomPath =
    Object.keys(branchChoices).length > 0 || forceExpandedIds.size > 0;
  const displayLevels = useMemo(() => [...levels].reverse(), [levels]);

  return (
    <div className="mobile-lineage-shell">
      <div
        ref={scrollRef}
        className="mobile-lineage-scroll"
        onClick={(e) => {
          if (
            selectedCharId &&
            !(e.target as HTMLElement).closest(".m-card, .m-branch-pill")
          ) {
            onClearSelection();
          }
        }}
      >
        <div className="mobile-lineage-column">
          <div className="m-antiquity-cap">
            <ChevronUp size={13} />
            <span>Hacia la antigüedad · Nivel -{levels.length - 1}</span>
          </div>

          {displayLevels.map((level) => {
            const isRoot = level.depth === 0;
            const isSingle = level.cards.length === 1;

            return (
              <section
                key={level.depth}
                className={`m-gen-section ${isRoot ? "is-root" : ""}`}
                aria-label={level.label}
              >
                <div
                  className={`m-couple-grid ${isSingle ? "single" : ""} ${
                    isRoot ? "root-pedestal-mobile" : ""
                  }`}
                >
                  {level.cards.map((char, idx) => {
                    const style = getHouseStyle(char.group);
                    const isSelected = selectedCharId === char.id;
                    const isSearchHit = highlightedIds.has(char.id);
                    const isDimmed =
                      highlightedIds.size > 0 && !isSearchHit && !isSelected;
                    const validParents = char.parents.filter((pid) =>
                      Boolean(treeData.nodes[pid])
                    );
                    const hasParents = !isRoot && validParents.length > 0;
                    const isActiveBranch = level.activeIndex === idx;
                    const isPruned =
                      hasParents &&
                      !isAutoExpanded(char, treeData.nodes, minWeight) &&
                      !forceExpandedIds.has(char.id);

                    return (
                      <div key={char.id} className="m-card-slot">
                        {hasParents && !isActiveBranch && (
                          <button
                            type="button"
                            className={`m-branch-pill ${
                              isPruned ? "pruned" : "switch"
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleActivateBranch(level.depth, char);
                            }}
                          >
                            {isPruned ? (
                              <>
                                <Plus size={11} />
                                <span>{char.ancestorsCount} ancestros</span>
                              </>
                            ) : (
                              <>
                                <GitBranch size={11} />
                                <span>Ver padres</span>
                              </>
                            )}
                          </button>
                        )}

                        {hasParents && isActiveBranch && (
                          <div className="m-active-stem" aria-hidden="true" />
                        )}

                        <div
                          role="button"
                          tabIndex={0}
                          className={`m-card ${isSelected ? "selected" : ""} ${
                            isActiveBranch ? "active-branch" : ""
                          } ${isSearchHit ? "highlighted" : ""} ${
                            isDimmed ? "dimmed" : ""
                          } ${isRoot ? "root-twin" : ""}`}
                          style={
                            {
                              "--card-accent": style.accent,
                              "--card-tint": style.bgTint,
                              borderColor: isSelected
                                ? style.accent
                                : isActiveBranch
                                  ? "rgba(86, 204, 242, 0.7)"
                                  : style.border,
                            } as React.CSSProperties
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectChar(char.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSelectChar(char.id);
                            }
                          }}
                        >
                          <div className="m-card-head">
                            <div
                              className="sigil-medallion m-sigil"
                              style={{
                                borderColor: style.border,
                                background: `radial-gradient(circle at 35% 30%, ${style.bgTint}, rgba(8, 12, 22, 0.92))`,
                              }}
                            >
                              <HouseSigil
                                group={char.group}
                                color={style.accent}
                              />
                            </div>
                            <span
                              className="m-house-dot"
                              style={{ color: style.accent }}
                            >
                              {style.shortLabel}
                            </span>
                          </div>

                          <div className="m-card-name">{char.name}</div>
                          <div className="m-card-role">
                            {formatShortRole(char, 26)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {isRoot && (
                  <div className="m-root-caption">
                    <ArrowUp size={12} />
                    <span>Punto de partida · Sube para explorar linajes</span>
                  </div>
                )}

                {!isRoot && (
                  <div
                    className={`m-step-bridge from-${level.sourceSlot}`}
                    aria-hidden="true"
                  >
                    <div
                      className={`m-bridge-union ${isSingle ? "single" : ""}`}
                    />
                    <div className="m-bridge-stem-top" />
                    <div className="m-bridge-stem-bottom" />
                    <div className="m-bridge-joint" />

                    <div className="m-bridge-pill">
                      <ChevronUp size={13} className="m-bridge-arrow" />
                      <span className="m-bridge-gen">{level.label}</span>
                      {level.fromName && (
                        <span className="m-bridge-of">· {level.fromName}</span>
                      )}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      <HouseLegendFooter
        actions={
          hasCustomPath ? (
            <button
              type="button"
              className="reset-btn"
              onClick={handleResetView}
            >
              <RotateCcw size={12} />
              Inicio
            </button>
          ) : undefined
        }
      />
    </div>
  );
}
