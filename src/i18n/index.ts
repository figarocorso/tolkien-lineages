import type { AncestryTreeData, CharacterNode } from "../types";

export type Lang = "es" | "en";

export const UI = {
  es: {
    brandSub: "Genealogía de la Tierra Media",
    dropdownHeader: "Árboles genealógicos curados",
    activeBadge: "Activo",
    searchPlaceholder: "Buscar personaje...",
    searchPlaceholderMobile: "Buscar personaje (ej. Beren, Finwë)...",
    searchAria: "Buscar personaje",
    closeSearch: "Cerrar búsqueda",
    infoTitle: "Fuentes, licencia y sistema de pesos",
    infoAria: "Fuentes y licencia",
    switchLangAria: "Cambiar idioma",
    weightPresets: [
      { value: 4, label: "Leyendas", hint: "Peso 4+" },
      { value: 3, label: "Esencial", hint: "Peso 3+" },
      { value: 2, label: "Detalle", hint: "Peso 2+" },
      { value: 1, label: "Completo", hint: "Todos" },
    ],
    weightGroupAria: "Nivel de detalle por peso de personaje",
    layoutGroupAria: "Modo de distribución",
    couplesMode: "Parejas",
    couplesHint: "Padre y madre siempre juntos",
    branchesMode: "Ramas",
    branchesHint: "Ramas centradas sobre cada ancestro",
    nodeCounterTitle: "Personajes visibles en el árbol",
    loadingText: "Cargando linajes de la Tierra Media…",
    errorTitle: "No se pudieron cargar los datos",
    errorHintPrefix: "Ejecuta",
    errorHintSuffix: "y vuelve a intentarlo.",
    startingPoint: "Punto de partida",
    lineageOf: (name: string) => `Linaje de ${name}`,
    founderCaption: (label: string) => `Fundador · ${label}`,
    collapseBranch: (name: string) => `Contraer rama de ${name}`,
    expandAncestors: (count: number) => `Expandir +${count} ancestros`,
    expandDescendants: (count: number) => `Expandir +${count} descendientes`,
    expandWithHint: (count: number, hint: string) => `Expandir +${count}: ${hint}`,
    dupBadgeTitle: "También aparece en otra rama",
    bottomHintPrefix: "Haz click para fijar ascendencia y descendencia · Pulsa en",
    bottomHintSuffix: "para abrir ramas cortadas",
    resetBranches: "Restablecer ramas",
    legendAria: "Leyenda de linajes",
    // Mobile
    antiquityCapUp: (levels: number) => `Hacia la antigüedad · Nivel -${levels}`,
    antiquityCapDown: (levels: number) => `Descendencia · ${levels} generaciones`,
    viewParents: "Ver padres",
    viewChildren: "Ver hijos",
    nAncestors: (n: number) => `${n} ancestros`,
    nDescendants: (n: number) => `${n} descendientes`,
    mobileReset: "Inicio",
    // Drawer
    drawerAria: (name: string) => `Ficha de ${name}`,
    sheetExpand: "Ampliar ficha",
    sheetReduce: "Reducir ficha",
    drawerClose: "Cerrar ficha",
    akaPrefix: "También conocido como:",
    importanceLabel: "Relevancia (peso)",
    generationLabel: "Generación",
    genRootUp: "Raíz del árbol",
    genRootDown: "Fundador del linaje",
    genUp: (g: number) => `-${g} hacia la antigüedad`,
    genDown: (g: number) => `+${g} desde el fundador`,
    timelineTitle: "Cronología",
    birthLabel: "Nacimiento",
    deathLabel: "Fallecimiento",
    reignLabel: "Reinado",
    storyTitle: "Historia",
    milestonesTitle: "Hitos y reliquias",
    kinshipTitle: "Parentesco directo",
    parentsLabel: "Padres",
    noParents: "Sin padres registrados en el legendarium",
    spouseLabel: "Pareja",
    childrenInTreeLabel: "Hijos (en este árbol)",
    exploreWikisTitle: "Explorar en wikis",
    // Attribution modal
    modalAria: "Fuentes y sistema de pesos",
    modalTitle: "Sobre Tolkien Lineages",
    modalIntro:
      "muestra genealogías curadas de la Tierra Media pensadas para personas normales: claras, interactivas y sin abrumar con ramas secundarias interminables.",
    modalWeightsHeading: "Sistema de pesos y podado de ramas",
    modalWeightsBody1: "Cada personaje tiene un",
    modalWeightsStrong: "peso del 1 al 5",
    modalWeightsBody2: "según su importancia narrativa. En el modo",
    modalWeightsEm: "Esencial (3+)",
    modalWeightsBody3:
      ", las ramas desconocidas o de lore muy profundo se cortan automáticamente en una etiqueta",
    modalWeightsCode: "+ N ancestros",
    modalWeightsBody4: "que puedes expandir o contraer cuando quieras.",
    modalSourcesHeading: "Fuentes y licencia de datos",
    modalSourcesBody1: "Los datos genealógicos base, fechas y biografías provienen de",
    modalSourcesLicense: "bajo licencia",
    modalSourcesLinks: "Los enlaces externos dirigen a",
    modalSourcesAnd: "y",
    modalFootnote:
      "Proyecto fan no oficial, no afiliado con Tolkien Estate ni Middle-earth Enterprises.",
  },
  en: {
    brandSub: "Genealogy of Middle-earth",
    dropdownHeader: "Curated family trees",
    activeBadge: "Active",
    searchPlaceholder: "Search character...",
    searchPlaceholderMobile: "Search character (e.g. Beren, Finwë)...",
    searchAria: "Search character",
    closeSearch: "Close search",
    infoTitle: "Sources, license, and weight system",
    infoAria: "Sources and license",
    switchLangAria: "Switch language",
    weightPresets: [
      { value: 4, label: "Legends", hint: "Weight 4+" },
      { value: 3, label: "Essential", hint: "Weight 3+" },
      { value: 2, label: "Detailed", hint: "Weight 2+" },
      { value: 1, label: "Full", hint: "All" },
    ],
    weightGroupAria: "Detail level by character importance",
    layoutGroupAria: "Layout mode",
    couplesMode: "Couples",
    couplesHint: "Keep father and mother paired together",
    branchesMode: "Branches",
    branchesHint: "Center branches above each ancestor",
    nodeCounterTitle: "Visible characters in this tree",
    loadingText: "Loading Middle-earth lineages…",
    errorTitle: "Could not load tree data",
    errorHintPrefix: "Run",
    errorHintSuffix: "and try again.",
    startingPoint: "Starting point",
    lineageOf: (name: string) => `Lineage of ${name}`,
    founderCaption: (label: string) => `Founder · ${label}`,
    collapseBranch: (name: string) => `Collapse ${name}'s branch`,
    expandAncestors: (count: number) => `Expand +${count} ancestors`,
    expandDescendants: (count: number) => `Expand +${count} descendants`,
    expandWithHint: (count: number, hint: string) => `Expand +${count}: ${hint}`,
    dupBadgeTitle: "Also appears in another branch",
    bottomHintPrefix: "Click to pin ancestry and descendants · Click",
    bottomHintSuffix: "to open pruned branches",
    resetBranches: "Reset branches",
    legendAria: "House legend",
    // Mobile
    antiquityCapUp: (levels: number) => `Into antiquity · Level -${levels}`,
    antiquityCapDown: (levels: number) => `Descendants · ${levels} generations`,
    viewParents: "View parents",
    viewChildren: "View children",
    nAncestors: (n: number) => `${n} ancestors`,
    nDescendants: (n: number) => `${n} descendants`,
    mobileReset: "Reset",
    // Drawer
    drawerAria: (name: string) => `${name}'s profile`,
    sheetExpand: "Expand profile",
    sheetReduce: "Collapse profile",
    drawerClose: "Close profile",
    akaPrefix: "Also known as:",
    importanceLabel: "Importance (weight)",
    generationLabel: "Generation",
    genRootUp: "Tree root",
    genRootDown: "House founder",
    genUp: (g: number) => `-${g} into antiquity`,
    genDown: (g: number) => `+${g} from founder`,
    timelineTitle: "Timeline",
    birthLabel: "Birth",
    deathLabel: "Death",
    reignLabel: "Reign",
    storyTitle: "Story",
    milestonesTitle: "Milestones & Relics",
    kinshipTitle: "Direct Kinship",
    parentsLabel: "Parents",
    noParents: "No parents recorded in the legendarium",
    spouseLabel: "Spouse",
    childrenInTreeLabel: "Children (in this tree)",
    exploreWikisTitle: "Explore on wikis",
    // Attribution modal
    modalAria: "Sources and weight system",
    modalTitle: "About Tolkien Lineages",
    modalIntro:
      "displays curated Middle-earth genealogies designed for regular humans: clear, interactive, and never overwhelming with endless minor branches.",
    modalWeightsHeading: "Weight system & branch pruning",
    modalWeightsBody1: "Each character has a",
    modalWeightsStrong: "weight from 1 to 5",
    modalWeightsBody2: "based on narrative importance. In",
    modalWeightsEm: "Essential (3+)",
    modalWeightsBody3:
      "mode, obscure or deep-lore branches are automatically pruned into a",
    modalWeightsCode: "+ N ancestors",
    modalWeightsBody4: "badge you can expand or collapse at any time.",
    modalSourcesHeading: "Data sources & license",
    modalSourcesBody1: "Base genealogical data, dates, and biographies come from",
    modalSourcesLicense: "licensed under",
    modalSourcesLinks: "External links point to",
    modalSourcesAnd: "and",
    modalFootnote:
      "Unofficial fan project, not affiliated with the Tolkien Estate or Middle-earth Enterprises.",
  },
} as const;

export function getLocalizedBio(char: CharacterNode, lang: Lang): string {
  return lang === "en" ? char.bioEn || char.bio : char.bio || char.bioEn;
}

export function getLocalizedTags(char: CharacterNode, lang: Lang): string[] {
  return lang === "en" ? char.tagsEn ?? char.tags : char.tags;
}

export function getLocalizedRoleTag(
  char: CharacterNode,
  lang: Lang
): string | null {
  if (lang === "en") {
    return char.roleTagEn || char.title || char.roleTag || null;
  }
  return char.roleTag || char.title || null;
}

export function getLocalizedPruneHint(
  char: CharacterNode,
  lang: Lang
): string | null {
  if (lang === "en") {
    return char.pruneHintEn || char.pruneHint || null;
  }
  return char.pruneHint || null;
}

export function getLocalizedRootLabel(
  treeData: AncestryTreeData,
  lang: Lang
): string {
  return lang === "en"
    ? treeData.rootPair.labelEn || treeData.rootPair.label
    : treeData.rootPair.label;
}
