const ACTIONS: Record<string, string> = {
  create: "Ajout",
  update: "Modification",
  delete: "Suppression",
  move: "Déplacement",
  upload: "Photo envoyée",
  login: "Connexion",
  lock: "Compte bloqué",
  password: "Mot de passe changé",
  "totp-on": "Deux étapes activée",
  reset: "Accès réinitialisé",
};

const ENTITIES: Record<string, string> = {
  category: "catégorie",
  section: "rubrique",
  item: "plat",
  image: "image",
  user: "compte",
  settings: "réglages",
};

/** "Modification — plat : 101 Jus de citron : prix 15 → 18 dh" */
export function describeAction(entry: { action: string; entity: string; detail: string }) {
  const action = ACTIONS[entry.action] ?? entry.action;
  const entity = ENTITIES[entry.entity] ?? entry.entity;
  return `${action} — ${entity}${entry.detail ? ` : ${entry.detail}` : ""}`;
}
