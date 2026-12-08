import { useEffect, useRef, useState } from "react";
import { X, ExternalLink, Calendar, Crown, Users, Star } from "lucide-react";
import {
  UI,
  getLocalizedBio,
  getLocalizedRoleTag,
  getLocalizedTags,
  type Lang,
} from "../i18n";
import type { AncestryTreeData, CharacterNode } from "../types";
import {
  getHouseLabel,
  getHouseStyle,
  getWeightLabel,
} from "../utils/houseTheme";

interface CharacterDrawerProps {
  character: CharacterNode | null;
  allNodes: Record<string, CharacterNode>;
  direction: AncestryTreeData["direction"];
  lang: Lang;
  onClose: () => void;
  onSelectChar: (charId: string) => void;
}

export function CharacterDrawer({
  character,
  allNodes,
  direction,
  lang,
  onClose,
  onSelectChar,
}: CharacterDrawerProps) {
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const dragStartYRef = useRef<number | null>(null);

  useEffect(() => {
    setSheetExpanded(false);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [character?.id]);

  if (!character) return null;

  const t = UI[lang];
  const style = getHouseStyle(character.group);
  const bioText = getLocalizedBio(character, lang);
  const tagsList = getLocalizedTags(character, lang);
  const roleSubtitle = getLocalizedRoleTag(character, lang);

  const parents = character.parents
    .map((id) => allNodes[id])
    .filter(Boolean);
  const spouses = character.spouses
    .map((id) => allNodes[id])
    .filter(Boolean);
  const childrenInTree = character.children
    .map((id) => allNodes[id])
    .filter(Boolean);

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    dragStartYRef.current = e.clientY;
  };

  const handleSheetPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    if (dy > 55) {
      if (sheetExpanded) {
        setSheetExpanded(false);
      } else {
        onClose();
      }
    } else if (dy < -40) {
      setSheetExpanded(true);
    } else {
      setSheetExpanded((prev) => !prev);
    }
  };

  const genValue =
    character.generation === 0
      ? direction === "descendants-down"
        ? t.genRootDown
        : t.genRootUp
      : direction === "descendants-down"
        ? t.genDown(character.generation)
        : t.genUp(character.generation);

  return (
    <aside
      className={`drawer ${sheetExpanded ? "sheet-expanded" : ""}`}
      aria-label={t.drawerAria(character.name)}
    >
      <div
        className="drawer-accent"
        style={{ backgroundColor: style.accent }}
      />

      <button
        type="button"
        className="sheet-handle-bar"
        onPointerDown={handleSheetPointerDown}
        onPointerUp={handleSheetPointerUp}
        aria-label={sheetExpanded ? t.sheetReduce : t.sheetExpand}
      >
        <span className="sheet-handle-pill" />
      </button>

      <div className="drawer-header">
        <div>
          <span
            className="drawer-house"
            style={{ color: style.accent, backgroundColor: style.bgTint }}
          >
            {getHouseLabel(character.group, lang)}
          </span>
          <h2 className="drawer-name">{character.name}</h2>
          {character.aka && (
            <div className="drawer-aka">
              {t.akaPrefix} {character.aka}
            </div>
          )}
          {roleSubtitle && <div className="drawer-title">{roleSubtitle}</div>}
        </div>
        <button
          type="button"
          className="drawer-close"
          onClick={onClose}
          aria-label={t.drawerClose}
        >
          <X size={18} />
        </button>
      </div>

      <div className="drawer-body" ref={bodyRef}>
        {/* Weight indicator */}
        <div className="drawer-stat-row">
          <div className="drawer-stat">
            <span className="drawer-stat-label">
              <Star size={13} /> {t.importanceLabel}
            </span>
            <span className="drawer-stat-value">
              {character.weight} / 5 · {getWeightLabel(character.weight, lang)}
            </span>
          </div>
          <div className="drawer-stat">
            <span className="drawer-stat-label">{t.generationLabel}</span>
            <span className="drawer-stat-value">{genValue}</span>
          </div>
        </div>

        {/* Dates */}
        {(character.dates.birth ||
          character.dates.death ||
          character.dates.reign) && (
          <div className="drawer-section">
            <div className="drawer-section-title">
              <Calendar size={14} /> {t.timelineTitle}
            </div>
            <div className="dates-grid">
              {character.dates.birth && (
                <div>
                  <span className="date-lbl">{t.birthLabel}</span>
                  <span className="date-val">{character.dates.birth}</span>
                </div>
              )}
              {character.dates.death && (
                <div>
                  <span className="date-lbl">{t.deathLabel}</span>
                  <span className="date-val">{character.dates.death}</span>
                </div>
              )}
              {character.dates.reign && (
                <div>
                  <span className="date-lbl">{t.reignLabel}</span>
                  <span className="date-val">{character.dates.reign}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Bio */}
        {bioText && (
          <div className="drawer-section">
            <div className="drawer-section-title">{t.storyTitle}</div>
            <p className="drawer-bio">{bioText}</p>
          </div>
        )}

        {/* Artifacts / Tags */}
        {tagsList.length > 0 && (
          <div className="drawer-section">
            <div className="drawer-section-title">
              <Crown size={14} /> {t.milestonesTitle}
            </div>
            <div className="chip-list">
              {tagsList.map((tag) => (
                <span key={tag} className="tag-chip">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Family connections in this tree */}
        <div className="drawer-section">
          <div className="drawer-section-title">
            <Users size={14} /> {t.kinshipTitle}
          </div>

          <div className="family-group">
            <span className="family-label">{t.parentsLabel}</span>
            {parents.length > 0 ? (
              <div className="chip-list">
                {parents.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="person-chip"
                    onClick={() => onSelectChar(p.id)}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            ) : (
              <span className="family-empty">{t.noParents}</span>
            )}
          </div>

          {spouses.length > 0 && (
            <div className="family-group">
              <span className="family-label">{t.spouseLabel}</span>
              <div className="chip-list">
                {spouses.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="person-chip"
                    onClick={() => onSelectChar(s.id)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {childrenInTree.length > 0 && (
            <div className="family-group">
              <span className="family-label">{t.childrenInTreeLabel}</span>
              <div className="chip-list">
                {childrenInTree.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="person-chip"
                    onClick={() => onSelectChar(c.id)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* External Wiki Links */}
        <div className="drawer-section">
          <div className="drawer-section-title">{t.exploreWikisTitle}</div>
          <div className="wiki-links">
            <a
              href={character.links.fandom}
              target="_blank"
              rel="noreferrer"
              className="wiki-btn"
            >
              <span>LotR Fandom Wiki</span>
              <ExternalLink size={14} />
            </a>
            <a
              href={character.links.tolkienGateway}
              target="_blank"
              rel="noreferrer"
              className="wiki-btn secondary"
            >
              <span>Tolkien Gateway</span>
              <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
}
