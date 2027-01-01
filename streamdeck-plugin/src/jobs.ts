export type JobRole =
  | "Tank"
  | "Healer"
  | "Melee"
  | "Ranged"
  | "Caster"
  | "Crafter"
  | "Gatherer"
  | "Unknown";

export interface JobDef {
  id: number;
  abbr: string;
  name: string;
  role: JobRole;
}

export const ROLE_COLORS: Record<JobRole, string> = {
  Tank: "#4A90E2",
  Healer: "#43B581",
  Melee: "#E74C3C",
  Ranged: "#E74C3C",
  Caster: "#C064D8",
  Crafter: "#C49E5A",
  Gatherer: "#8CC45A",
  Unknown: "#7A8494",
};

export const JOBS: JobDef[] = [
  // Tanks
  { id: 19, abbr: "PLD", name: "Paladin", role: "Tank" },
  { id: 21, abbr: "WAR", name: "Guerrier", role: "Tank" },
  { id: 32, abbr: "DRK", name: "Chevalier noir", role: "Tank" },
  { id: 37, abbr: "GNB", name: "Pistosabreur", role: "Tank" },
  // Healers
  { id: 24, abbr: "WHM", name: "Mage blanc", role: "Healer" },
  { id: 28, abbr: "SCH", name: "Érudit", role: "Healer" },
  { id: 33, abbr: "AST", name: "Astromancien", role: "Healer" },
  { id: 40, abbr: "SGE", name: "Sage", role: "Healer" },
  // Melee
  { id: 20, abbr: "MNK", name: "Moine", role: "Melee" },
  { id: 22, abbr: "DRG", name: "Chevalier dragon", role: "Melee" },
  { id: 30, abbr: "NIN", name: "Ninja", role: "Melee" },
  { id: 34, abbr: "SAM", name: "Samouraï", role: "Melee" },
  { id: 39, abbr: "RPR", name: "Faucheur", role: "Melee" },
  { id: 41, abbr: "VPR", name: "Rôdeur vipère", role: "Melee" },
  // Ranged
  { id: 23, abbr: "BRD", name: "Barde", role: "Ranged" },
  { id: 31, abbr: "MCH", name: "Machiniste", role: "Ranged" },
  { id: 38, abbr: "DNC", name: "Danseur", role: "Ranged" },
  // Caster
  { id: 25, abbr: "BLM", name: "Mage noir", role: "Caster" },
  { id: 27, abbr: "SMN", name: "Invocateur", role: "Caster" },
  { id: 35, abbr: "RDM", name: "Mage rouge", role: "Caster" },
  { id: 42, abbr: "PCT", name: "Pictomancien", role: "Caster" },
  { id: 36, abbr: "BLU", name: "Mage bleu", role: "Caster" },
  // Crafters
  { id: 8, abbr: "CRP", name: "Menuisier", role: "Crafter" },
  { id: 9, abbr: "BSM", name: "Forgeron", role: "Crafter" },
  { id: 10, abbr: "ARM", name: "Armurier", role: "Crafter" },
  { id: 11, abbr: "GSM", name: "Orfèvre", role: "Crafter" },
  { id: 12, abbr: "LTW", name: "Tanneur", role: "Crafter" },
  { id: 13, abbr: "WVR", name: "Couturier", role: "Crafter" },
  { id: 14, abbr: "ALC", name: "Alchimiste", role: "Crafter" },
  { id: 15, abbr: "CUL", name: "Cuisinier", role: "Crafter" },
  // Gatherers
  { id: 16, abbr: "MIN", name: "Mineur", role: "Gatherer" },
  { id: 17, abbr: "BTN", name: "Botaniste", role: "Gatherer" },
  { id: 18, abbr: "FSH", name: "Pêcheur", role: "Gatherer" },
];

export function findJob(jobId?: number): JobDef | undefined {
  return JOBS.find((j) => j.id === jobId);
}

export interface WindowDef {
  id: string;
  label: string;
  shortLabel: string;
  glyph: string;
  accent: string;
}

export const WINDOWS: WindowDef[] = [
  { id: "dutyfinder", label: "Outil de mission / Roulettes", shortLabel: "ROUL.", glyph: "DF", accent: "#E7A83E" },
  { id: "partyfinder", label: "Recherche d'équipe", shortLabel: "PF", glyph: "PF", accent: "#4A90E2" },
  { id: "character", label: "Personnage", shortLabel: "PERSO", glyph: "CH", accent: "#B8C2D1" },
  { id: "inventory", label: "Inventaire", shortLabel: "INV.", glyph: "IN", accent: "#C49E5A" },
  { id: "armoury", label: "Arsenal", shortLabel: "ARS.", glyph: "AR", accent: "#9BA7B8" },
  { id: "map", label: "Carte", shortLabel: "CARTE", glyph: "MP", accent: "#43B581" },
  { id: "teleport", label: "Téléportation", shortLabel: "TP", glyph: "TP", accent: "#56B6C2" },
  { id: "journal", label: "Journal de quêtes", shortLabel: "QUÊTE", glyph: "JQ", accent: "#E5C07B" },
  { id: "craftinglog", label: "Carnet d'artisanat", shortLabel: "CRAFT", glyph: "CR", accent: "#C49E5A" },
  { id: "gatheringlog", label: "Carnet de récolte", shortLabel: "RÉC.", glyph: "GA", accent: "#8CC45A" },
  { id: "timers", label: "Échéances", shortLabel: "TIMER", glyph: "TM", accent: "#E06C75" },
  { id: "macros", label: "Macros", shortLabel: "MACRO", glyph: "MC", accent: "#C678DD" },
  { id: "friends", label: "Liste d'amis", shortLabel: "AMIS", glyph: "AM", accent: "#61AFEF" },
  { id: "fc", label: "Compagnie libre", shortLabel: "CL", glyph: "CL", accent: "#98C379" },
  { id: "retainers", label: "Servants", shortLabel: "SERV.", glyph: "SV", accent: "#D19A66" },
];

export function findWindow(windowId?: string): WindowDef | undefined {
  return WINDOWS.find((w) => w.id === windowId);
}
