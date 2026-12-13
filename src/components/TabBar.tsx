import { NavLink, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from './Icon';

const tabs: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Übersicht', icon: 'home' },
  { to: '/tage', label: 'Tage', icon: 'calendar' },
  { to: '/analyse', label: 'Analyse', icon: 'pie' },
  { to: '/salden', label: 'Salden', icon: 'users' },
];

export function TabBar() {
  const navigate = useNavigate();
  const link = (t: (typeof tabs)[number]) => (
    <NavLink key={t.to} to={t.to} end className={({ isActive }) => `tab${isActive ? ' tab--on' : ''}`}>
      <Icon name={t.icon} />
      {t.label}
    </NavLink>
  );
  return (
    <nav className="tabbar" aria-label="Hauptnavigation">
      <div className="tabbar__inner" data-tour="tabs">
        {link(tabs[0]!)}
        {link(tabs[1]!)}
        <button className="tab-plus" data-tour="add" aria-label="Neue Ausgabe" onClick={() => navigate('/neu')}>
          <Icon name="plus" strokeWidth={2.4} />
        </button>
        {link(tabs[2]!)}
        {link(tabs[3]!)}
      </div>
    </nav>
  );
}
