// Profils de disposition : plusieurs jeux de pages, un seul actif à la fois.
// Le profil actif garde ses pages dans `layout.pages` (là où l'interface les lit) ;
// les autres sont rangés dans `layout.profiles`.
import type { LayoutSettings, ProfileSettings } from "../modules/settings";

/** Profil de départ : celui de toute configuration sans profil. */
export const DEFAULT_PROFILE = { id: "principal", name: "Principal" };

/** Longueur maximale d'un nom de profil (il doit tenir dans une liste). */
export const MAX_PROFILE_NAME = 30;

/** Nom propre d'un profil : espaces retirés, longueur bornée, « Profil » s'il est vide. */
export function cleanProfileName(name: string): string {
  return name.trim().slice(0, MAX_PROFILE_NAME).trim() || "Profil";
}

/** Profil actif : son identifiant et son nom. */
export function activeProfile(layout: LayoutSettings): { id: string; name: string } {
  return layout.profile ?? DEFAULT_PROFILE;
}

/** Autres profils, sans le profil actif (un profil mal formé est ignoré). */
function otherProfiles(layout: LayoutSettings): ProfileSettings[] {
  const active = activeProfile(layout).id;
  return (layout.profiles ?? []).filter(
    (profile) => profile.id !== active && Array.isArray(profile.pages),
  );
}

/**
 * Tuiles des autres profils : leurs identifiants sont réservés, pour qu'une tuile ajoutée
 * au profil actif ne reprenne pas l'identifiant d'une tuile rangée (minuteurs…).
 */
export function otherProfileTiles(layout: LayoutSettings): { id: string }[] {
  return otherProfiles(layout).flatMap((profile) => profile.pages.flatMap((page) => page.tiles));
}

/** Tous les profils, le profil actif en premier. */
export function listProfiles(
  layout: LayoutSettings,
): { id: string; name: string; active: boolean }[] {
  const { id, name } = activeProfile(layout);
  return [
    { id, name, active: true },
    ...otherProfiles(layout).map((profile) => ({ ...profile, active: false })),
  ];
}

/** Passe au profil `id` : ses pages deviennent celles de l'interface, l'ancien profil est rangé. */
export function switchProfile(layout: LayoutSettings, id: string): LayoutSettings {
  const current = activeProfile(layout);
  const target = otherProfiles(layout).find((profile) => profile.id === id);
  if (!target || id === current.id) return layout;
  return {
    ...layout,
    pages: target.pages,
    profile: { id: target.id, name: target.name },
    profiles: [
      ...otherProfiles(layout).filter((profile) => profile.id !== id),
      { id: current.id, name: current.name, pages: layout.pages },
    ],
  };
}

/** Identifiant libre pour un nouveau profil. */
function newProfileId(layout: LayoutSettings): string {
  const taken = [activeProfile(layout).id, ...(layout.profiles ?? []).map((p) => p.id)];
  let n = taken.length + 1;
  while (taken.includes(`profil-${n}`)) n++;
  return `profil-${n}`;
}

/**
 * Crée un profil, copie du profil actif (tuiles et page de l'encoche comprises), puis
 * l'active. Les identifiants de tuiles sont refaits pour rester uniques.
 */
export function createProfile(layout: LayoutSettings, name: string): LayoutSettings {
  const id = newProfileId(layout);
  const taken = [layout.pages, ...otherProfiles(layout).map((p) => p.pages)].flatMap((pages) =>
    pages.flatMap((page) => page.tiles),
  );
  const pages = layout.pages.map((page) => ({
    ...structuredClone(page),
    tiles: page.tiles.map((tile) => {
      let n = 1;
      while (taken.some((t) => t.id === `${tile.kind}-${n}`)) n++;
      const copy = { ...structuredClone(tile), id: `${tile.kind}-${n}` };
      taken.push(copy);
      return copy;
    }),
  }));
  const withNew: LayoutSettings = {
    ...layout,
    profiles: [...otherProfiles(layout), { id, name: cleanProfileName(name), pages }],
  };
  return switchProfile(withNew, id);
}

/** Renomme un profil (actif ou non). */
export function renameProfile(layout: LayoutSettings, id: string, name: string): LayoutSettings {
  const clean = cleanProfileName(name);
  if (id === activeProfile(layout).id) {
    return { ...layout, profile: { id, name: clean } };
  }
  return {
    ...layout,
    profiles: (layout.profiles ?? []).map((profile) =>
      profile.id === id ? { ...profile, name: clean } : profile,
    ),
  };
}

/**
 * Supprime un profil. Il faut garder au moins un profil : supprimer le profil actif
 * active d'abord le premier autre profil.
 */
export function removeProfile(layout: LayoutSettings, id: string): LayoutSettings {
  if (listProfiles(layout).length <= 1) return layout;
  const next =
    id === activeProfile(layout).id ? switchProfile(layout, otherProfiles(layout)[0].id) : layout;
  return { ...next, profiles: (next.profiles ?? []).filter((profile) => profile.id !== id) };
}
