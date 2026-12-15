import { useEffect, useRef, useState } from 'react';
import type { Engine } from '../engine/engine';
import type { ShareAudio } from '../engine/whiteboard';
import { actions } from '../state/store';
import { Icon } from './Icon';

interface Sharing {
  zone: string;
  stream: MediaStream;
  audio: ShareAudio;
}

const AUDIO_NOTE: Record<ShareAudio, string> = {
  room: 'Sound plays from the whiteboard',
  device: 'Sound keeps playing from your computer',
  none: 'No sound shared',
};

/**
 * Ask for sound too: the picker shows its "Also share audio" checkbox. For a tab, Chrome can take
 * the sound off your speakers (suppressLocalAudioPlayback) so it plays from the board instead.
 */
const CAPTURE = {
  video: { frameRate: 30 },
  audio: { suppressLocalAudioPlayback: true, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  systemAudio: 'include',
  // Sharing the café's own tab would just show the board inside itself, endlessly.
  selfBrowserSurface: 'exclude',
};

/**
 * Conditional Focus (Chrome / Edge 109+): by default the browser jumps to the tab or window you
 * picked. A CaptureController lets us keep you in the café. Not in TypeScript's DOM lib yet.
 */
interface FocusController {
  setFocusBehavior(behavior: 'focus-captured-surface' | 'no-focus-change'): void;
}
const CaptureControllerCtor = (globalThis as { CaptureController?: new () => FocusController }).CaptureController;

/**
 * "Share screen" in a room with a whiteboard: the browser's screen picker, then the
 * stream plays on that room's board until you stop it (here or in the browser's own bar).
 */
export function ScreenShareButton({ engine, shareZone }: { engine: () => Engine | null; shareZone: string | null }) {
  const [sharing, setSharing] = useState<Sharing | null>(null);
  const current = useRef<Sharing | null>(null);
  const starting = useRef(false);

  const stop = () => {
    const s = current.current;
    if (!s) return;
    current.current = null;
    for (const t of s.stream.getTracks()) t.stop();
    engine()?.shareOnWhiteboard(s.zone, null);
    setSharing(null);
  };

  const start = async () => {
    const eng = engine();
    if (!shareZone || !eng || starting.current) return;
    if (!navigator.mediaDevices?.getDisplayMedia) {
      actions.toast('This browser can’t share a screen.');
      return;
    }
    starting.current = true;
    try {
      const controller = CaptureControllerCtor ? new CaptureControllerCtor() : undefined;
      const stream = await navigator.mediaDevices.getDisplayMedia({ ...CAPTURE, controller } as DisplayMediaStreamOptions);
      // Must run right as the promise resolves (the browser refuses later calls), and only applies
      // to tabs and windows: a whole screen has nothing to switch to.
      const surface = (stream.getVideoTracks()[0]?.getSettings() as { displaySurface?: string } | undefined)?.displaySurface;
      if (controller && (surface === 'browser' || surface === 'window')) {
        try {
          controller.setFocusBehavior('no-focus-change');
        } catch {
          // Too late or unsupported: the browser switches as usual.
        }
      }
      // Ending the share from the browser's own "Stop sharing" bar.
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (current.current?.stream === stream) stop();
      });
      stop();
      const s: Sharing = { zone: shareZone, stream, audio: eng.shareOnWhiteboard(shareZone, stream) };
      current.current = s;
      setSharing(s);
    } catch (e) {
      // Cancelling the picker is not an error worth a toast.
      if ((e as DOMException)?.name !== 'NotAllowedError') actions.toast('Couldn’t start screen sharing.');
    } finally {
      starting.current = false;
    }
  };

  // Stop capturing when leaving the café.
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (sharing)
    return (
      <button className="card share-btn on" onClick={stop} title={`Stop showing your screen on the whiteboard · ${AUDIO_NOTE[sharing.audio]}`}>
        <span className="rec" aria-hidden />
        Stop sharing
        <Icon name={sharing.audio === 'none' ? 'mute' : 'volume'} />
        <span className="sr-only">{AUDIO_NOTE[sharing.audio]}</span>
      </button>
    );
  if (!shareZone) return null;
  return (
    <button className="card share-btn" onClick={start} title="Share your screen (and its sound) on the whiteboard">
      <Icon name="screen" />
      Share screen
    </button>
  );
}
