/**
 * Temps écoulé, en court : « à l'instant », « 5 min », « 3 h », « 2 j ».
 * `date` est une date ISO 8601 ou des millisecondes depuis 1970.
 */
export function timeAgo(date: string | number, now = Date.now()): string {
  const time = typeof date === "number" ? date : Date.parse(date);
  const minutes = Math.floor((now - time) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 1) return "à l'instant";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return `${Math.floor(hours / 24)} j`;
}
