import { useState, type CSSProperties } from 'react';
import type { EngineStatus } from '../engine/engine';
import { actions, setState, useStore } from '../state/store';

export function PeoplePanel({ people }: { people: EngineStatus['people'] }) {
  return (
    <div className="card panel people-panel">
      <div className="panel-head">
        <strong>In the café · {people.length}</strong>
        <button className="close" aria-label="Close people" onClick={() => actions.toggleUi('peopleOpen', false)}>
          ×
        </button>
      </div>
      <ul>
        {people.map((p) => (
          <li key={p.name}>
            <i className="dot" /> {p.name} <span className="muted small">{p.zone ?? ''}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function VolumeSlider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const pct = Math.round(value * 100);
  return (
    <label className="volume">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={pct}
        aria-valuetext={`${pct}%`}
        style={{ '--fill': `${pct}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
      />
      <output>{pct}%</output>
    </label>
  );
}

export function SettingsPanel() {
  const settings = useStore((s) => s.settings);
  const close = () => actions.toggleUi('settingsOpen', false);
  type Toggle = 'ambient' | 'showHints' | 'showFocusStatus';
  const toggles: [Toggle, string][] = [
    ['ambient', 'Ambient café sound'],
    ['showHints', 'Show control hints'],
    ['showFocusStatus', 'Show focus status to others'],
  ];
  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="card dialog" role="dialog" aria-label="Settings" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h2>Settings</h2>
          <button className="close" aria-label="Close" onClick={close}>
            ×
          </button>
        </div>
        {toggles.map(([k, label]) => (
          <label key={k} className="toggle">
            <input type="checkbox" checked={settings[k]} onChange={(e) => actions.setSetting(k, e.target.checked)} /> {label}
          </label>
        ))}
        <h3 className="settings-sub">Sound</h3>
        <VolumeSlider label="Music" value={settings.musicVolume} onChange={(v) => actions.setSetting('musicVolume', v)} />
        <VolumeSlider label="Shared screen" value={settings.shareVolume} onChange={(v) => actions.setSetting('shareVolume', v)} />
        <p className="muted small">Shared-screen volume applies to sound played from the whiteboard.</p>
        <div className="row">
          <button
            className="secondary"
            onClick={() => {
              actions.setSetting('tourDone', false);
              close();
            }}
          >
            Replay tour
          </button>
          <button
            className="ghost"
            onClick={() => {
              if (confirm('Reset XP, credits and todos?')) setState({ xp: 0, credits: 0, completedSessions: 0, focusedMinutes: 0, todos: [] });
            }}
          >
            Reset progress
          </button>
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  { title: 'Welcome to Dar Qahwa', text: 'A cosy Moroccan café to work, study and hang out. Walk with WASD or click anywhere on the floor.' },
  { title: 'Four rooms', text: 'The Library is for silent focus, the Atelier for collaboration, the Café for chatting and the Games Room for a break.' },
  { title: 'Take a seat', text: 'Click a chair or press E next to one to sit. Press E again to stand up.' },
  { title: 'Focus sessions', text: 'Open the Focus card at the top left, add your todos and start a 25 minute session to earn XP and credits.' },
  { title: 'Order from the qahwaji', text: 'Spend credits on mint tea, coffee and pastries. Press Q or the cup button, and the qahwaji brings it to your table.' },
  { title: 'Chat and map', text: 'Use the chat bubble to talk to the café and the compass to see the map. Enjoy your stay!' },
];

export function Tour() {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const done = () => actions.setSetting('tourDone', true);
  return (
    <div className="modal-backdrop">
      <div className="card dialog tour" role="dialog" aria-label="Tour">
        <p className="eyebrow">
          {i + 1} / {STEPS.length}
        </p>
        <h2>{step.title}</h2>
        <p>{step.text}</p>
        <div className="row">
          <button className="ghost" onClick={done}>
            Skip
          </button>
          {i > 0 && (
            <button className="secondary" onClick={() => setI(i - 1)}>
              Back
            </button>
          )}
          <button className="primary" onClick={() => (i + 1 < STEPS.length ? setI(i + 1) : done())}>
            {i + 1 < STEPS.length ? 'Next' : 'Start'}
          </button>
        </div>
      </div>
    </div>
  );
}
