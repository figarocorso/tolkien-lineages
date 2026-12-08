import type { Lang } from "../i18n";

export interface TreeDefinition {
  id: string;
  title: string;
  titleEn: string;
  shortTitle: string;
  shortTitleEn: string;
  subtitle: string;
  subtitleEn: string;
  dataUrl?: string;
  badge?: string;
  available: boolean;
}

export const DEFAULT_TREE_ID = "elros-elrond-ancestry";

export const TREE_CATALOG: TreeDefinition[] = [
  {
    id: "elros-elrond-ancestry",
    title: "Ascendencia de Elros y Elrond",
    titleEn: "Ancestry of Elros & Elrond",
    shortTitle: "Elros y Elrond",
    shortTitleEn: "Elros & Elrond",
    subtitle: "Hacia la antigüedad · Padre y madre",
    subtitleEn: "Into antiquity · Paternal & maternal",
    dataUrl: "./data/elros-elrond-ancestry.json",
    available: true,
  },
  {
    id: "aragorn-arwen-ancestry",
    title: "Ascendencia de Aragorn y Arwen",
    titleEn: "Ancestry of Aragorn & Arwen",
    shortTitle: "Aragorn y Arwen",
    shortTitleEn: "Aragorn & Arwen",
    subtitle: "Elendil e Isildur junto a Elrond y Galadriel",
    subtitleEn: "Elendil & Isildur beside Elrond & Galadriel",
    dataUrl: "./data/aragorn-arwen-ancestry.json",
    available: true,
  },
  {
    id: "galadriel-finrod-ancestry",
    title: "Ascendencia de Galadriel y Finrod",
    titleEn: "Ancestry of Galadriel & Finrod",
    shortTitle: "Galadriel y Finrod",
    shortTitleEn: "Galadriel & Finrod",
    subtitle: "Casa de Finarfin · Noldor, Vanyar y Teleri",
    subtitleEn: "House of Finarfin · Noldor, Vanyar & Teleri",
    dataUrl: "./data/galadriel-finrod-ancestry.json",
    available: true,
  },
  {
    id: "galadriel-elrond-ancestry",
    title: "Ascendencia de Galadriel y Elrond",
    titleEn: "Ancestry of Galadriel & Elrond",
    shortTitle: "Galadriel y Elrond",
    shortTitleEn: "Galadriel & Elrond",
    subtitle: "Valinor y los Peredhil · Unidos por Finwë",
    subtitleEn: "Valinor & the Half-elven · Linked via Finwë",
    dataUrl: "./data/galadriel-elrond-ancestry.json",
    available: true,
  },
  {
    id: "noldor-elves",
    title: "Elfos Noldor · Casa de Finwë",
    titleEn: "Noldor Elves · House of Finwë",
    shortTitle: "Elfos Noldor",
    shortTitleEn: "Noldor Elves",
    subtitle: "Fëanor, Fingolfin, Finarfin, Celebrimbor y Gil-galad",
    subtitleEn: "Fëanor, Fingolfin, Finarfin, Celebrimbor & Gil-galad",
    dataUrl: "./data/noldor-elves.json",
    available: true,
  },
  {
    id: "sindar-teleri",
    title: "Elfos Sindar y Teleri · De Cuiviénen a Doriath",
    titleEn: "Sindar & Teleri Elves · From Cuiviénen to Doriath",
    shortTitle: "Sindar y Teleri",
    shortTitleEn: "Sindar & Teleri",
    subtitle: "Enel y Enelyë (1ª gen.) → Elwë Thingol, Olwë y Elmo",
    subtitleEn: "Enel & Enelyë (1st gen.) → Elwë Thingol, Olwë & Elmo",
    dataUrl: "./data/sindar-teleri.json",
    available: true,
  },
  {
    id: "woodland-elves",
    title: "Elfos de los Bosques · Bosque Negro y Lothlórien",
    titleEn: "Woodland Elves · Mirkwood & Lothlórien",
    shortTitle: "Elfos del Bosque",
    shortTitleEn: "Woodland Elves",
    subtitle: "Oropher, Thranduil y Legolas · Celeborn, Celebrían y Arwen",
    subtitleEn: "Oropher, Thranduil & Legolas · Celeborn, Celebrían & Arwen",
    dataUrl: "./data/woodland-elves.json",
    available: true,
  },
];

export function getTreeDefinition(id: string): TreeDefinition {
  return TREE_CATALOG.find((t) => t.id === id) ?? TREE_CATALOG[0];
}

export function getTreeTitle(tree: TreeDefinition, lang: Lang): string {
  return lang === "en" ? tree.titleEn : tree.title;
}

export function getTreeShortTitle(tree: TreeDefinition, lang: Lang): string {
  return lang === "en" ? tree.shortTitleEn : tree.shortTitle;
}

export function getTreeSubtitle(tree: TreeDefinition, lang: Lang): string {
  return lang === "en" ? tree.subtitleEn : tree.subtitle;
}
