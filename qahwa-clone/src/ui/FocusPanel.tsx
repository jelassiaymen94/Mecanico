import { useEffect, useState } from 'react';
import { actions, focusElapsedMs, useStore } from '../state/store';
import { Icon } from './Icon';

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function FocusPanel() {
  const open = useStore((s) => s.ui.focusOpen);
  const focus = useStore((s) => s.focus);
  const todos = useStore((s) => s.todos);
  const sessions = useStore((s) => s.completedSessions);
  const minutes = useStore((s) => s.focusedMinutes);
  const stats = { sessions, minutes };
  const [mode, setMode] = useState<'25' | 'custom'>('25');
  const [custom, setCustom] = useState(50);
  const [draft, setDraft] = useState('');
  const [, force] = useState(0);

  useEffect(() => {
    if (!focus) return;
    const id = setInterval(() => force((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [focus]);

  const remaining = focus ? focus.durationMin * 60_000 - focusElapsedMs(focus) : 0;
  const pct = focus ? 1 - remaining / (focus.durationMin * 60_000) : 0;

  return (
    <section className={`card focus ${open ? 'open' : ''}`} aria-label="Focus">
      <button className="focus-head" onClick={() => actions.toggleUi('focusOpen')} aria-expanded={open}>
        <span className="timer-icon">
          <Icon name="timer" size={20} />
        </span>
        <span className="focus-title">
          <strong>Focus</strong>
          <span>{focus ? `${fmt(remaining)} left${focus.pausedAt ? ' · paused' : ''}` : 'Add a to-do and start a timer'}</span>
        </span>
        <span className="chev">
          <Icon name="chevronDown" size={16} />
        </span>
      </button>
      {focus && <div className="focus-bar" style={{ width: `${pct * 100}%` }} />}
      {open && (
        <div className="focus-body">
          {focus ? (
            <div className="session">
              <div className="big-timer">{fmt(remaining)}</div>
              <div className="row">
                {focus.pausedAt ? (
                  <button className="primary" onClick={actions.resumeFocus}>
                    <Icon name="play" size={14} /> Resume
                  </button>
                ) : (
                  <button className="secondary" onClick={actions.pauseFocus}>
                    <Icon name="pause" size={14} /> Pause
                  </button>
                )}
                <button className="ghost" onClick={actions.cancelFocus}>
                  End session
                </button>
              </div>
            </div>
          ) : (
            <>
              <h3>New focus session</h3>
              <div className="segmented wide">
                <button className={mode === '25' ? 'on' : ''} onClick={() => setMode('25')}>
                  25 min
                </button>
                <button className={mode === 'custom' ? 'on' : ''} onClick={() => setMode('custom')}>
                  Custom
                </button>
              </div>
              {mode === 'custom' && (
                <label className="custom-min">
                  <input type="range" min={5} max={120} step={5} value={custom} onChange={(e) => setCustom(+e.target.value)} /> {custom} min
                </label>
              )}
              <button className="primary" onClick={() => actions.startFocus(mode === '25' ? 25 : custom)}>
                <Icon name="play" size={14} /> Start {mode === '25' ? 25 : custom} min
              </button>
              <p className="muted">Finish a session to earn credits for the qahwaji's menu.</p>
            </>
          )}
          <h4>YOUR TODOS</h4>
          {todos.length === 0 && <p className="muted">Nothing yet. What will you get done?</p>}
          <ul className="todos">
            {todos.map((t) => (
              <li key={t.id} className={t.done ? 'done' : ''}>
                <label>
                  <input type="checkbox" checked={t.done} onChange={() => actions.toggleTodo(t.id)} /> {t.text}
                </label>
                <button className="ghost x" aria-label="Delete" onClick={() => actions.removeTodo(t.id)}>
                  ×
                </button>
              </li>
            ))}
          </ul>
          <form
            className="todo-add"
            onSubmit={(e) => {
              e.preventDefault();
              actions.addTodo(draft);
              setDraft('');
            }}
          >
            <input placeholder="e.g. Draft the intro" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <button className="primary square" disabled={!draft.trim()} aria-label="Add">
              +
            </button>
          </form>
          <p className="muted small">
            {stats.sessions} sessions · {stats.minutes} focused minutes
          </p>
        </div>
      )}
    </section>
  );
}
