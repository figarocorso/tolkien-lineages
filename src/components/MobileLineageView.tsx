import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronUp,
  GitBranch,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { AncestryTreeData, CharacterNode } from "../types";
import { isAutoExpanded } from "../utils/treeLayout";
import { getHouseStyle } from "../utils/houseTheme";
import { HouseSigil } from "./HouseSigil";

interface MobileLineageViewProps {
  treeData: AncestryTreeData;
  minWeight: number;
  selectedCharId: string | null;
  highlightedIds: Set<string>;
  onSelectChar: (charId: string) => void;
  onClearSelection: () => void;
}

interface GenerationLevel {
  depth: number;
  label: string;
  fromName: string | null; // whose parents this level shows (null for root)
  sourceSlot: "center" | "left" | "right"; // where the connector came from in the level below
  cards: CharacterNode[];
  activeIndex: number | null; // which card in this level is currently climbing upward
}

const GEN_LABELS: Record<number, string> = {
  0: "Raíz · Gemelos",
  1: "Padres",
  2: "Abuelos",
  3: "Bisabuelos",
  4: "Generación -4",
  5: "Generación -5",
  6: "Generación -6",
  7: "Generación -7",
  8: "Generación -8",
  9: "Generación -9",
};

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

const SHORT_HOUSE_LABELS: Record<string, string> = {
  halfelven: "Peredhil",
  noldor: "Noldor",
  vanyar: "Vanyar",
  sindar: "Sindar",
  maia: "Maia",
  beor: "Bëor",
  hador: "Hador",
  haladin: "Haladin",
};

function shortRole(char: CharacterNode): string {
  const raw = char.roleTag || char.title || char.groupLabel;
  const parts = raw.split("·").map((s) => s.trim());
  if (parts[0].length <= 26) return parts[0];
  return raw;
}

/**
 * Picks the most recognizable / highest-weight parent in a couple as the
 * default active climb branch when the user hasn't manually chosen one.
 */
function pickDefaultActiveIndex(
  cards: CharacterNode[],
  nodes: Record<string, CharacterNode>,
  minWeight: number
): number | null {
  let bestIdx: number | null = null;
  let bestScore = -1;

  cards.forEach((c, idx) => {
    const validParents = c.parents.filter((pid) => Boolean(nodes[pid]));
    if (validParents.length === 0) return;
    const autoExp = isAutoExpanded(c, nodes, minWeight);
    const maxParentWeight = Math.max(
      ...validParents.map((pid) => nodes[pid]?.weight ?? 1)
    );
    const score =
      (autoExp ? 100 : 0) +
      c.weight * 10 +
      maxParentWeight * 3 +
      Math.min(c.ancestorsCount, 20) * 0.1;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });

  return bestIdx;
}

/**
 * Finds a path of charIds from root parents (Eärendil / Elwing) up to `targetId`
 * so searching or tapping a relative in the bottom sheet can auto-route the ladder.
 */
function findPathToAncestor(
  targetId: string,
  treeData: AncestryTreeData
): string[] | null {
  const { nodes, rootPair } = treeData;
  if (rootPair.ids.includes(targetId)) return [];

  const rootParents = rootPair.parentIds.filter((pid) => Boolean(nodes[pid]));

  // BFS upward from rootParents
  const queue: Array<{ id: string; path: string[] }> = rootParents.map(
    (pid) => ({ id: pid, path: [pid] })
  );
  const visited = new Set<string>(rootParents);

  while (queue.length > 0) {
    const { id, path } = queue.shift()!;
    if (id === targetId) return path;
    const char = nodes[id];
    if (!char) continue;
    for (const pid of char.parents) {
      if (!nodes[pid] || visited.has(pid)) continue;
      visited.add(pid);
      queue.push({ id: pid, path: [...path, pid] });
    }
  }
  return null;
}

