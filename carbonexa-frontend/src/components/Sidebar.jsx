import { Link, NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  BriefcaseBusiness,
  FileText, 
  BarChart2, 
  Activity, 
  Archive, 
  Settings,
  Bell,
  MapPinned,
  ClipboardCheck,
  ClipboardList,
} from 'lucide-react';

import carbonexaLogo from '../assets/carbonexa-logo.png';
import { roleNavItems, roles } from '../services/rbac';

const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/role-dashboard', label: 'Role Dashboard', icon: LayoutDashboard },
  { path: '/compliance', label: 'Compliance Workspace', icon: ClipboardCheck },
  { path: '/intelligence', label: 'Intelligence', icon: MapPinned },
  { path: '/projects', label: 'Projects', icon: BriefcaseBusiness },
  { path: '/documents', label: 'Documents', icon: FileText },
  { path: '/reports/engineering', label: 'Engineering Reports', icon: BarChart2 },
  { path: '/reports/geology', label: 'Geology Reports', icon: BarChart2 },
  { path: '/reports/operations', label: 'Operations Reports', icon: BarChart2 },
  { path: '/reports/compliance', label: 'Compliance Reports', icon: BarChart2 },
  { path: '/shift-handover', label: 'Shift Handover', icon: ClipboardList },
  { path: '/analysis', label: 'Analysis', icon: Activity },
  { path: '/ai-assistant', label: 'AI Assistant', brandLogo: true },
  { path: '/archives', label: 'Archives', icon: Archive },
  { path: '/notifications', label: 'Notifications', icon: Bell },
  { path: '/settings', label: 'Settings', icon: Settings },
];

const navIconTones = {
  '/': { color: '#5968d7', background: '#eef0ff', darkColor: '#aeb7ff', darkBackground: 'rgba(101, 113, 223, 0.2)' },
  '/role-dashboard': { color: '#7357c8', background: '#f1edff', darkColor: '#c4aaff', darkBackground: 'rgba(115, 87, 200, 0.22)' },
  '/compliance': { color: '#b87913', background: '#fff4dd', darkColor: '#ffd078', darkBackground: 'rgba(184, 121, 19, 0.2)' },
  '/intelligence': { color: '#12866d', background: '#e3f6ef', darkColor: '#7ce0bd', darkBackground: 'rgba(18, 134, 109, 0.22)' },
  '/projects': { color: '#c2672b', background: '#fff0e7', darkColor: '#ffb082', darkBackground: 'rgba(194, 103, 43, 0.2)' },
  '/documents': { color: '#2876c8', background: '#e9f3ff', darkColor: '#91c7ff', darkBackground: 'rgba(40, 118, 200, 0.22)' },
  '/reports/engineering': { color: '#554fb4', background: '#e9e8ff', darkColor: '#b7b3ff', darkBackground: 'rgba(85, 79, 180, 0.22)' },
  '/reports/geology': { color: '#8151c4', background: '#f2ebff', darkColor: '#c6a4ff', darkBackground: 'rgba(129, 81, 196, 0.22)' },
  '/reports/operations': { color: '#a47112', background: '#fff5d9', darkColor: '#f5d477', darkBackground: 'rgba(164, 113, 18, 0.2)' },
  '/reports/compliance': { color: '#bf5b55', background: '#fff0ed', darkColor: '#ff9e95', darkBackground: 'rgba(191, 91, 85, 0.2)' },
  '/shift-handover': { color: '#347f82', background: '#e6f4f2', darkColor: '#8edbd8', darkBackground: 'rgba(52, 127, 130, 0.22)' },
  '/analysis': { color: '#c46a36', background: '#fff0e6', darkColor: '#ffb18a', darkBackground: 'rgba(196, 106, 54, 0.2)' },
  '/archives': { color: '#637b91', background: '#edf3f7', darkColor: '#b2c9dc', darkBackground: 'rgba(99, 123, 145, 0.2)' },
  '/notifications': { color: '#bd7816', background: '#fff3df', darkColor: '#ffd18b', darkBackground: 'rgba(189, 120, 22, 0.2)' },
  '/settings': { color: '#347f82', background: '#e6f4f2', darkColor: '#8edbd8', darkBackground: 'rgba(52, 127, 130, 0.22)' },
};

function Sidebar({ collapsed, onNavigate, role }) {
  const navClass = ({ isActive }) => (isActive ? "nav-item active" : "nav-item");
  const allowedPaths = roleNavItems[role] || roleNavItems.operational_manager;
  const visibleNavItems = navItems.filter((item) => allowedPaths.includes(item.path));
  const roleDashboardLabel = roles[role]?.dashboardLabel || roles.operational_manager.dashboardLabel;
  return (
    <aside 
      className={`sidebar${collapsed ? ' is-collapsed' : ''}`}
      aria-label="Main navigation"
    >
      <div className="sidebar-logo" title={collapsed ? 'Carbonexa' : undefined}>
        <img className="logo-mark" src={carbonexaLogo} alt="Carbonexa logo" />
        <span>CARBONEXA</span>
      </div>

      <nav className="sidebar-nav">
        <span className="sidebar-nav-label">WORKSPACE</span>
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const label = item.path === '/role-dashboard'
            ? roleDashboardLabel
            : item.label;
          const tone = navIconTones[item.path];
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={navClass}
              title={collapsed ? label : undefined}
              onClick={onNavigate}
              style={tone ? {
                '--nav-icon-color': tone.color,
                '--nav-icon-bg': tone.background,
                '--nav-icon-color-dark': tone.darkColor,
                '--nav-icon-bg-dark': tone.darkBackground,
              } : undefined}
            >
              {item.brandLogo ? <img className="nav-brand-logo" src={carbonexaLogo} alt="" /> : <Icon size={18} />}
              <span>{label}</span>
            </NavLink>
          );
        })}
      </nav>

      {!collapsed && <div className="sidebar-bottom">
        <Link to="/ai-assistant" className="carbonexa-bot-card" onClick={onNavigate}>
          <span className="carbonexa-bot-icon"><img className="carbonexa-bot-logo" src={carbonexaLogo} alt="" /></span>
          <strong>Carbonexa Bot</strong>
          <p>Your {roles[role]?.shortLabel.toLowerCase() || 'mining'} intelligence assistant is ready to help with role-relevant data and insights.</p>
          <span className="carbonexa-bot-action">Start a conversation <span aria-hidden="true">→</span></span>
        </Link>
      </div>}
    </aside>
  );
}

export default Sidebar;
