import { describe, expect, it } from 'vitest';
import { dict } from './dict';

describe('i18n dictionary completeness', () => {
  const enKeys = Object.keys(dict.en) as Array<keyof typeof dict.en>;
  const hiKeys = Object.keys(dict.hi) as Array<keyof typeof dict.hi>;

  it('has identical keys in en and hi', () => {
    const missingInHi = enKeys.filter((k) => !(k in dict.hi));
    const missingInEn = hiKeys.filter((k) => !(k in dict.en));
    expect(missingInHi, `Missing in hi: ${missingInHi.join(', ')}`).toEqual([]);
    expect(missingInEn, `Missing in en: ${missingInEn.join(', ')}`).toEqual([]);
  });

  it('contains no empty or whitespace-only values in either language', () => {
    for (const key of enKeys) {
      expect(dict.en[key].trim().length, `Empty en value for ${key}`).toBeGreaterThan(0);
    }
    for (const key of hiKeys) {
      expect(dict.hi[key].trim().length, `Empty hi value for ${key}`).toBeGreaterThan(0);
    }
  });
});
