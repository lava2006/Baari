import type { WarmPlace, WeatherInfo } from '@shared/types';
import { useT } from '../i18n/useT';
import { Banner } from './Banner';
import { Card } from './Card';
import { FlameIcon } from './icons';

export interface ColdNightSectionProps {
  weather: WeatherInfo;
  warmPlaces: WarmPlace[];
}

export function ColdNightSection({ weather, warmPlaces }: ColdNightSectionProps) {
  const { lang, t } = useT();
  if (!weather.isColdNight) return null;

  return (
    <section className="space-y-3" aria-labelledby="cold-night-heading">
      <Banner tone="warning">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 font-bold">
            <FlameIcon width={16} height={16} />
            <span id="cold-night-heading">
              {t('cold.badge')} · {weather.temperatureC}
              {t('cold.tempSuffix')}
            </span>
          </div>
          <p className="font-normal">{t('cold.heading')}</p>
        </div>
      </Banner>

      {warmPlaces.length > 0 ? (
        <div className="space-y-2">
          <h2 className="text-sm font-bold tracking-wide text-text-muted uppercase">
            {t('cold.placesTitle')}
          </h2>
          <div className="grid gap-2.5">
            {warmPlaces.map((place) => (
              <Card key={place.id} padded={false} className="space-y-1 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-base font-bold text-text">
                    {lang === 'hi' ? place.nameHi : place.name}
                  </p>
                  <span className="shrink-0 rounded-[var(--radius-pill)] bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-soft-ink">
                    {lang === 'hi' ? place.distanceHi : place.distance}
                  </span>
                </div>
                <p className="text-sm font-medium text-text-muted">
                  {lang === 'hi' ? place.openHoursHi : place.openHours}
                </p>
                <p className="text-sm text-text">{lang === 'hi' ? place.noteHi : place.note}</p>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
