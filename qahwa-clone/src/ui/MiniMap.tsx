import type { EngineStatus } from '../engine/engine';
import type { CafeWorld, ZoneKind } from '../world/types';

const ZONE_COLOURS: Record<ZoneKind, string> = {
  quiet: '#5f7f5a',
  collaboration: '#c49a52',
  social: '#b45f3c',
  games: '#7a5a8c',
};

export function MiniMap({ world, status }: { world: CafeWorld; status: EngineStatus }) {
  const { width, depth, zones } = world.def;
  const W = 220;
  const s = W / width;
  const H = depth * s;
  return (
    <div className="card minimap">
      <svg width={W} height={H} viewBox={`0 0 ${width} ${depth}`} role="img" aria-label="Café map">
        {zones.map((z) => (
          <g key={z.id}>
            <rect x={z.rect.x} y={z.rect.z} width={z.rect.w} height={z.rect.d} fill={ZONE_COLOURS[z.kind]} opacity={0.35} stroke="#3b2a20" strokeWidth={0.08} />
            <text x={z.rect.x + z.rect.w / 2} y={z.rect.z + z.rect.d / 2} fontSize={1.1} textAnchor="middle" fill="#3b2a20">
              {z.name.replace('The ', '')}
            </text>
          </g>
        ))}
        {status.people.map((p) => (
          <circle key={p.name} cx={p.x} cy={p.z} r={0.35} fill="#3b2a20" />
        ))}
        <circle cx={status.player.x} cy={status.player.z} r={0.5} fill="#e85d3a" stroke="#fff" strokeWidth={0.12} />
      </svg>
      <ul className="legend">
        {zones.map((z) => (
          <li key={z.id}>
            <i style={{ background: ZONE_COLOURS[z.kind] }} /> {z.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
