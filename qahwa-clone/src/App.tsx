import { useStore } from './state/store';
import { Landing } from './ui/Landing';
import { CafePage } from './ui/CafePage';

export function App() {
  const profile = useStore((s) => s.profile);
  return profile ? <CafePage name={profile.name} look={profile.look} /> : <Landing />;
}
