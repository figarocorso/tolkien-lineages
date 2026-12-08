import { useEffect, useState } from "react";
import type { AncestryTreeData } from "../types";
import { getTreeDefinition } from "../config/trees";

interface UseTreeDataResult {
  treeData: AncestryTreeData | null;
  error: string | null;
  loading: boolean;
}

export function useTreeData(treeId: string): UseTreeDataResult {
  const [treeData, setTreeData] = useState<AncestryTreeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const def = getTreeDefinition(treeId);
    if (!def.dataUrl) {
      setError(`El árbol "${def.title}" aún no tiene datos disponibles.`);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(def.dataUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<AncestryTreeData>;
      })
      .then((data) => {
        setTreeData(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(String(err));
        setLoading(false);
      });

    return () => controller.abort();
  }, [treeId]);

  return { treeData, error, loading };
}
