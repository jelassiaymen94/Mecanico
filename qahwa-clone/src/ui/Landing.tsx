import { useState } from 'react';
import { PALETTE, randomLook, type AvatarLook, type BodyType } from '../data/catalog';
import { actions } from '../state/store';
import { DAR_QAHWA } from '../world/darQahwa';
import { Icon } from './Icon';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Flat illustration of the chosen look (like the original's picker bust). */
function AvatarPreview({ look }: { look: AvatarLook }) {
  const female = look.body === 'female';
  return (
    <svg viewBox="0 0 120 120" className="avatar-preview" aria-hidden>
      <circle cx="60" cy="60" r="60" fill="#efe4cf" />
      <rect x="45" y="78" width="12" height="36" rx="5" fill={hex(PALETTE.pants[look.pants])} />
      <rect x="63" y="78" width="12" height="36" rx="5" fill={hex(PALETTE.pants[look.pants])} />
      <rect x="40" y="44" width="40" height="40" rx="12" fill={hex(PALETTE.shirt[look.shirt])} />
      <rect x="32" y="48" width="10" height="30" rx="5" fill={hex(PALETTE.shirt[look.shirt])} />
      <rect x="78" y="48" width="10" height="30" rx="5" fill={hex(PALETTE.shirt[look.shirt])} />
      <circle cx="60" cy="30" r="14" fill={hex(PALETTE.skin[look.skin])} />
      {female ? (
        <path d="M44 32 Q44 12 60 12 Q76 12 76 32 L76 46 L70 46 L70 28 L50 28 L50 46 L44 46 Z" fill={hex(PALETTE.hair[look.hair])} />
      ) : (
        <path d="M46 28 Q46 14 60 14 Q74 14 74 28 L70 24 L50 24 Z" fill={hex(PALETTE.hair[look.hair])} />
      )}
      {look.bag !== 'none' && <rect x="26" y="74" width="14" height="14" rx="3" fill="#8a5a32" />}
    </svg>
  );
}

export function Landing() {
  const [body, setBody] = useState<BodyType>('female');
  const [look, setLook] = useState<AvatarLook>(() => randomLook('female'));
  const [name, setName] = useState('');

  const pickBody = (b: BodyType) => {
    setBody(b);
    setLook({ ...randomLook(b) });
  };

  const enter = () => {
    const n = name.trim() || `Guest ${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
    actions.setProfile(n.slice(0, 32), look);
  };

  return (
    <div className="landing" style={{ backgroundImage: 'url(/assets/cafe-hero-1200-DrmKjJ2b.webp)' }}>
      <header className="brand">
        <img src="/favicon.svg" alt="" width={30} height={30} />
        <span>Qahwa</span>
        <span className="brand-ar">قهوة</span>
      </header>
      <main className="arch-card">
        <p className="eyebrow">{DAR_QAHWA.city}</p>
        <h1>{DAR_QAHWA.name}</h1>
        <p className="tagline">{DAR_QAHWA.tagline}</p>
        <div className="preview-wrap">
          <AvatarPreview look={look} />
          <button className="reroll" aria-label="Try another look" onClick={() => setLook(randomLook(body))}>
            <Icon name="refresh" />
          </button>
        </div>
        <div className="segmented" role="radiogroup" aria-label="Body">
          {(['male', 'female'] as const).map((b) => (
            <button key={b} role="radio" aria-checked={body === b} className={body === b ? 'on' : ''} onClick={() => pickBody(b)}>
              {b === 'male' ? 'Man' : 'Woman'}
            </button>
          ))}
        </div>
        <input className="name-input" placeholder="Your name (optional)" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && enter()} />
        <button className="primary big" onClick={enter}>
          Enter the café <Icon name="arrowRight" />
        </button>
        <ul className="assurances">
          <li>
            <Icon name="micOff" size={14} /> Single player · no microphone
          </li>
          <li>
            <Icon name="lock" size={14} /> Saved only in this browser
          </li>
        </ul>
        <p className="fineprint">A study clone of joinqahwa.com/cafe/dar-qahwa for local learning.</p>
      </main>
    </div>
  );
}
