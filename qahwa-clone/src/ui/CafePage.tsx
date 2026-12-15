import { useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarLook } from '../data/catalog';
import { Ambience } from '../engine/audio';
import { Engine, type EngineStatus, type HeldStatus } from '../engine/engine';
import { actions, loudness, useStore } from '../state/store';
import { buildWorld } from '../world/build';
import { DAR_QAHWA } from '../world/darQahwa';
import { ChatPanel } from './ChatPanel';
import { FocusPanel } from './FocusPanel';
import { MiniMap } from './MiniMap';
import { OrderDialog } from './OrderDialog';
import { PeoplePanel, SettingsPanel, Tour } from './Panels';
import { levelFromXp } from '../state/store';
import { Icon } from './Icon';
import { ScreenShareButton } from './ScreenShare';

export function CafePage({ name, look }: { name: string; look: AvatarLook }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const world = useMemo(() => buildWorld(DAR_QAHWA), []);
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const ui = useStore((s) => s.ui);
  const settings = useStore((s) => s.settings);
  const xp = useStore((s) => s.xp);
  const credits = useStore((s) => s.credits);
  const toast = useStore((s) => s.toast);
  const [hintsOpen, setHintsOpen] = useState(settings.showHints);
  const ambience = useRef(new Ambience());

  useEffect(() => {
    const engine = new Engine(canvasRef.current!, world, look, name);
    engineRef.current = engine;
    // Dev-only handle for debugging from the browser console / automated checks.
    if (import.meta.env.DEV) (window as unknown as { __qahwa?: Engine }).__qahwa = engine;
    const off = engine.on(setStatus);
    engine.start();
    return () => {
      off();
      engine.dispose();
      engineRef.current = null;
    };
  }, [world, look, name]);

  // Dialogs that capture the keyboard pause world input.
  const modal = ui.orderOpen || ui.settingsOpen || !settings.tourDone;
  useEffect(() => engineRef.current?.setPaused(modal), [modal]);

  useEffect(() => {
    if (settings.ambient) ambience.current.start();
    else ambience.current.stop();
  }, [settings.ambient]);
  useEffect(() => () => ambience.current.dispose(), []);
  useEffect(() => ambience.current.setVolume(loudness(settings.musicVolume)), [settings.musicVolume]);
  useEffect(() => engineRef.current?.setShareVolume(loudness(settings.shareVolume)), [settings.shareVolume]);

  const { level } = levelFromXp(xp);

  return (
    <div className="cafe">
      <canvas ref={canvasRef} className="world" />
      {!status?.loaded && (
        <div className="loading">
          <div className="spinner" />
          <p>Brewing the mint tea…</p>
        </div>
      )}

      <div className="hud top-left">
        <div className="card room-card">
          <button className="ghost" onClick={() => actions.leave()}>
            <Icon name="arrowLeft" size={16} /> Leave
          </button>
          <div className="room-name">
            <strong>{DAR_QAHWA.name}</strong>
            <span>
              <i className="dot" /> {status?.zone ?? 'The Café'} · Social
            </span>
          </div>
        </div>
        <button className={`card icon-btn ${settings.ambient ? 'on' : ''}`} aria-label="Ambient sound" onClick={() => actions.setSetting('ambient', !settings.ambient)}>
          <Icon name={settings.ambient ? 'volume' : 'mute'} />
        </button>
      </div>
      <FocusPanel />

      <div className="hud top-right">
        <button className="card icon-btn" aria-label="View settings" onClick={() => actions.toggleUi('settingsOpen')}>
          <Icon name="settings" />
        </button>
      </div>

      {status?.prompt && <div className="prompt">{status.prompt}</div>}

      <div className="hud bottom-left">
        <div className="card controls">
          <button className={ui.chatOpen ? 'on' : ''} aria-label="Chat" onClick={() => actions.toggleUi('chatOpen')}>
            <Icon name="chat" />
          </button>
          <button className={ui.peopleOpen ? 'on' : ''} aria-label={`People ${status?.people.length ?? 0}`} onClick={() => actions.toggleUi('peopleOpen')}>
            <Icon name="users" />
            <sup>{status?.people.length ?? 0}</sup>
          </button>
          <button aria-label="Order from the qahwaji" onClick={() => actions.toggleUi('orderOpen', true)}>
            <Icon name="cup" />
          </button>
        </div>
        <div className="card progress" title={`Level ${level}, ${credits} credits`}>
          <span className="lvl">
            <small>LVL</small>
            <strong>{level}</strong>
          </span>
          <span className="coin">$</span>
          <strong className="credits">{credits}</strong>
        </div>
        {status?.holding && <HeldCard held={status.holding} onSip={() => engineRef.current?.sipNow()} />}
        <ScreenShareButton engine={() => engineRef.current} shareZone={status?.shareZone ?? null} />
      </div>

      <div className="hud bottom-right">
        {hintsOpen && (
          <div className="card hints">
            <button className="close" aria-label="Close hints" onClick={() => setHintsOpen(false)}>
              ×
            </button>
            <p>
              <kbd>W</kbd>
              <kbd>A</kbd>
              <kbd>S</kbd>
              <kbd>D</kbd> Walk (or arrows)
            </p>
            <p>
              <kbd>E</kbd> Sit, stand, doors
            </p>
            <p>
              <kbd>Q</kbd> Order from the qahwaji
            </p>
            <p>
              <kbd>Click</kbd> Walk, sit, open doors
            </p>
            <p>
              <kbd>Scroll</kbd> Zoom
            </p>
            <p>
              <kbd>Middle drag</kbd> Rotate camera
            </p>
            <p>
              <kbd>Right drag</kbd> Pan (free camera)
            </p>
            <p>
              <kbd>C</kbd> Follow / free camera
            </p>
          </div>
        )}
        {ui.mapOpen && status && <MiniMap world={world} status={status} />}
        <button
          className="card icon-btn"
          aria-label={ui.freeCam ? 'Free camera (C): click to follow your character' : 'Following your character (C): click for free camera'}
          title={ui.freeCam ? 'Free camera · click to follow (C)' : 'Following · click for free camera (C)'}
          aria-pressed={ui.freeCam}
          onClick={() => actions.toggleUi('freeCam')}
        >
          <Icon name={ui.freeCam ? 'camera' : 'follow'} />
        </button>
        <button className="card icon-btn" aria-label={ui.mapOpen ? 'Hide map' : 'Show map'} onClick={() => actions.toggleUi('mapOpen')}>
          <Icon name="map" />
        </button>
      </div>

      {ui.chatOpen && <ChatPanel />}
      {ui.peopleOpen && status && <PeoplePanel people={status.people} />}
      {ui.orderOpen && <OrderDialog seated={!!status?.seated} />}
      {ui.settingsOpen && <SettingsPanel />}
      {status?.loaded && !settings.tourDone && <Tour />}
      {toast && <div className="toast">{toast.text}</div>}
    </div>
  );
}

function HeldCard({ held, onSip }: { held: HeldStatus; onSip: () => void }) {
  const taken = held.total - held.left;
  const left = `${held.left} ${held.verb}${held.left === 1 ? '' : 's'} left`;
  const label = held.sipping ? (held.verb === 'sip' ? 'Sipping…' : 'Munching…') : held.parked ? `On the table · ${left}` : left;
  return (
    <div className="card held" aria-live="polite">
      <img src={held.image} alt="" />
      <div className="held-info">
        <strong>{held.name}</strong>
        <span className="muted small">{label}</span>
        <span className="held-bar">
          <i style={{ width: `${(100 * (held.total - taken)) / held.total}%` }} />
        </span>
      </div>
      <button className="secondary" onClick={onSip} disabled={held.sipping}>
        {held.verb === 'sip' ? 'Sip' : 'Bite'}
      </button>
    </div>
  );
}
