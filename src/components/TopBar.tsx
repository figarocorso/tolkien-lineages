import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Info,
  Search,
  Sparkles,
  Trees,
  X,
} from "lucide-react";
import {
  TREE_CATALOG,
  getTreeShortTitle,
  getTreeSubtitle,
  getTreeTitle,
  type TreeDefinition,
} from "../config/trees";
import { UI, type Lang } from "../i18n";
import type { LayoutMode } from "../layout";
import type { AncestryTreeData } from "../types";
import { LanguageSwitch } from "./LanguageSwitch";

interface TopBarProps {
  activeTree: TreeDefinition;
  direction: AncestryTreeData["direction"];
  onSelectTree: (treeId: string) => void;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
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
  direction,
  onSelectTree,
  lang,
  onChangeLang,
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
  const t = UI[lang];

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
            <div className="brand-name">Tolkien Lineages</div>
            <div className="brand-sub">{t.brandSub}</div>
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
              {getTreeTitle(activeTree, lang)}
            </span>
            <span className="tree-selector-title tree-title-mobile">
              {getTreeShortTitle(activeTree, lang)}
            </span>
            <ChevronDown
              size={15}
              className={`chevron ${menuOpen ? "open" : ""}`}
            />
          </button>

          {menuOpen && (
            <div className="tree-dropdown" role="menu">
              <div className="tree-dropdown-header">{t.dropdownHeader}</div>
              {TREE_CATALOG.map((opt) => {
                const isSelected = opt.id === activeTree.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`tree-dropdown-item ${
                      isSelected ? "active" : ""
                    }`}
                    onClick={() => {
                      onSelectTree(opt.id);
                      setMenuOpen(false);
                    }}
                  >
                    <div className="tree-dropdown-item-main">
                      <span className="tree-dropdown-item-title">
                        {getTreeTitle(opt, lang)}
                      </span>
                      <span className="tree-dropdown-item-sub">
                        {getTreeSubtitle(opt, lang)}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="tree-dropdown-badge live">
                        {t.activeBadge}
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
          <LanguageSwitch lang={lang} onChangeLang={onChangeLang} compact />
          <button
            type="button"
            className={`icon-btn ${searchQuery ? "active" : ""}`}
            onClick={() => setMobileSearchOpen((o) => !o)}
            title={t.searchAria}
            aria-label={t.searchAria}
          >
            <Search size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenAttribution}
            title={t.infoTitle}
            aria-label={t.infoAria}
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
            placeholder={t.searchPlaceholderMobile}
            aria-label={t.searchAria}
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
            aria-label={t.closeSearch}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="topbar-center">
        <div
          className="weight-segmented weight-presets"
          role="group"
          aria-label={t.weightGroupAria}
        >
          {t.weightPresets.map((preset) => (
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
        {direction === "ancestors-up" && (
          <div
            className="weight-segmented layout-mode-segmented"
            role="group"
            aria-label={t.layoutGroupAria}
          >
            <button
              type="button"
              className={`weight-btn ${layoutMode === "couples" ? "active" : ""}`}
              onClick={() => onChangeLayoutMode("couples")}
              title={t.couplesHint}
            >
              {t.couplesMode}
            </button>
            <button
              type="button"
              className={`weight-btn ${layoutMode === "branches" ? "active" : ""}`}
              onClick={() => onChangeLayoutMode("branches")}
              title={t.branchesHint}
            >
              {t.branchesMode}
            </button>
          </div>
        )}
        <span className="node-counter" title={t.nodeCounterTitle}>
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
            placeholder={t.searchPlaceholder}
            aria-label={t.searchAria}
          />
        </div>

        <LanguageSwitch lang={lang} onChangeLang={onChangeLang} />

        <button
          type="button"
          className="icon-btn"
          onClick={onOpenAttribution}
          title={t.infoTitle}
          aria-label={t.infoAria}
        >
          <Info size={16} />
        </button>
      </div>
    </header>
  );
}
