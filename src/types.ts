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
  pruneHint: string | null;
  sex: "m" | "f" | null;
  group: string;
  groupLabel: string;
  groupSub: string;
  bio: string;
  tags: string[];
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
}

export interface AncestryTreeData {
  id: string;
  title: string;
  subtitle: string;
  direction: "ancestors-up";
  rootPair: {
    ids: [string, string];
    label: string;
    parentIds: string[];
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

export interface TreeMenuOption {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  available: boolean;
}
