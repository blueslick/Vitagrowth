// The project name with the sprout, shown at the top of Home and onboarding.
import Sprout from './Sprout';
import { theme } from './theme';

export default function Brand() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span aria-hidden="true" style={{ display: 'flex' }}><Sprout readiness="high" size={30} /></span>
      <span style={{ fontSize: 18, fontWeight: 800, color: theme.good }}>Vitagrowth</span>
    </div>
  );
}
