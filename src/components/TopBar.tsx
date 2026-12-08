import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Info,
  Lock,
  Search,
  Sparkles,
  Trees,
  X,
} from "lucide-react";
import {
  TREE_CATALOG,
  type TreeDefinition,
} from "../config/trees";
import type { LayoutMode } from "../layout";

const WEIGHT_PRESETS = [
  { value: 4, label: "Leyendas", hint: "Peso 4+" },
  { value: 3, label: "Esencial", hint: "Peso 3+" },
  { value: 2, label: "Detalle", hint: "Peso 2+" },
  { value: 1, label: "Completo", hint: "Todos" },
];

interface TopBarProps {
  activeTree: TreeDefinition;
  onSelectTree: (treeId: string) => void;
  minWeight: number;
  onChangeMinWeight: (w: number) => void;
  layoutMode: LayoutMode;
  onChangeLayoutMode: (m: LayoutMode) => void;
  visibleCount: number;
  totalCount: number;
  searchQuery: string;
  matchCount: number;
  onSearchChange: (q: string) => void;
  onOpenAttribution: () => void;
}

export function TopBar({
  activeTree,
  onSelectTree,
  minWeight,
  onChangeMinWeight,
  layoutMode,
  onChangeLayoutMode,
  visibleCount,
  totalCount,
  searchQuery,
  matchCount,
  onSearchChange,
  onOpenAttribution,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            <Sparkles size={17} />
          </span>
          <div className="brand-text">
            <div className="brand-name">Areion Lineages</div>
            <div className="brand-sub">Genealogía de la Tierra Media</div>
          </div>
        </div>

        <div className="tree-selector" ref={menuRef}>
          <button
            type="button"
            className="tree-selector-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
          >
            <Trees size={15} className="tree-selector-icon" />
            <span className="tree-selector-title tree-title-desktop">
              {activeTree.title}
            </span>
            <span className="tree-selector-title tree-title-mobile">
              {activeTree.shortTitle}
            </span>
            <ChevronDown
              size={15}
              className={`chevron ${menuOpen ? "open" : ""}`}
            />
          </button>

          {menuOpen && (
            <div className="tree-dropdown" role="menu">
              <div className="tree-dropdown-header">
                Árboles genealógicos curados
              </div>
              {TREE_CATALOG.map((opt) => {
                const isSelected = opt.id === activeTree.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!opt.available}
                    className={`tree-dropdown-item ${
                      isSelected ? "active" : ""
                    } ${opt.available ? "" : "disabled"}`}
                    onClick={() => {
                      if (!opt.available) return;
                      onSelectTree(opt.id);
                      setMenuOpen(false);
                    }}
                  >
                    <div className="tree-dropdown-item-main">
                      <span className="tree-dropdown-item-title">
                        {!opt.available && <Lock size={12} />}
                        {opt.title}
                      </span>
                      <span className="tree-dropdown-item-sub">
                        {opt.subtitle}
                      </span>
                    </div>
                    {opt.badge && (
                      <span
                        className={`tree-dropdown-badge ${
                          opt.available ? "live" : "soon"
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Mobile-only compact action buttons in row 1 */}
        <div className="mobile-top-actions">
          <button
            type="button"
            className={`icon-btn ${searchQuery ? "active" : ""}`}
            onClick={() => setMobileSearchOpen((o) => !o)}
            title="Buscar ancestro"
            aria-label="Buscar ancestro"
          >
            <Search size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenAttribution}
            title="Fuentes, licencia y sistema de pesos"
            aria-label="Fuentes y licencia"
          >
            <Info size={16} />
          </button>
        </div>
      </div>

      {mobileSearchOpen && (
        <div className="mobile-search-bar">
          <Search size={15} className="mobile-search-icon" />
          <input
            ref={mobileSearchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar ancestro (ej. Beren, Finwë)..."
            aria-label="Buscar ancestro"
          />
          {searchQuery.trim() && (
            <span className="mobile-search-count">{matchCount}</span>
          )}
          <button
            type="button"
            className="mobile-search-close"
            onClick={() => {
              onSearchChange("");
              setMobileSearchOpen(false);
            }}
            aria-label="Cerrar búsqueda"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="topbar-center">
        <div
          className="weight-segmented weight-presets"
          role="group"
          aria-label="Nivel de detalle por peso de personaje"
        >
          {WEIGHT_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              className={`weight-btn ${minWeight === preset.value ? "active" : ""}`}
              onClick={() => onChangeMinWeight(preset.value)}
              title={
                preset.value === 1
                  ? `${preset.hint} (${totalCount})`
                  : preset.hint
              }
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div
          className="weight-segmented layout-mode-segmented"
          role="group"
          aria-label="Modo de distribución"
        >
          <button
            type="button"
            className={`weight-btn ${layoutMode === "couples" ? "active" : ""}`}
            onClick={() => onChangeLayoutMode("couples")}
            title="Padre y madre siempre juntos"
          >
            Parejas
          </button>
          <button
            type="button"
            className={`weight-btn ${layoutMode === "branches" ? "active" : ""}`}
            onClick={() => onChangeLayoutMode("branches")}
            title="Ramas centradas sobre cada ancestro"
          >
            Ramas
          </button>
        </div>
        <span className="node-counter" title="Personajes visibles en el árbol">
          {visibleCount} / {totalCount}
        </span>
      </div>

      <div className="topbar-right">
        <div className="search-box">
          <Search size={14} className="search-icon" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar ancestro..."
            aria-label="Buscar ancestro"
          />
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={onOpenAttribution}
          title="Fuentes, licencia y sistema de pesos"
          aria-label="Fuentes y licencia"
        >
          <Info size={16} />
        </button>
      </div>
    </header>
  );
}
