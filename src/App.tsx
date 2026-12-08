import { useEffect, useMemo, useState } from "react";
import type { AncestryTreeData } from "./types";
import {
  computeAncestryLayout,
  type LayoutMode,
} from "./utils/treeLayout";
import { TopBar } from "./components/TopBar";
import { AncestryTree } from "./components/AncestryTree";
import { MobileLineageView } from "./components/MobileLineageView";
import { CharacterDrawer } from "./components/CharacterDrawer";
import { AttributionModal } from "./components/AttributionModal";

function useIsMobile(breakpoint = 768): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth <= breakpoint : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [breakpoint]);

  return isMobile;
}

export function App() {
  const [treeData, setTreeData] = useState<AncestryTreeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [minWeight, setMinWeight] = useState<number>(3);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("couples");
  const [manualOverrides, setManualOverrides] = useState<
    Record<string, boolean>
  >({});
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [attributionOpen, setAttributionOpen] = useState<boolean>(false);
  const isMobile = useIsMobile(768);

  useEffect(() => {
    fetch("./data/elros-elrond-ancestry.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: AncestryTreeData) => {
        setTreeData(data);
        setMinWeight(data.defaultMinWeight ?? 3);
      })
      .catch((err) => {
        setError(String(err));
      });
  }, []);

  const layout = useMemo(() => {
    if (!treeData) return null;
    return computeAncestryLayout(
      treeData,
      minWeight,
      manualOverrides,
      undefined,
      layoutMode
    );
  }, [treeData, minWeight, manualOverrides, layoutMode]);

  const highlightedIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !treeData) return new Set<string>();
    const matches = new Set<string>();
    for (const node of Object.values(treeData.nodes)) {
      const hay = `${node.name} ${node.aka || ""} ${node.title || ""} ${node.roleTag || ""} ${node.groupLabel}`.toLowerCase();
      if (hay.includes(q)) matches.add(node.id);
    }
    return matches;
  }, [searchQuery, treeData]);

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

  const handleResetBranches = () => {
    setManualOverrides({});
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

  if (!treeData || !layout) {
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
        minWeight={minWeight}
        onChangeMinWeight={handleChangeMinWeight}
        layoutMode={layoutMode}
        onChangeLayoutMode={setLayoutMode}
        visibleCount={layout.visibleCount}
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
            onResetBranches={handleResetBranches}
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
