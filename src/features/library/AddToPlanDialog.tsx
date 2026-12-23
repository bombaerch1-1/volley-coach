import { useEffect } from 'react';
import { useLocation } from 'wouter';
import type { Difficulty, Exercise } from '../../domain/schema';
import { Dialog } from '../../components/Dialog';
import { usePlans } from '../../stores/plans';
import { useSettings } from '../../stores/settings';
import { blankInput, newPlan } from '../../planner/generator';
import { uid } from '../../lib/id';
import { toast } from '../../components/Toast';

const BLOCK_FOR: Record<string, 'aufwaermen' | 'technik' | 'spielform' | 'zwischen' | 'cooldown' | 'athletik'> = {
  aufwaermen: 'aufwaermen',
  technik: 'technik',
  komplex: 'technik',
  spielform: 'spielform',
  athletik: 'athletik',
  hit: 'athletik',
  zwischenuebung: 'zwischen',
  cooldown: 'cooldown',
};

export function AddToPlanDialog({ ex, variant, onClose }: { ex: Exercise; variant: Difficulty; onClose: () => void }) {
  const { plans, savePlan, load, loaded } = usePlans();
  const level = useSettings((s) => s.defaultLevel);
  const [, go] = useLocation();
  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);
  const own = plans.filter((p) => !p.isTemplate).slice(0, 8);
  const add = async (planId?: string) => {
    const item = { uid: uid('i'), exerciseId: ex.id, variant, durationMin: ex.variants.find((v) => v.level === variant)?.durationMin ?? ex.durationMin, block: BLOCK_FOR[ex.category] };
    let plan = planId ? plans.find((p) => p.id === planId)! : newPlan(blankInput(level), []);
    const items = [...plan.items];
    const cd = items.findIndex((i) => i.block === 'cooldown');
    if (cd >= 0 && item.block !== 'cooldown') items.splice(cd, 0, item);
    else items.push(item);
    plan = await savePlan({ ...plan, items });
    toast(`„${ex.title}“ zu „${plan.title}“ hinzugefügt`);
    onClose();
    if (!planId) go(`/planer/${plan.id}`);
  };
  return (
    <Dialog title="Zum Plan hinzufügen" onClose={onClose}>
      <div className="stack">
        <button className="btn primary" onClick={() => add()}>
          Neuen Plan mit dieser Übung anlegen
        </button>
        {own.map((p) => (
          <button key={p.id} className="btn" style={{ justifyContent: 'space-between' }} onClick={() => add(p.id)}>
            <span>{p.title}</span>
            <span className="muted small">{p.items.length} Übungen</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
