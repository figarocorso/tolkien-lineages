import { useEffect, useMemo, useState } from "react";
import { AttributionModal } from "./components/AttributionModal";
import { AncestryTree } from "./components/AncestryTree";
import { CharacterDrawer } from "./components/CharacterDrawer";
import { MobileLineageView } from "./components/MobileLineageView";
import { TopBar } from "./components/TopBar";
import {
  DEFAULT_TREE_ID,
  TREE_CATALOG,
  getTreeDefinition,
} from "./config/trees";
import { useIsMobile } from "./hooks/useIsMobile";
import { useTreeData } from "./hooks/useTreeData";
import { UI, type Lang } from "./i18n";
import {
  computeAncestryLayout,
  searchCharacters,
  type LayoutMode,
} from "./layout";

function getInitialTreeId(): string {
  const param = new URLSearchParams(window.location.search).get("tree");
  if (param && TREE_CATALOG.some((t) => t.id === param && t.available)) {
    return param;
  }
  return DEFAULT_TREE_ID;
}

function getInitialLang(): Lang {
  const param = new URLSearchParams(window.location.search).get("lang");
  if (param === "en" || param === "es") return param;
  try {
    const saved = window.localStorage.getItem("tolkien-lineages-lang");
    if (saved === "en" || saved === "es") return saved;
  } catch {
    // ignore storage errors
  }
  return "es";
}

export function App() {
  const [activeTreeId, setActiveTreeId] = useState<string>(getInitialTreeId);
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const { treeData, error } = useTreeData(activeTreeId);
  const [minWeight, setMinWeight] = useState<number>(3);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("couples");
  const [manualOverrides, setManualOverrides] = useState<
    Record<string, boolean>
  >({});
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [attributionOpen, setAttributionOpen] = useState<boolean>(false);
  const isMobile = useIsMobile();

  const activeTree = getTreeDefinition(activeTreeId);
  const t = UI[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem("tolkien-lineages-lang", lang);
    } catch {
      // ignore storage errors
    }
    const url = new URL(window.location.href);
    if (activeTreeId === DEFAULT_TREE_ID) {
      url.searchParams.delete("tree");
    } else {
      url.searchParams.set("tree", activeTreeId);
    }
    if (lang === "es") {
      url.searchParams.delete("lang");
    } else {
      url.searchParams.set("lang", lang);
    }
    window.history.replaceState({}, "", url);
  }, [activeTreeId, lang]);

  useEffect(() => {
    if (!treeData) return;
    setMinWeight(treeData.defaultMinWeight ?? 3);
    setManualOverrides({});
    setSelectedCharId(null);
    setSearchQuery("");
  }, [treeData]);

  const visibleCount = useMemo(() => {
    if (!treeData) return 0;
    return computeAncestryLayout(
      treeData,
      minWeight,
      manualOverrides,
      undefined,
      layoutMode
    ).visibleCount;
  }, [treeData, minWeight, manualOverrides, layoutMode]);

  const highlightedIds = useMemo(
    () => (treeData ? searchCharacters(searchQuery, treeData.nodes) : new Set<string>()),
    [searchQuery, treeData]
  );

  const handleChangeMinWeight = (w: number) => {
    setMinWeight(w);
    setManualOverrides({});
  };

  const handleToggleBranch = (
    instanceId: string,
    currentlyExpanded: boolean
  ) => {
    setManualOverrides((prev) => ({
      ...prev,
      [instanceId]: !currentlyExpanded,
    }));
  };

  if (error) {
    return (
      <div className="state-screen">
        <h1>{t.errorTitle}</h1>
        <p>{error}</p>
        <p className="hint">
          {t.errorHintPrefix} <code>./tolkien-lineages data</code>{" "}
          {t.errorHintSuffix}
        </p>
      </div>
    );
  }

  if (!treeData) {
    return (
      <div className="state-screen">
        <div className="spinner" />
        <p>{t.loadingText}</p>
      </div>
    );
  }

  const selectedCharacter = selectedCharId
    ? treeData.nodes[selectedCharId] ?? null
    : null;

  return (
    <div className="app-shell">
      <TopBar
        activeTree={activeTree}
        direction={treeData.direction}
        onSelectTree={setActiveTreeId}
        lang={lang}
        onChangeLang={setLang}
        minWeight={minWeight}
        onChangeMinWeight={handleChangeMinWeight}
        layoutMode={layoutMode}
        onChangeLayoutMode={setLayoutMode}
        visibleCount={visibleCount}
        totalCount={treeData.stats.totalCharacters}
        searchQuery={searchQuery}
        matchCount={highlightedIds.size}
        onSearchChange={setSearchQuery}
        onOpenAttribution={() => setAttributionOpen(true)}
      />

      <main className="app-main">
        {isMobile ? (
          <MobileLineageView
            treeData={treeData}
            lang={lang}
            minWeight={minWeight}
            selectedCharId={selectedCharId}
            highlightedIds={highlightedIds}
            onSelectChar={setSelectedCharId}
            onClearSelection={() => setSelectedCharId(null)}
          />
        ) : (
          <AncestryTree
            treeData={treeData}
            lang={lang}
            minWeight={minWeight}
            layoutMode={layoutMode}
            manualOverrides={manualOverrides}
            allNodes={treeData.nodes}
            selectedCharId={selectedCharId}
            highlightedIds={highlightedIds}
            onSelectChar={setSelectedCharId}
            onClearSelection={() => setSelectedCharId(null)}
            onToggleBranch={handleToggleBranch}
            onResetBranches={() => setManualOverrides({})}
            hasManualOverrides={Object.keys(manualOverrides).length > 0}
          />
        )}

        <CharacterDrawer
          character={selectedCharacter}
          allNodes={treeData.nodes}
          direction={treeData.direction}
          lang={lang}
          onClose={() => setSelectedCharId(null)}
          onSelectChar={setSelectedCharId}
        />
      </main>

      <AttributionModal
        open={attributionOpen}
        source={treeData.source}
        lang={lang}
        onClose={() => setAttributionOpen(false)}
      />
    </div>
  );
}

export default App;