export function MobileLineageView({
  treeData,
  minWeight,
  selectedCharId,
  highlightedIds,
  onSelectChar,
  onClearSelection,
}: MobileLineageViewProps) {
  // User-chosen active charId at each depth >= 1 (e.g. { 1: "elwing", 2: "dior" })
  const [branchChoices, setBranchChoices] = useState<Record<number, string>>({});
  // Explicitly forced expansions for pruned characters when user taps "+N"
  const [forceExpandedIds, setForceExpandedIds] = useState<Set<string>>(
    () => new Set()
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const didInitialScrollRef = useRef(false);

  // Reset forced expansions when weight preset changes
  useEffect(() => {
    setForceExpandedIds(new Set());
  }, [minWeight]);

  // Auto-route the active ladder when a search match or selected relative isn't on the current path
  useEffect(() => {
    const targetId =
      selectedCharId ??
      (highlightedIds.size > 0 ? Array.from(highlightedIds)[0] : null);
    if (!targetId) return;

    const path = findPathToAncestor(targetId, treeData);
    if (!path || path.length === 0) return;

    // path[0] is at depth 1 (e.g. elwing), path[1] is at depth 2 (dior), etc.
    // We set choices for depth 1..path.length-1 so targetId is guaranteed visible.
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

    // Also force-expand ancestors along the path if they would otherwise be pruned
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

  // Build the ordered list of generation levels from depth 0 (Raíz) upward
  const levels = useMemo<GenerationLevel[]>(() => {
    const { nodes, rootPair } = treeData;
    const result: GenerationLevel[] = [];

    const rootCards: CharacterNode[] = rootPair.ids
      .map((id) => nodes[id])
      .filter((c): c is CharacterNode => Boolean(c));
    if (rootCards.length === 0) return result;

    result.push({
      depth: 0,
      label: GEN_LABELS[0],
      fromName: null,
      sourceSlot: "center",
      cards: rootCards,
      activeIndex: null,
    });

    const firstParents: CharacterNode[] = rootPair.parentIds
      .map((pid) => nodes[pid])
      .filter((c): c is CharacterNode => Boolean(c));
    if (firstParents.length === 0) return result;

    let currentCards = firstParents;
    let depth = 1;
    let fromName: string | null = "Elrond y Elros";
    let sourceSlot: "center" | "left" | "right" = "center";

    while (currentCards.length > 0 && depth <= 10) {
      // Determine which card in `currentCards` climbs to `depth + 1`
      const chosenId = branchChoices[depth];
      let activeIndex: number | null = null;

      if (chosenId) {
        const idx = currentCards.findIndex((c) => c.id === chosenId);
        if (idx !== -1 && currentCards[idx].parents.some((p) => nodes[p])) {
          activeIndex = idx;
        }
      }

      if (activeIndex === null) {
        activeIndex = pickDefaultActiveIndex(currentCards, nodes, minWeight);
      }

      // Check whether the active card is allowed to expand (auto-expanded or force-expanded)
      let canClimb = false;
      if (activeIndex !== null) {
        const activeChar = currentCards[activeIndex];
        canClimb =
          isAutoExpanded(activeChar, nodes, minWeight) ||
          forceExpandedIds.has(activeChar.id);
      }

      result.push({
        depth,
        label: GEN_LABELS[depth] ?? `Generación -${depth}`,
        fromName,
        sourceSlot,
        cards: currentCards,
        activeIndex: canClimb ? activeIndex : null,
      });

      if (!canClimb || activeIndex === null) break;

      const activeChar = currentCards[activeIndex];
      const nextParents = activeChar.parents
        .map((pid) => nodes[pid])
        .filter(Boolean);

      if (nextParents.length === 0) break;

      sourceSlot =
        currentCards.length === 1
          ? "center"
          : activeIndex === 0
            ? "left"
            : "right";
      fromName = activeChar.name;
      currentCards = nextParents;
      depth += 1;
    }

    return result;
  }, [treeData, minWeight, branchChoices, forceExpandedIds]);

  // Scroll to bottom (Elrond & Elros anchor) on first mount so the user climbs UP into antiquity
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || didInitialScrollRef.current) return;
    didInitialScrollRef.current = true;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [levels.length]);

  const handleActivateBranch = (depth: number, char: CharacterNode) => {
    // Clear choices above this depth so the newly selected branch unfolds cleanly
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
      if (scrollRef.current) {
        scrollRef.current.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: "smooth",
        });
      }
    });
  };

  const hasCustomPath =
    Object.keys(branchChoices).length > 0 || forceExpandedIds.size > 0;

  // Render from oldest generation at the top down to Raíz (Elrond & Elros) at the bottom
  const displayLevels = useMemo(() => [...levels].reverse(), [levels]);

  return (
    <div className="mobile-lineage-shell">
      <div
        ref={scrollRef}
        className="mobile-lineage-scroll"
        onClick={(e) => {
          if (
            selectedCharId &&
            !(e.target as HTMLElement).closest(
              ".m-card, .m-branch-pill"
            )
          ) {
            onClearSelection();
          }
        }}
      >
        <div className="mobile-lineage-column">
          {/* Subtle top antiquity cap */}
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
                {/* Generation Pair (2-by-2 cards, or 1 centered card) */}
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
                        {/* Action pill above card for switching or expanding a branch */}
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
                              {SHORT_HOUSE_LABELS[char.group] ?? style.labelEs}
                            </span>
                          </div>

                          <div className="m-card-name">{char.name}</div>
                          <div className="m-card-role">{shortRole(char)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Root caption at very bottom */}
                {isRoot && (
                  <div className="m-root-caption">
                    <ArrowUp size={12} />
                    <span>Punto de partida · Sube para explorar linajes</span>
                  </div>
                )}

                {/* Upward Generation Step Bridge connecting the active card BELOW up into THIS couple */}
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

      {/* Slim Bottom Legend & Reset Strip */}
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

        {hasCustomPath && (
          <div className="bottom-actions">
            <button
              type="button"
              className="reset-btn"
              onClick={handleResetView}
            >
              <RotateCcw size={12} />
              Inicio
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
