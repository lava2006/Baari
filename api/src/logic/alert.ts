import { CONFIG } from '../config.js';
import type { Lang, QueueStatus } from '../types.js';

export interface ShouldAlertInput {
  queueStatus: QueueStatus;
  tokenStatus: string;
  peopleAhead: number;
  alertedAt: string | null;
}

/**
 * Alert fires ONCE per token, only while the queue is serving,
 * when the token is waiting and peopleAhead <= ALERT_WINDOW (10).
 */
export function shouldAlert(input: ShouldAlertInput): boolean {
  if (input.queueStatus !== 'serving') return false;
  if (input.tokenStatus !== 'waiting') return false;
  if (input.alertedAt !== null) return false;
  return input.peopleAhead <= CONFIG.ALERT_WINDOW;
}

export interface SmsTemplateInput {
  lang: Lang;
  tokenNumber: number;
  place: string;
  peopleAhead: number;
  link: string;
}

/**
 * Exact PRD SMS templates in Latin script so each fits in one SMS segment.
 */
export function buildTurnNearSms(input: SmsTemplateInput): string {
  if (input.lang === 'hi') {
    return `Baari: Token ${input.tokenNumber}, ${input.place}. Ab lagbhag ${input.peopleAhead} log aage hain. Kripya abhi gate par aaiye. ${input.link}`;
  }
  return `Baari: Token ${input.tokenNumber} at ${input.place}. About ${input.peopleAhead} people ahead. Please come to the gate now. ${input.link}`;
}

export function formatColdNightBanner(lowC: number): string {
  return `Cold night: low of ${lowC} °C. Wait indoors. Your number holds your place.`;
}
