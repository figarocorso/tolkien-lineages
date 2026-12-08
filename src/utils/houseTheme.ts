import { getLocalizedRoleTag, type Lang } from "../i18n";
import type { CharacterNode } from "../types";

export interface HouseStyle {
  accent: string;
  bgTint: string;
  border: string;
  labelEs: string;
  labelEn: string;
  shortLabel: string;
  legendLabel?: string;
  legendLabelEn?: string;
}

const STYLES: Record<string, HouseStyle> = {
  halfelven: {
    accent: "#38bdf8",
    bgTint: "rgba(56, 189, 248, 0.12)",
    border: "rgba(56, 189, 248, 0.45)",
    labelEs: "Peredhil (Medio-elfos)",
    labelEn: "Peredhil (Half-elven)",
    shortLabel: "Peredhil",
    legendLabel: "Peredhil",
    legendLabelEn: "Half-elven",
  },
  noldor: {
    accent: "#818cf8",
    bgTint: "rgba(129, 140, 248, 0.12)",
    border: "rgba(129, 140, 248, 0.45)",
    labelEs: "Elfos Noldor",
    labelEn: "Noldor Elves",
    shortLabel: "Noldor",
    legendLabel: "Noldor",
    legendLabelEn: "Noldor",
  },
  vanyar: {
    accent: "#fbbf24",
    bgTint: "rgba(251, 191, 36, 0.12)",
    border: "rgba(251, 191, 36, 0.45)",
    labelEs: "Elfos Vanyar",
    labelEn: "Vanyar Elves",
    shortLabel: "Vanyar",
    legendLabel: "Vanyar",
    legendLabelEn: "Vanyar",
  },
  sindar: {
    accent: "#34d399",
    bgTint: "rgba(52, 211, 153, 0.12)",
    border: "rgba(52, 211, 153, 0.45)",
    labelEs: "Elfos Sindar",
    labelEn: "Sindar Elves",
    shortLabel: "Sindar",
    legendLabel: "Sindar",
    legendLabelEn: "Sindar",
  },
  teleri: {
    accent: "#2dd4bf",
    bgTint: "rgba(45, 212, 191, 0.12)",
    border: "rgba(45, 212, 191, 0.45)",
    labelEs: "Elfos Teleri",
    labelEn: "Teleri Elves",
    shortLabel: "Teleri",
    legendLabel: "Teleri",
    legendLabelEn: "Teleri",
  },
  numenor: {
    accent: "#60a5fa",
    bgTint: "rgba(96, 165, 250, 0.14)",
    border: "rgba(96, 165, 250, 0.48)",
    labelEs: "Reyes de Númenor",
    labelEn: "Kings of Númenor",
    shortLabel: "Númenor",
    legendLabel: "Númenor",
    legendLabelEn: "Númenor",
  },
  arnor: {
    accent: "#22c55e",
    bgTint: "rgba(34, 197, 94, 0.13)",
    border: "rgba(34, 197, 94, 0.45)",
    labelEs: "Dúnedain de Arnor",
    labelEn: "Dúnedain of Arnor",
    shortLabel: "Arnor",
    legendLabel: "Dúnedain",
    legendLabelEn: "Dúnedain",
  },
  maia: {
    accent: "#c084fc",
    bgTint: "rgba(192, 132, 252, 0.15)",
    border: "rgba(192, 132, 252, 0.55)",
    labelEs: "Maia (Ainur)",
    labelEn: "Maia (Ainur)",
    shortLabel: "Maia",
    legendLabel: "Maiar",
    legendLabelEn: "Maiar",
  },
  beor: {
    accent: "#f59e0b",
    bgTint: "rgba(245, 158, 11, 0.12)",
    border: "rgba(245, 158, 11, 0.42)",
    labelEs: "Casa de Bëor (Edain)",
    labelEn: "House of Bëor (Edain)",
    shortLabel: "Bëor",
    legendLabel: "Casa de Bëor",
    legendLabelEn: "House of Bëor",
  },
  hador: {
    accent: "#fb923c",
    bgTint: "rgba(251, 146, 60, 0.12)",
    border: "rgba(251, 146, 60, 0.42)",
    labelEs: "Casa de Hador (Edain)",
    labelEn: "House of Hador (Edain)",
    shortLabel: "Hador",
    legendLabel: "Casa de Hador",
    legendLabelEn: "House of Hador",
  },
  haladin: {
    accent: "#a3e635",
    bgTint: "rgba(163, 230, 53, 0.11)",
    border: "rgba(163, 230, 53, 0.38)",
    labelEs: "Haladin (Edain)",
    labelEn: "Haladin (Edain)",
    shortLabel: "Haladin",
    legendLabel: "Haladin",
    legendLabelEn: "Haladin",
  },
};

const DEFAULT_STYLE: HouseStyle = {
  accent: "#94a3b8",
  bgTint: "rgba(148, 163, 184, 0.12)",
  border: "rgba(148, 163, 184, 0.38)",
  labelEs: "Tierra Media",
  labelEn: "Middle-earth",
  shortLabel: "Tierra Media",
};

export interface LegendItem {
  group: string;
  label: string;
  accent: string;
}

export function getLegendItemsForNodes(
  nodes?: Record<string, CharacterNode>,
  lang: Lang = "es"
): LegendItem[] {
  const allItems: LegendItem[] = Object.entries(STYLES)
    .filter(([, style]) => Boolean(style.legendLabel))
    .map(([group, style]) => ({
      group,
      label: lang === "en" ? style.legendLabelEn ?? style.legendLabel! : style.legendLabel!,
      accent: style.accent,
    }));

  if (!nodes) return allItems;
  const present = new Set(Object.values(nodes).map((n) => n.group));
  const filtered = allItems.filter((item) => present.has(item.group));
  return filtered.length > 0 ? filtered : allItems;
}

export function getHouseStyle(group: string): HouseStyle {
  return STYLES[group] ?? DEFAULT_STYLE;
}

export function getHouseLabel(group: string, lang: Lang = "es"): string {
  const style = getHouseStyle(group);
  return lang === "en" ? style.labelEn : style.labelEs;
}

export function getWeightLabel(weight: number, lang: Lang = "es"): string {
  if (lang === "en") {
    switch (weight) {
      case 5:
        return "Legendary";
      case 4:
        return "Major";
      case 3:
        return "Notable";
      case 2:
        return "Minor";
      default:
        return "Deep lore";
    }
  }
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

export function formatShortRole(
  character: CharacterNode,
  maxLen = 24,
  lang: Lang = "es"
): string {
  const raw =
    getLocalizedRoleTag(character, lang) ||
    character.title ||
    character.groupLabel;
  const firstPart = raw.split("·")[0].trim();
  return firstPart.length <= maxLen ? firstPart : raw;
}
