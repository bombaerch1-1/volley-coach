/**
 * Ausgeglichene Teameinteilung nach Anwesenheit, Spielstärke (optional 1–5) und Geschlecht
 * mit einstellbarer Mindestanzahl Frauen pro Team.
 */
import { mulberry32 } from '../planner/generator';

export interface TeamPlayer {
  id: string;
  name: string;
  g: 'f' | 'm';
  strength?: number;
}

export interface TeamResult {
  teams: TeamPlayer[][];
  warnings: string[];
}

const str = (p: TeamPlayer) => p.strength ?? 3;
const sum = (t: TeamPlayer[]) => t.reduce((a, p) => a + str(p), 0);

export function divideTeams(players: TeamPlayer[], nTeams: number, minWomen: number, seed = Date.now()): TeamResult {
  const rnd = mulberry32(seed);
  const warnings: string[] = [];
  const teams: TeamPlayer[][] = Array.from({ length: nTeams }, () => []);
  const shuffle = <T,>(a: T[]) => a.map((x) => [rnd(), x] as const).sort((p, q) => p[0] - q[0]).map(([, x]) => x);
  const women = shuffle(players.filter((p) => p.g === 'f')).sort((a, b) => str(b) - str(a));
  const men = shuffle(players.filter((p) => p.g === 'm')).sort((a, b) => str(b) - str(a));
  if (women.length < nTeams * minWomen) {
    warnings.push(`Nur ${women.length} Frauen anwesend – für ${nTeams} Teams mit je ${minWomen} Frauen werden ${nTeams * minWomen} benötigt. Frauen wurden gleichmäßig verteilt.`);
  }
  const place = (list: TeamPlayer[]) => {
    for (const p of list) {
      // Team mit wenigsten Spielern dieses Geschlechts, dann geringster Gesamtstärke, dann kleinster Größe
      const idx = teams
        .map((t, i) => ({ i, sameG: t.filter((x) => x.g === p.g).length, s: sum(t), n: t.length }))
        .sort((a, b) => a.sameG - b.sameG || a.n - b.n || a.s - b.s)[0].i;
      teams[idx].push(p);
    }
  };
  place(women);
  place(men);
  // Verbesserung: Tausch gleichgeschlechtlicher Spieler, wenn die Stärkedifferenz sinkt
  const spread = () => {
    const s = teams.map(sum);
    return Math.max(...s) - Math.min(...s);
  };
  for (let iter = 0; iter < 200; iter++) {
    let improved = false;
    for (let a = 0; a < nTeams; a++)
      for (let b = a + 1; b < nTeams; b++)
        for (let i = 0; i < teams[a].length; i++)
          for (let j = 0; j < teams[b].length; j++) {
            const pa = teams[a][i];
            const pb = teams[b][j];
            if (pa.g !== pb.g || str(pa) === str(pb)) continue;
            const before = spread();
            teams[a][i] = pb;
            teams[b][j] = pa;
            if (spread() < before) improved = true;
            else {
              teams[a][i] = pa;
              teams[b][j] = pb;
            }
          }
    if (!improved) break;
  }
  return { teams, warnings };
}

export function anonymousPlayers(women: number, men: number): TeamPlayer[] {
  return [
    ...Array.from({ length: women }, (_, i) => ({ id: `f${i + 1}`, name: `Spielerin ${i + 1}`, g: 'f' as const })),
    ...Array.from({ length: men }, (_, i) => ({ id: `m${i + 1}`, name: `Spieler ${i + 1}`, g: 'm' as const })),
  ];
}

export function teamStrength(t: TeamPlayer[]) {
  return sum(t);
}
