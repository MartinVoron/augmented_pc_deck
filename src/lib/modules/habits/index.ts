// Habitudes : routines cochées chaque jour, avec la série en cours.
// Fonctions pures. Les jours sont des dates locales au format `AAAA-MM-JJ`.

export interface Habit {
  id: string;
  name: string;
  /** Jours cochés, au format `AAAA-MM-JJ`. */
  days: string[];
}

/** Date locale d'un instant, au format `AAAA-MM-JJ`. */
export function dayKey(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Le jour qui précède un jour `AAAA-MM-JJ`. */
export function previousDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return dayKey(new Date(year, month - 1, date - 1));
}

/**
 * Série en cours : nombre de jours consécutifs cochés. Elle part d'aujourd'hui, ou d'hier
 * si aujourd'hui n'est pas encore coché, et ne se coupe qu'après un jour manqué.
 */
export function streak(days: string[], today: string): number {
  const done = new Set(days);
  let day = done.has(today) ? today : previousDay(today);
  let count = 0;
  while (done.has(day)) {
    count++;
    day = previousDay(day);
  }
  return count;
}

/** Identifiant libre pour une nouvelle habitude. */
export function newHabitId(habits: Habit[]): string {
  let n = habits.length + 1;
  while (habits.some((h) => h.id === `habitude-${n}`)) n++;
  return `habitude-${n}`;
}

/** Ajoute une habitude à la fin (un nom vide est ignoré). */
export function addHabit(habits: Habit[], name: string): Habit[] {
  const clean = name.trim();
  return clean ? [...habits, { id: newHabitId(habits), name: clean, days: [] }] : habits;
}

/** Renomme une habitude ; un nom vide ne change rien. */
export function renameHabit(habits: Habit[], id: string, name: string): Habit[] {
  const clean = name.trim();
  return clean ? habits.map((h) => (h.id === id ? { ...h, name: clean } : h)) : habits;
}

export function removeHabit(habits: Habit[], id: string): Habit[] {
  return habits.filter((h) => h.id !== id);
}

/** Coche ou décoche une habitude pour le jour `today`. */
export function toggleHabit(habits: Habit[], id: string, today: string): Habit[] {
  return habits.map((h) => {
    if (h.id !== id) return h;
    const days = h.days.includes(today) ? h.days.filter((d) => d !== today) : [...h.days, today];
    return { ...h, days };
  });
}
