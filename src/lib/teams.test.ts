import { describe, expect, it } from 'vitest';
import { anonymousPlayers, divideTeams, teamStrength, type TeamPlayer } from './teams';

describe('Teameinteilung', () => {
  it('verteilt Frauen mit Mindestanzahl und gleich große Teams', () => {
    const { teams, warnings } = divideTeams(anonymousPlayers(7, 7), 2, 3, 1);
    expect(warnings).toEqual([]);
    expect(teams.map((t) => t.length).sort()).toEqual([7, 7]);
    for (const t of teams) expect(t.filter((p) => p.g === 'f').length).toBeGreaterThanOrEqual(3);
  });
  it('gleicht Spielstärken aus', () => {
    const ps: TeamPlayer[] = [5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 5, 1].map((s, i) => ({ id: `p${i}`, name: `P${i}`, g: i % 2 ? 'f' : 'm', strength: s }));
    const { teams } = divideTeams(ps, 2, 3, 7);
    expect(Math.abs(teamStrength(teams[0]) - teamStrength(teams[1]))).toBeLessThanOrEqual(1);
  });
  it('warnt bei zu wenigen Frauen', () => {
    expect(divideTeams(anonymousPlayers(4, 10), 2, 3, 1).warnings.length).toBe(1);
  });
});
