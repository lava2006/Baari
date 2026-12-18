import { CONFIG } from './config.js';

export interface WeatherSnapshot {
  temperatureC: number;
  isColdNight: boolean;
  fetchedAt: string;
}

/**
 * Evaluates whether the measured outdoor temperature falls at or below COLD_THRESHOLD_C.
 * Open-Meteo HTTP fetching is wired in Phase 7 (or reconciled against PRD).
 */
export function isColdTemperature(temperatureC: number): boolean {
  return temperatureC <= CONFIG.COLD_THRESHOLD_C;
}
