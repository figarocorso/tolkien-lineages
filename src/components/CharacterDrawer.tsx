import { useEffect, useRef, useState } from "react";
import { X, ExternalLink, Calendar, Crown, Users, Star } from "lucide-react";
import type { CharacterNode } from "../types";
import { getHouseStyle, getWeightLabel } from "../utils/houseTheme";

interface CharacterDrawerProps {
  character: CharacterNode | null;
  allNodes: Record<string, CharacterNode>;
  onClose: () => void;
  onSelectChar: (charId: string) => void;
}

export function CharacterDrawer({
  character,
  allNodes,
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

  const style = getHouseStyle(character.group);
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

  return (
    <aside
      className={`drawer ${sheetExpanded ? "sheet-expanded" : ""}`}
      aria-label={`Ficha de ${character.name}`}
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
        aria-label={sheetExpanded ? "Reducir ficha" : "Ampliar ficha"}
      >
        <span className="sheet-handle-pill" />
      </button>

      <div className="drawer-header">
        <div>
          <span
            className="drawer-house"
            style={{ color: style.accent, backgroundColor: style.bgTint }}
          >
            {style.labelEs}
          </span>
          <h2 className="drawer-name">{character.name}</h2>
          {character.aka && (
            <div className="drawer-aka">También conocido como: {character.aka}</div>
          )}
          {(character.roleTag || character.title) && (
            <div className="drawer-title">
              {character.roleTag || character.title}
            </div>
          )}
        </div>
        <button
          type="button"
          className="drawer-close"
          onClick={onClose}
          aria-label="Cerrar ficha"
        >
          <X size={18} />
        </button>
      </div>

      <div className="drawer-body" ref={bodyRef}>
        {/* Weight indicator */}
        <div className="drawer-stat-row">
          <div className="drawer-stat">
            <span className="drawer-stat-label">
              <Star size={13} /> Relevancia (peso)
            </span>
            <span className="drawer-stat-value">
              {character.weight} / 5 · {getWeightLabel(character.weight)}
            </span>
          </div>
          <div className="drawer-stat">
            <span className="drawer-stat-label">Generación</span>
            <span className="drawer-stat-value">
              {character.generation === 0
                ? "Raíz (Elros y Elrond)"
                : `-${character.generation} hacia la antigüedad`}
            </span>
          </div>
        </div>

        {/* Dates */}
        {(character.dates.birth ||
          character.dates.death ||
          character.dates.reign) && (
          <div className="drawer-section">
            <div className="drawer-section-title">
              <Calendar size={14} /> Cronología
            </div>
            <div className="dates-grid">
              {character.dates.birth && (
                <div>
                  <span className="date-lbl">Nacimiento</span>
                  <span className="date-val">{character.dates.birth}</span>
                </div>
              )}
              {character.dates.death && (
                <div>
                  <span className="date-lbl">Fallecimiento</span>
                  <span className="date-val">{character.dates.death}</span>
                </div>
              )}
              {character.dates.reign && (
                <div>
                  <span className="date-lbl">Reinado</span>
                  <span className="date-val">{character.dates.reign}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Bio */}
        {character.bio && (
          <div className="drawer-section">
            <div className="drawer-section-title">Historia</div>
            <p className="drawer-bio">{character.bio}</p>
          </div>
        )}

        {/* Artifacts / Tags */}
        {character.tags.length > 0 && (
          <div className="drawer-section">
            <div className="drawer-section-title">
              <Crown size={14} /> Hitos y reliquias
            </div>
            <div className="chip-list">
              {character.tags.map((t) => (
                <span key={t} className="tag-chip">
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Family connections in this tree */}
        <div className="drawer-section">
          <div className="drawer-section-title">
            <Users size={14} /> Parentesco directo
          </div>

          <div className="family-group">
            <span className="family-label">Padres</span>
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
              <span className="family-empty">
                Sin padres registrados en el legendarium
              </span>
            )}
          </div>

          {spouses.length > 0 && (
            <div className="family-group">
              <span className="family-label">Pareja</span>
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
              <span className="family-label">Hijos (en este árbol)</span>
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
          <div className="drawer-section-title">Explorar en wikis</div>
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
