import { describe, expect, it } from 'vitest';
import { matches, normalize } from './search';

describe('Suche', () => {
  it('vereinheitlicht Umlaute', () => {
    expect(normalize('Übung Größe')).toBe('uebung groesse');
    expect(matches('Annahme-Dreieck mit Zielzone', 'dreieck ZIEL')).toBe(true);
    expect(matches('Feldabwehr', 'Abwehr Block')).toBe(false);
    expect(matches('Läuferwechsel', 'laeufer')).toBe(true);
  });
});
