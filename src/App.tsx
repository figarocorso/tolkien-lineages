import { useEffect, useMemo, useState } from "react";
import { AttributionModal } from "./components/AttributionModal";
import { AncestryTree } from "./components/AncestryTree";
import { CharacterDrawer } from "./components/CharacterDrawer";
import { MobileLineageView } from "./components/MobileLineageView";
import { TopBar } from "./components/TopBar";
import { DEFAULT_TREE_ID, getTreeDefinition } from "./config/trees";
import { useIsMobile } from "./hooks/useIsMobile";
import { useTreeData } from "./hooks/useTreeData";
import {
  computeAncestryLayout,
  searchCharacters,
  type LayoutMode,
} from "./layout";

export function App() {
  const [activeTreeId, setActiveTreeId] = useState<string>(DEFAULT_TREE_ID);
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
        <h1>No se pudieron cargar los datos</h1>
        <p>{error}</p>
        <p className="hint">
          Ejecuta <code>./areion-lineages data</code> y vuelve a intentarlo.
        </p>
      </div>
    );
  }

  if (!treeData) {
    return (
      <div className="state-screen">
        <div className="spinner" />
        <p>Cargando linajes de la Tierra Media…</p>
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
        onSelectTree={setActiveTreeId}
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
            minWeight={minWeight}
            selectedCharId={selectedCharId}
            highlightedIds={highlightedIds}
            onSelectChar={setSelectedCharId}
            onClearSelection={() => setSelectedCharId(null)}
          />
        ) : (
          <AncestryTree
            treeData={treeData}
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
          onClose={() => setSelectedCharId(null)}
          onSelectChar={setSelectedCharId}
        />
      </main>

      <AttributionModal
        open={attributionOpen}
        source={treeData.source}
        onClose={() => setAttributionOpen(false)}
      />
    </div>
  );
}

export default App;
