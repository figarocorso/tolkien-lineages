export interface TreeDefinition {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  dataUrl?: string;
  badge?: string;
  available: boolean;
}

export const DEFAULT_TREE_ID = "elros-elrond-ancestry";

export const TREE_CATALOG: TreeDefinition[] = [
  {
    id: "elros-elrond-ancestry",
    title: "Ascendencia de Elros y Elrond",
    shortTitle: "Elros y Elrond",
    subtitle: "Hacia la antigüedad · Padre y madre",
    dataUrl: "./data/elros-elrond-ancestry.json",
    badge: "Activo",
    available: true,
  },
  {
    id: "lotr-movies",
    title: "El Señor de los Anillos (Películas)",
    shortTitle: "ESDLA (Películas)",
    subtitle: "Aragorn, Arwen, Frodo y la Comunidad",
    badge: "Próximamente",
    available: false,
  },
  {
    id: "rings-of-power",
    title: "Los Anillos de Poder (Serie)",
    shortTitle: "Anillos de Poder",
    subtitle: "Galadriel, Elrond, Númenor y Celebrimbor",
    badge: "Próximamente",
    available: false,
  },
  {
    id: "house-of-finwe",
    title: "Casa de Finwë y Galadriel",
    shortTitle: "Casa de Finwë",
    subtitle: "Los Noldor y los Silmarils",
    badge: "Próximamente",
    available: false,
  },
];

export function getTreeDefinition(id: string): TreeDefinition {
  return (
    TREE_CATALOG.find((t) => t.id === id) ??
    TREE_CATALOG[0]
  );
}
