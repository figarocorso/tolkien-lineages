import type { CharacterNode } from "../types";

export interface HouseStyle {
  accent: string;
  bgTint: string;
  border: string;
  labelEs: string;
  shortLabel: string;
  legendLabel?: string;
}

const STYLES: Record<string, HouseStyle> = {
  halfelven: {
    accent: "#38bdf8",
    bgTint: "rgba(56, 189, 248, 0.12)",
    border: "rgba(56, 189, 248, 0.45)",
    labelEs: "Peredhil (Medio-elfos)",
    shortLabel: "Peredhil",
    legendLabel: "Peredhil",
  },
  noldor: {
    accent: "#818cf8",
    bgTint: "rgba(129, 140, 248, 0.12)",
    border: "rgba(129, 140, 248, 0.45)",
    labelEs: "Elfos Noldor",
    shortLabel: "Noldor",
    legendLabel: "Noldor",
  },
  vanyar: {
    accent: "#fbbf24",
    bgTint: "rgba(251, 191, 36, 0.12)",
    border: "rgba(251, 191, 36, 0.45)",
    labelEs: "Elfos Vanyar",
    shortLabel: "Vanyar",
    legendLabel: "Vanyar",
  },
  sindar: {
    accent: "#34d399",
    bgTint: "rgba(52, 211, 153, 0.12)",
    border: "rgba(52, 211, 153, 0.45)",
    labelEs: "Elfos Sindar",
    shortLabel: "Sindar",
    legendLabel: "Sindar",
  },
  teleri: {
    accent: "#2dd4bf",
    bgTint: "rgba(45, 212, 191, 0.12)",
    border: "rgba(45, 212, 191, 0.45)",
    labelEs: "Elfos Teleri",
    shortLabel: "Teleri",
  },
  maia: {
    accent: "#c084fc",
    bgTint: "rgba(192, 132, 252, 0.15)",
    border: "rgba(192, 132, 252, 0.55)",
    labelEs: "Maia (Ainur)",
    shortLabel: "Maia",
    legendLabel: "Maiar",
  },
  beor: {
    accent: "#f59e0b",
    bgTint: "rgba(245, 158, 11, 0.12)",
    border: "rgba(245, 158, 11, 0.42)",
    labelEs: "Casa de Bëor (Edain)",
    shortLabel: "Bëor",
    legendLabel: "Casa de Bëor",
  },
  hador: {
    accent: "#fb923c",
    bgTint: "rgba(251, 146, 60, 0.12)",
    border: "rgba(251, 146, 60, 0.42)",
    labelEs: "Casa de Hador (Edain)",
    shortLabel: "Hador",
    legendLabel: "Casa de Hador",
  },
  haladin: {
    accent: "#a3e635",
    bgTint: "rgba(163, 230, 53, 0.11)",
    border: "rgba(163, 230, 53, 0.38)",
    labelEs: "Haladin (Edain)",
    shortLabel: "Haladin",
    legendLabel: "Haladin",
  },
};

const DEFAULT_STYLE: HouseStyle = {
  accent: "#94a3b8",
  bgTint: "rgba(148, 163, 184, 0.12)",
  border: "rgba(148, 163, 184, 0.38)",
  labelEs: "Tierra Media",
  shortLabel: "Tierra Media",
};

export interface LegendItem {
  group: string;
  label: string;
  accent: string;
}

export const HOUSE_LEGEND_ITEMS: LegendItem[] = Object.entries(STYLES)
  .filter(([, style]) => Boolean(style.legendLabel))
  .map(([group, style]) => ({
    group,
    label: style.legendLabel!,
    accent: style.accent,
  }));

export function getHouseStyle(group: string): HouseStyle {
  return STYLES[group] ?? DEFAULT_STYLE;
}

export function getWeightLabel(weight: number): string {
  switch (weight) {
    case 5:
      return "Legendario";
    case 4:
      return "Clave";
    case 3:
      return "Notable";
    case 2:
      return "Secundario";
    default:
      return "Lore profundo";
  }
}

export function formatShortRole(character: CharacterNode, maxLen = 24): string {
  const raw = character.roleTag || character.title || character.groupLabel;
  const firstPart = raw.split("·")[0].trim();
  return firstPart.length <= maxLen ? firstPart : raw;
}
