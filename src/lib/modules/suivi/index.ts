// Temps par projet : temps passé sur chaque projet, enregistré dans la configuration de la tuile.
// Fonctions pures : elles renvoient de nouvelles listes, sans toucher à la configuration.

export interface TrackedProject {
  id: string;
  name: string;
  /** Temps cumulé, en millisecondes, sans la session en cours. */
  totalMs: number;
}

/** Suivi en cours : le projet suivi et l'heure de départ (millisecondes depuis 1970). */
export interface Tracking {
  projectId: string;
  startedAt: number;
}

export interface SuiviState {
  projects: TrackedProject[];
  tracking: Tracking | null;
}

/** Identifiant libre pour un nouveau projet. */
export function newProjectId(projects: TrackedProject[]): string {
  let n = projects.length + 1;
  while (projects.some((p) => p.id === `projet-${n}`)) n++;
  return `projet-${n}`;
}

/** Ajoute un projet à la fin (un nom vide est ignoré). */
export function addProject(projects: TrackedProject[], name: string): TrackedProject[] {
  const clean = name.trim();
  return clean ? [...projects, { id: newProjectId(projects), name: clean, totalMs: 0 }] : projects;
}

/** Change le nom d'un projet ; un nom vide ne change rien. */
export function renameProject(
  projects: TrackedProject[],
  id: string,
  name: string,
): TrackedProject[] {
  const clean = name.trim();
  if (!clean) return projects;
  return projects.map((p) => (p.id === id ? { ...p, name: clean } : p));
}

/** Supprime un projet et son temps ; si c'est celui qu'on suit, le suivi s'arrête. */
export function removeProject(state: SuiviState, id: string): SuiviState {
  return {
    projects: state.projects.filter((p) => p.id !== id),
    tracking: state.tracking?.projectId === id ? null : state.tracking,
  };
}

/** Temps écoulé depuis le départ du suivi en cours, en millisecondes (jamais négatif). */
export function sessionMs(tracking: Tracking | null, now: number): number {
  return tracking ? Math.max(0, now - tracking.startedAt) : 0;
}

/**
 * Suit un projet : le suivi en cours s'arrête d'abord (son temps est ajouté au cumul),
 * puis celui du projet demandé démarre. Ne fait rien si ce projet est déjà suivi.
 */
export function startTracking(state: SuiviState, id: string, now: number): SuiviState {
  if (state.tracking?.projectId === id) return state;
  if (!state.projects.some((p) => p.id === id)) return state;
  const stopped = stopTracking(state, now);
  return { projects: stopped.projects, tracking: { projectId: id, startedAt: now } };
}

/** Arrête le suivi en cours et ajoute sa durée au cumul du projet. */
export function stopTracking(state: SuiviState, now: number): SuiviState {
  const { tracking } = state;
  if (!tracking) return state;
  const elapsed = sessionMs(tracking, now);
  return {
    projects: state.projects.map((p) =>
      p.id === tracking.projectId ? { ...p, totalMs: p.totalMs + elapsed } : p,
    ),
    tracking: null,
  };
}

/** Temps total d'un projet, session en cours comprise. */
export function totalMs(project: TrackedProject, tracking: Tracking | null, now: number): number {
  return project.totalMs + (tracking?.projectId === project.id ? sessionMs(tracking, now) : 0);
}

/** Durée lisible : « 45 min », « 2 h 05 ». Les secondes ne s'affichent pas. */
export function formatTotal(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${String(minutes % 60).padStart(2, "0")}` : `${minutes} min`;
}
