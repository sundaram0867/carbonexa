import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowUpRight, MapPinned, Sparkles, X } from 'lucide-react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Footer from './components/Footer';
import ToastViewport from './components/ToastViewport';
import { dataMode } from './config/api';
import {
  PROJECT_WORKSPACE_UPDATED_EVENT,
} from './data/projects';
import { projectService } from './services/projectService';
import { recordRecentActivity } from './services/activityService';
import { authStateChangedEvent, getAuthenticatedUser } from './services/authService';
import { canAccessRoute, getModulePermissions, getReportsWorkspacePath, getRoleWorkspacePath, normalizeRole } from './services/rbac';
import { fetchCurrentUserPermissions } from './services/roleService';
import { getMiningDataset } from './data/miningIntelligenceData';
import { INTELLIGENCE_SETTINGS_UPDATED_EVENT, loadIntelligencePreferences } from './services/intelligencePreferences';
import { loadWorkspaceSettings, saveWorkspaceSettings, SETTINGS_UPDATED_EVENT } from './services/settingsPreferences';

import './index.css';
import './App.css';
import './Workspace.css';

const RoleDashboard = lazy(() => import('./pages/RoleDashboard.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const ComplianceWorkspace = lazy(() => import('./pages/ComplianceWorkspace.jsx'));
const Intelligence = lazy(() => import('./pages/Intelligence.jsx'));
const Projects = lazy(() => import('./pages/Projects.jsx'));
const ProjectWorkspace = lazy(() => import('./pages/ProjectWorkspace.jsx'));
const Documents = lazy(() => import('./pages/Documents.jsx'));
const Reports = lazy(() => import('./pages/Reports.jsx'));
const ShiftHandover = lazy(() => import('./pages/ShiftHandover.jsx'));
const Analysis = lazy(() => import('./pages/Analysis.jsx'));
const AIAssistant = lazy(() => import('./pages/AIAssistant.jsx'));
const Archives = lazy(() => import('./pages/Archives.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Notifications = lazy(() => import('./pages/Notifications.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));

const settingsStorageKey = 'carbonexa-settings';
const activeProjectStorageKey = 'carbonexa-active-project-id';
const emptyProjectWorkspace = { projects: [], activeProjectId: '' };

const initialProjectWorkspaceState = () => {
  if (dataMode !== 'mock') return { workspace: emptyProjectWorkspace, error: '' };
  try {
    return { workspace: projectService.loadWorkspace(), error: '' };
  } catch (error) {
    return { workspace: emptyProjectWorkspace, error: error.message || 'Project data could not be loaded.' };
  }
};

const workspaceFromApiProjects = (projects) => {
  const savedActiveProjectId = localStorage.getItem(activeProjectStorageKey) || '';
  const activeProjectId = projects.some((project) => project.id === savedActiveProjectId && !project.archived)
    ? savedActiveProjectId
    : (projects.find((project) => !project.archived)?.id || '');
  return { projects, activeProjectId };
};

const loadTheme = () => {
  try {
    const savedSettings = localStorage.getItem(settingsStorageKey);
    if (!savedSettings) return 'Light';
    const settings = JSON.parse(savedSettings);
    return settings?.theme === 'Dark' ? 'Dark' : 'Light';
  } catch {
    return 'Light';
  }
};

function Workspace({ user }) {
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [assistantLauncherOpen, setAssistantLauncherOpen] = useState(false);
  const [theme, setTheme] = useState(loadTheme);
  const [themeStorageError, setThemeStorageError] = useState('');
  const [intelligencePreferences, setIntelligencePreferences] = useState(loadIntelligencePreferences);
  const [projectWorkspaceState, setProjectWorkspaceState] = useState(initialProjectWorkspaceState);
  const [projectsLoading, setProjectsLoading] = useState(dataMode === 'php');
  const [activityStorageError, setActivityStorageError] = useState('');
  const [miningDatasetId, setMiningDatasetId] = useState(() => intelligencePreferences.defaultMiningDatasetId);
  const [selectedMiningSectorId, setSelectedMiningSectorId] = useState(
    () => getMiningDataset(intelligencePreferences.defaultMiningDatasetId).geojson.features[0].id
  );
  const { workspace: projectWorkspace, error: projectStorageError } = projectWorkspaceState;
  const role = normalizeRole(user?.role);
  const assistantAllowed = canAccessRoute(role, '/ai-assistant');
  const [roleModulePermissions, setRoleModulePermissions] = useState(() => ({ roleId: role, modules: getModulePermissions(role) }));
  const activeProject = projectWorkspace.projects.find(
    (project) => project.id === projectWorkspace.activeProjectId && !project.archived
  ) || null;

  const changeMiningDataset = (datasetId) => {
    const dataset = getMiningDataset(datasetId);
    setMiningDatasetId(dataset.id);
    setSelectedMiningSectorId(dataset.geojson.features[0].id);
  };

  useEffect(() => {
    const applyIntelligencePreferences = () => {
      const preferences = loadIntelligencePreferences();
      const dataset = getMiningDataset(preferences.defaultMiningDatasetId);
      setIntelligencePreferences(preferences);
      setMiningDatasetId(dataset.id);
      setSelectedMiningSectorId(dataset.geojson.features[0].id);
    };
    window.addEventListener(INTELLIGENCE_SETTINGS_UPDATED_EVENT, applyIntelligencePreferences);
    return () => window.removeEventListener(INTELLIGENCE_SETTINGS_UPDATED_EVENT, applyIntelligencePreferences);
  }, []);

  useEffect(() => {
    let active = true;
    setRoleModulePermissions({ roleId: role, modules: getModulePermissions(role) });
    fetchCurrentUserPermissions(role)
      .then((permissions) => { if (active) setRoleModulePermissions(permissions); })
      .catch(() => { if (active) setRoleModulePermissions({ roleId: role, modules: getModulePermissions(role) }); });
    return () => { active = false; };
  }, [role]);

  useEffect(() => {
    const projectMatch = location.pathname.match(/^\/projects\/([^/]+)$/);
    if (!projectMatch) return undefined;
    const timer = window.setTimeout(() => {
      try {
        const projectId = decodeURIComponent(projectMatch[1]);
        const project = projectWorkspace.projects.find((item) => item.id === projectId && !item.archived);
        if (!project) return;
        recordRecentActivity({
          id: project.id,
          type: 'Project',
          title: project.name,
          path: `/projects/${encodeURIComponent(project.id)}`,
        });
        setActivityStorageError('');
      } catch (error) {
        setActivityStorageError(error.message || 'Recent activity could not be saved in this browser.');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [location.pathname, projectWorkspace.projects]);

  const updateProjectWorkspace = async (nextWorkspace) => {
    try {
      const savedWorkspace = await projectService.saveWorkspace(nextWorkspace);
      setProjectWorkspaceState({ workspace: savedWorkspace, error: '' });
      window.dispatchEvent(new Event(PROJECT_WORKSPACE_UPDATED_EVENT));
      return true;
    } catch (error) {
      setProjectWorkspaceState((current) => ({
        ...current,
        error: error.message || (dataMode === 'php'
          ? 'Project information could not be saved by the API.'
          : 'Project information could not be saved in this browser. Check available storage and try again.'),
      }));
      return false;
    }
  };

  useEffect(() => {
    const refreshProjectWorkspace = async () => {
      if (dataMode === 'mock') {
        try {
          setProjectWorkspaceState({ workspace: projectService.loadWorkspace(), error: '' });
        } catch (error) {
          setProjectWorkspaceState((current) => ({ ...current, error: error.message }));
        }
        return;
      }
      try {
        const workspace = workspaceFromApiProjects(await projectService.list());
        setProjectWorkspaceState({ workspace, error: '' });
      } catch (error) {
        setProjectWorkspaceState((current) => ({ ...current, error: error.message || 'Projects could not be loaded from the API.' }));
      } finally {
        setProjectsLoading(false);
      }
    };
    window.addEventListener(PROJECT_WORKSPACE_UPDATED_EVENT, refreshProjectWorkspace);
    window.addEventListener('storage', refreshProjectWorkspace);
    if (dataMode === 'php') refreshProjectWorkspace();
    return () => {
      window.removeEventListener(PROJECT_WORKSPACE_UPDATED_EVENT, refreshProjectWorkspace);
      window.removeEventListener('storage', refreshProjectWorkspace);
    };
  }, []);

  const handleThemeChange = (nextTheme) => {
    if (nextTheme !== 'Light' && nextTheme !== 'Dark') return;

    setTheme(nextTheme);
    try {
      saveWorkspaceSettings({ theme: nextTheme });
      setThemeStorageError('');
    } catch {
      setThemeStorageError('Theme changed for this session but could not be saved in this browser.');
    }
  };

  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key !== settingsStorageKey) return;
      if (event.newValue) {
        try {
          const settings = JSON.parse(event.newValue);
          if (settings?.theme === 'Light' || settings?.theme === 'Dark') setTheme(settings.theme);
        } catch {
          // Keep the current theme if another tab writes invalid settings.
        }
      }
      const preferences = loadIntelligencePreferences();
      const dataset = getMiningDataset(preferences.defaultMiningDatasetId);
      setIntelligencePreferences(preferences);
      setMiningDatasetId(dataset.id);
      setSelectedMiningSectorId(dataset.geojson.features[0].id);
    };
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.colorScheme = theme === 'Dark' ? 'dark' : 'light';
    document.body.style.backgroundColor = theme === 'Dark' ? '#12191d' : '#f8fafc';
  }, [theme]);

  useEffect(() => {
    const applyDisplayPreferences = () => {
      const { settings } = loadWorkspaceSettings();
      document.documentElement.dataset.motion = settings.reducedMotion ? 'reduced' : 'full';
      document.querySelector('.app')?.setAttribute('data-density', settings.compactMode ? 'compact' : 'comfortable');
      setTheme(settings.theme === 'Dark' ? 'Dark' : 'Light');
    };
    applyDisplayPreferences();
    window.addEventListener(SETTINGS_UPDATED_EVENT, applyDisplayPreferences);
    window.addEventListener('storage', applyDisplayPreferences);
    return () => {
      window.removeEventListener(SETTINGS_UPDATED_EVENT, applyDisplayPreferences);
      window.removeEventListener('storage', applyDisplayPreferences);
    };
  }, []);

  const handleMenuToggle = () => {
    if (window.matchMedia('(max-width: 650px)').matches) {
      setMobileSidebarOpen((open) => !open);
      return;
    }

    setSidebarCollapsed((collapsed) => !collapsed);
  };

  const closeMobileSidebar = () => setMobileSidebarOpen(false);

  useEffect(() => {
    setAssistantLauncherOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!assistantLauncherOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setAssistantLauncherOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [assistantLauncherOpen]);

  return (
      <div className={`app${sidebarCollapsed ? ' sidebar-collapsed' : ''}${mobileSidebarOpen ? ' mobile-sidebar-open' : ''}${theme === 'Dark' ? ' dark-mode' : ''}`} data-theme={theme.toLowerCase()} style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden' }}>
        {mobileSidebarOpen && (
          <button
            type="button"
            className="sidebar-backdrop"
            aria-label="Close navigation menu"
            onClick={closeMobileSidebar}
          />
        )}
        <Sidebar collapsed={sidebarCollapsed} onNavigate={closeMobileSidebar} role={role} />
        
        <div className="app-content" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
          <Header
            onMenuClick={handleMenuToggle}
            isSidebarOpen={mobileSidebarOpen}
            isSidebarCollapsed={sidebarCollapsed}
            theme={theme}
            onThemeChange={handleThemeChange}
            projects={projectWorkspace.projects}
            activeProjectId={projectWorkspace.activeProjectId}
            user={user}
            onProjectChange={(activeProjectId) => updateProjectWorkspace({
              ...projectWorkspace,
              activeProjectId,
            })}
          />
          {themeStorageError && <div className="theme-storage-error" role="alert">{themeStorageError}</div>}
          {projectStorageError && <div className="theme-storage-error" role="alert">{projectStorageError}</div>}
          {activityStorageError && <div className="theme-storage-error" role="alert">{activityStorageError}</div>}
          
          <div 
            className="page-container" 
            style={{ 
              flex: 1, 
              background: 'transparent', // Allows global background image to show through
              overflowY: 'auto' 
            }}
          >
            <div key={location.pathname} className="page-route-transition">
            <Suspense fallback={<div className="workspace-route-loading" role="status" aria-busy="true">Loading workspace…</div>}>
            {/* TODO: BACKEND INTEGRATION - enforce route and module permissions on protected API responses; these client-side guards only control navigation. */}
            <Routes>
              <Route path="/" element={<Dashboard
                key={role}
                role={role}
                activeProject={activeProject}
                projects={projectWorkspace.projects}
                intelligencePreferences={intelligencePreferences}
                datasetId={miningDatasetId}
                onDatasetChange={changeMiningDataset}
                selectedSectorId={selectedMiningSectorId}
                onSelectSector={setSelectedMiningSectorId}
              />} />
              <Route
                path="/role-dashboard"
                element={canAccessRoute(role, '/role-dashboard')
                  ? (
                    <RoleDashboard
                      user={{ ...user, role }}
                      activeProject={activeProject}
                      datasetId={miningDatasetId}
                      onDatasetChange={changeMiningDataset}
                      selectedSectorId={selectedMiningSectorId}
                      onSelectSector={setSelectedMiningSectorId}
                      intelligencePreferences={intelligencePreferences}
                    />
                  )
                  : <Navigate to={getRoleWorkspacePath(role)} replace />}
              />
              <Route path="/compliance" element={canAccessRoute(role, '/compliance')
                ? <ComplianceWorkspace project={activeProject} projects={projectWorkspace.projects} projectsLoading={projectsLoading} />
                : <Navigate to="/" replace />} />
              <Route path="/intelligence" element={canAccessRoute(role, '/intelligence') ? (
                <Intelligence
                  intelligencePreferences={intelligencePreferences}
                  datasetId={miningDatasetId}
                  onDatasetChange={changeMiningDataset}
                  selectedSectorId={selectedMiningSectorId}
                  onSelectSector={setSelectedMiningSectorId}
                />
              ) : <Navigate to={getRoleWorkspacePath(role)} replace />} />
              <Route
                path="/projects"
                element={(
                  canAccessRoute(role, '/projects') ? <Projects
                    projects={projectWorkspace.projects}
                    activeProjectId={projectWorkspace.activeProjectId}
                    onWorkspaceChange={updateProjectWorkspace}
                    projectsLoading={projectsLoading}
                  /> : <Navigate to="/" replace />
                )}
              />
              <Route
                path="/projects/:projectId"
                element={canAccessRoute(role, '/projects') ? <ProjectWorkspace key={`${role}-${location.pathname}`} projects={projectWorkspace.projects} role={role} /> : <Navigate to="/" replace />}
              />
              <Route path="/documents" element={canAccessRoute(role, '/documents') ? <Documents /> : <Navigate to="/" replace />} />
              <Route path="/reports" element={<Navigate to={`${getReportsWorkspacePath(role)}${location.search}`} replace />} />
              <Route path="/reports/engineering" element={canAccessRoute(role, '/reports/engineering') ? (
                <Reports role={role} datasetId={miningDatasetId} onDatasetChange={changeMiningDataset} selectedSectorId={selectedMiningSectorId} onSelectSector={setSelectedMiningSectorId} intelligencePreferences={intelligencePreferences} />
              ) : <Navigate to={getReportsWorkspacePath(role)} replace />} />
              <Route path="/reports/geology" element={canAccessRoute(role, '/reports/geology') ? (
                <Reports
                  role={role}
                  datasetId={miningDatasetId}
                  onDatasetChange={changeMiningDataset}
                  selectedSectorId={selectedMiningSectorId}
                  onSelectSector={setSelectedMiningSectorId}
                  intelligencePreferences={intelligencePreferences}
                />
              ) : <Navigate to={getReportsWorkspacePath(role)} replace />} />
              <Route path="/reports/operations" element={canAccessRoute(role, '/reports/operations') ? (
                <Reports
                  role={role}
                  datasetId={miningDatasetId}
                  onDatasetChange={changeMiningDataset}
                  selectedSectorId={selectedMiningSectorId}
                  onSelectSector={setSelectedMiningSectorId}
                  intelligencePreferences={intelligencePreferences}
                />
              ) : <Navigate to={getReportsWorkspacePath(role)} replace />} />
              <Route path="/reports/compliance" element={canAccessRoute(role, '/reports/compliance') ? (
                <Reports
                  role={role}
                  datasetId={miningDatasetId}
                  onDatasetChange={changeMiningDataset}
                  selectedSectorId={selectedMiningSectorId}
                  onSelectSector={setSelectedMiningSectorId}
                  intelligencePreferences={intelligencePreferences}
                />
              ) : <Navigate to={getReportsWorkspacePath(role)} replace />} />
              <Route path="/shift-handover" element={canAccessRoute(role, '/shift-handover')
                ? <ShiftHandover key={activeProject?.id || 'no-active-project'} project={activeProject} user={user} />
                : <Navigate to={getRoleWorkspacePath(role)} replace />} />
              <Route path="/analysis" element={canAccessRoute(role, '/analysis') ? <Analysis /> : <Navigate to="/" replace />} />
              <Route path="/ai-assistant" element={canAccessRoute(role, '/ai-assistant') ? <AIAssistant /> : <Navigate to="/" replace />} />
              <Route path="/archives" element={canAccessRoute(role, '/archives') ? <Archives /> : <Navigate to="/" replace />} />
              <Route path="/settings" element={canAccessRoute(role, '/settings') ? <Settings key={user?.email || 'signed-in-user'} theme={theme} onThemeChange={handleThemeChange} user={user} projects={projectWorkspace.projects} activeProjectId={projectWorkspace.activeProjectId} modulePermissions={roleModulePermissions} /> : <Navigate to="/" replace />} />
              <Route path="/notifications" element={canAccessRoute(role, '/notifications') ? <Notifications /> : <Navigate to="/" replace />} />
            </Routes>
            </Suspense>
            </div>
          </div>
          
          <Footer />
          {assistantAllowed && location.pathname !== '/ai-assistant' && (
            <div className="assistant-launcher">
              {assistantLauncherOpen && (
                <section className="assistant-launcher-panel" id="assistant-launcher-panel" role="dialog" aria-labelledby="assistant-launcher-title">
                  <div className="assistant-launcher-panel-heading">
                    <span className="assistant-launcher-icon"><Sparkles size={16} aria-hidden="true" /></span>
                    <div>
                      <strong id="assistant-launcher-title">Carbonexa Intelligence</strong>
                      <span>Workspace-aware tools</span>
                    </div>
                    <button type="button" className="assistant-launcher-close" aria-label="Close assistant shortcuts" onClick={() => setAssistantLauncherOpen(false)}>
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                  <p>The assistant uses your active role. Open the GIS workbench to explore the currently selected mining block.</p>
                  <Link to="/ai-assistant" className="assistant-launcher-link" onClick={() => setAssistantLauncherOpen(false)}>
                    Open AI assistant <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                  <Link to="/intelligence" className="assistant-launcher-link secondary" onClick={() => setAssistantLauncherOpen(false)}>
                    Open GIS workbench <MapPinned size={15} aria-hidden="true" />
                  </Link>
                  <small>Assistant responses depend on the configured service; sample data is not live telemetry.</small>
                </section>
              )}
              <button
                type="button"
                className="assistant-launcher-trigger"
                aria-haspopup="dialog"
                aria-expanded={assistantLauncherOpen}
                aria-controls={assistantLauncherOpen ? 'assistant-launcher-panel' : undefined}
                onClick={() => setAssistantLauncherOpen((current) => !current)}
              >
                {assistantLauncherOpen ? <X size={17} aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
                <span>{assistantLauncherOpen ? 'Close' : 'Ask Carbonexa'}</span>
              </button>
            </div>
          )}
          <ToastViewport />
        </div>
      </div>
  );
}

function AppRoutes() {
  const [authenticatedUser, setAuthenticatedUser] = useState(getAuthenticatedUser);

  useEffect(() => {
    const updateAuthenticatedUser = () => setAuthenticatedUser(getAuthenticatedUser());
    window.addEventListener(authStateChangedEvent, updateAuthenticatedUser);
    return () => window.removeEventListener(authStateChangedEvent, updateAuthenticatedUser);
  }, []);

  return (
    <Suspense fallback={<main className="application-loading" role="status" aria-busy="true">Loading Carbonexa…</main>}>
    <Routes>
      <Route
        path="/login"
        element={authenticatedUser ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        path="*"
        element={authenticatedUser ? <Workspace user={authenticatedUser} /> : <Navigate to="/login" replace />}
      />
    </Routes>
    </Suspense>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
