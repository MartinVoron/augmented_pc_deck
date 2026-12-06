// Google Agenda : connexion OAuth en lecture seule, puis rendez-vous du jour
// (voir src-tauri/src/modules/calendar).
import { call } from "../../tauri";

/** Compte Google Agenda connecté. */
export interface CalendarAccount {
  email: string;
}

/** Un rendez-vous. `start` et `end` : date RFC 3339, ou `AAAA-MM-JJ` si `allDay`. */
export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  /** Page du rendez-vous dans Google Agenda. */
  url: string;
}

/** Agenda d'une période. */
export interface Agenda {
  email: string;
  events: CalendarEvent[];
}

/** Console Google Cloud, où se crée l'identifiant OAuth. */
export const CREDENTIALS_URL = "https://console.cloud.google.com/apis/credentials";

/** Guide pas à pas (même identifiant OAuth que Gmail, avec l'API Google Agenda activée). */
export const GUIDE_URL =
  "https://github.com/MartinVoron/augmented_pc_deck/blob/main/docs/gmail-oauth.md";

/** Intervalle de rafraîchissement de l'agenda, en millisecondes. */
export const REFRESH_MS = 5 * 60_000;

/** Ouvre la page de connexion de Google, puis attend l'accord (5 minutes au plus). */
export function connectCalendar(clientId: string, clientSecret: string): Promise<CalendarAccount> {
  return call("calendar_connect", { clientId, clientSecret });
}

/** Compte connecté, ou `null`. Ne fait aucune requête. */
export function getCalendarAccount(): Promise<CalendarAccount | null> {
  return call("calendar_account");
}

/** Révoque l'accès chez Google et efface la connexion. */
export function disconnectCalendar(): Promise<void> {
  return call("calendar_disconnect");
}

/**
 * Rendez-vous de la journée locale en cours, dans l'ordre de début.
 * Les bornes sont envoyées en RFC 3339 pour que le fuseau horaire soit celui de la machine.
 */
export function getToday(now: Date = new Date()): Promise<Agenda> {
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setDate(to.getDate() + 1);
  return call("calendar_agenda", { from: from.toISOString(), to: to.toISOString() });
}

/** Heure de début d'un rendez-vous, en millisecondes (`null` pour une journée entière). */
export function startTime(event: CalendarEvent): number | null {
  return event.allDay ? null : Date.parse(event.start);
}

/** Vrai si le rendez-vous n'est pas encore terminé à `now`. */
export function isUpcoming(event: CalendarEvent, now: number): boolean {
  if (event.allDay) return true;
  return Date.parse(event.end) > now;
}
