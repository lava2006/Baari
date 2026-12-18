import { CONFIG } from './config.js';

/**
 * EventBridge cold-night scheduler entry point (Phase 0 skeleton).
 * Runs hourly 16:00–23:00 IST (cron(30 10-17 * * ? *) UTC).
 * Full Open-Meteo check and advisory dispatch are implemented in Phase 7.
 */
export async function handler(): Promise<{ ok: boolean; thresholdC: number }> {
  return {
    ok: true,
    thresholdC: CONFIG.COLD_THRESHOLD_C,
  };
}
