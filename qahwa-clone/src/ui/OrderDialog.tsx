import { useState } from 'react';
import { MENU } from '../data/catalog';
import { actions, useStore } from '../state/store';

export function OrderDialog({ seated }: { seated: boolean }) {
  const credits = useStore((s) => s.credits);
  const orders = useStore((s) => s.orders);
  const [tab, setTab] = useState<'drink' | 'snack'>('drink');
  const close = () => actions.toggleUi('orderOpen', false);
  const pending = orders.filter((o) => o.status !== 'served');

  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="card dialog order" role="dialog" aria-label="Order" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <div>
            <h2>The qahwaji's menu</h2>
            <p className="muted small">
              {seated ? 'Your order will be brought to your table.' : 'Sit down and the qahwaji will bring it over.'} You have <strong>{credits}</strong> credits.
            </p>
          </div>
          <button className="close" aria-label="Close" onClick={close}>
            ×
          </button>
        </div>
        <div className="segmented wide">
          <button className={tab === 'drink' ? 'on' : ''} onClick={() => setTab('drink')}>
            Drinks
          </button>
          <button className={tab === 'snack' ? 'on' : ''} onClick={() => setTab('snack')}>
            Eats
          </button>
        </div>
        <div className="menu-grid">
          {MENU.filter((m) => m.kind === tab).map((m) => {
            const short = m.price - credits;
            return (
              <button
                key={m.id}
                className="menu-item"
                disabled={short > 0}
                onClick={() => {
                  if (actions.placeOrder(m.id, null)) close();
                }}
              >
                <img src={m.image} alt="" />
                <span className="menu-name">
                  <strong>{m.name.en}</strong>
                  <span dir="rtl">{m.name.ar}</span>
                </span>
                <span className="price">
                  <span className="coin">$</span> {m.price}
                </span>
                {short > 0 && <span className="muted small">{short} more needed</span>}
              </button>
            );
          })}
        </div>
        {pending.length > 0 && <p className="muted small">{pending.length} order(s) on the way…</p>}
        <p className="fineprint">Earn credits by completing focus sessions.</p>
      </div>
    </div>
  );
}
