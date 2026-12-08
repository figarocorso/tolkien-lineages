export interface CharacterDates {
  birth: string | null;
  death: string | null;
  reign: string | null;
}

export interface CharacterLinks {
  fandom: string;
  tolkienGateway: string;
}

export interface CharacterNode {
  id: string;
  name: string;
  aka: string | null;
  title: string | null;
  roleTag: string | null;
  roleTagEn?: string | null;
  pruneHint: string | null;
  pruneHintEn?: string | null;
  sex: "m" | "f" | null;
  group: string;
  groupLabel: string;
  groupSub: string;
  bio: string;
  bioEn: string;
  tags: string[];
  tagsEn?: string[];
  fate: string | null;
  dates: CharacterDates;
  weight: number;
  parents: string[];
  children: string[];
  spouses: string[];
  links: CharacterLinks;
  generation: number;
  ancestorsCount: number;
  maxWeightAbove: number;
  descendantsCount?: number;
  maxWeightBelow?: number;
}

export interface AncestryTreeData {
  id: string;
  title: string;
  titleEn?: string;
  subtitle: string;
  subtitleEn?: string;
  direction: "ancestors-up" | "descendants-down";
  showSpouses?: boolean;
  spousesFor?: string[];
  rootPair: {
    ids: string[];
    label: string;
    labelEn?: string;
    parentIds: string[];
    relation?: "siblings" | "spouses" | "relatives" | "founder" | "founders";
  };
  defaultMinWeight: number;
  stats: {
    totalCharacters: number;
    maxGeneration: number;
    byWeight: Record<string, number>;
  };
  source: {
    name: string;
    repo: string;
    license: string;
    licenseUrl: string;
  };
  nodes: Record<string, CharacterNode>;
}
