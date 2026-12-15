import { useEffect, useRef, useState } from 'react';
import type { Engine } from '../engine/engine';
import { actions } from '../state/store';
import { Icon } from './Icon';

interface Sharing {
  zone: string;
  stream: MediaStream;
}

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
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false });
      // Ending the share from the browser's own "Stop sharing" bar.
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (current.current?.stream === stream) stop();
      });
      stop();
      const s = { zone: shareZone, stream };
      current.current = s;
      eng.shareOnWhiteboard(shareZone, stream);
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
      <button className="card share-btn on" onClick={stop} title="Stop showing your screen on the whiteboard">
        <span className="rec" aria-hidden />
        Stop sharing
      </button>
    );
  if (!shareZone) return null;
  return (
    <button className="card share-btn" onClick={start} title="Share your screen on the whiteboard">
      <Icon name="screen" />
      Share screen
    </button>
  );
}
