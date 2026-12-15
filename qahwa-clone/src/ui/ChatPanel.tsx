import { useEffect, useRef, useState } from 'react';
import { actions, useStore, type ChatMessage } from '../state/store';

export function ChatPanel() {
  const chat = useStore((s) => s.chat);
  const [tab, setTab] = useState<ChatMessage['channel']>('cafe');
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const msgs = chat.filter((m) => m.channel === tab);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs.length]);

  const send = () => {
    actions.say(text, tab);
    setText('');
  };

  return (
    <div className="card panel chat-panel">
      <div className="panel-head">
        <div className="segmented">
          <button className={tab === 'cafe' ? 'on' : ''} onClick={() => setTab('cafe')}>
            Café
          </button>
          <button className={tab === 'table' ? 'on' : ''} onClick={() => setTab('table')}>
            Table
          </button>
        </div>
        <button className="close" aria-label="Close chat" onClick={() => actions.toggleUi('chatOpen', false)}>
          ×
        </button>
      </div>
      <div className="chat-list" ref={listRef}>
        {msgs.length === 0 && <p className="muted small">{tab === 'cafe' ? 'Say salam to the café.' : 'Sit at a table to chat with neighbours.'}</p>}
        {msgs.map((m) => (
          <p key={m.id} className={m.self ? 'self' : ''}>
            <strong>{m.name}</strong> {m.text}
          </p>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          className="name-input"
          value={text}
          maxLength={500}
          placeholder="Message…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
        />
        <button className="primary" type="submit" disabled={!text.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
