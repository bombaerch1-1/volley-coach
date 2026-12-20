import { useLocation, useParams } from 'wouter';
import { Icon, type IconName } from '../../components/Icon';
import { TimerTool } from './TimerTool';
import { ScoreTool } from './ScoreTool';
import { TeamsTool } from './TeamsTool';
import { TacticBoard } from './TacticBoard';
import { MusicTool } from './MusicTool';

const TOOLS: { id: string; label: string; icon: IconName }[] = [
  { id: 'timer', label: 'Timer', icon: 'timer' },
  { id: 'zaehler', label: 'Punktezähler', icon: 'score' },
  { id: 'teams', label: 'Teams', icon: 'teams' },
  { id: 'tafel', label: 'Taktiktafel', icon: 'board' },
  { id: 'musik', label: 'Musik', icon: 'music' },
];

/** Werkzeuge auch ohne Trainingsplan nutzbar */
export default function ToolsPage() {
  const params = useParams<{ tool?: string }>();
  const [, nav] = useLocation();
  const tool = TOOLS.some((x) => x.id === params.tool) ? params.tool! : 'timer';
  return (
    <div className="page-inner">
      <div className="page-head">
        <h1>Werkzeuge</h1>
      </div>
      <div className="tabs" role="tablist" aria-label="Werkzeug wählen">
        {TOOLS.map((x) => (
          <button key={x.id} role="tab" aria-selected={tool === x.id} onClick={() => nav(`/werkzeuge/${x.id}`, { replace: true })}>
            <Icon name={x.icon} /> {x.label}
          </button>
        ))}
      </div>
      <div style={{ marginTop: 16 }} role="tabpanel">
        {tool === 'timer' && <TimerTool large />}
        {tool === 'zaehler' && <ScoreTool />}
        {tool === 'teams' && <TeamsTool />}
        {tool === 'tafel' && <TacticBoard />}
        {tool === 'musik' && <MusicTool />}
      </div>
    </div>
  );
}
