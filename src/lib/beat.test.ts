import { describe, expect, it } from 'vitest';
import { beatLevel, BUILD_SEC, clampBpm } from './beat';

describe('Eingebauter Beat', () => {
  it('folgt dem Intervall: Belastung voll, Pause ruhig, Aufbau vor dem Start', () => {
    expect(beatLevel('work', 1)).toBe('drop');
    expect(beatLevel('rest', BUILD_SEC + 1)).toBe('calm');
    expect(beatLevel('rest', BUILD_SEC)).toBe('build');
  });
  it('begrenzt das Tempo', () => {
    expect(clampBpm(20)).toBe(80);
    expect(clampBpm(400)).toBe(180);
  });
});
