import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Check,
  ChevronRight,
  Database,
  Download,
  FileUp,
  Globe2,
  MapPinned,
  Moon,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { updateDemoUserProfile } from '../services/authService';
import { getModulePermissions, hasPermission, normalizeRole, roleNavItems, rolePermissions, roles } from '../services/rbac';
import useActiveRole, { WORK_MAP_ROLE_LABELS, toRbacRoleId } from '../hooks/useActiveRole';
import RoleSelect from '../components/RoleSelect';
import {
  fetchCurrentUserRolePreferences,
  saveCurrentUserRolePreferences,
  updateUserRole,
} from '../services/roleService';
import { dataMode } from '../config/api';
import { ROLE_SETTINGS_SCHEMA } from '../config/roleSettingsSchema';
import { GIS_QUICK_PROMPTS, INTELLIGENCE_SETTINGS_UPDATED_EVENT } from '../services/intelligencePreferences';
import { miningDatasets } from '../data/miningIntelligenceData';
import {
  DEFAULT_ENVIRONMENTAL_THRESHOLDS,
  ENVIRONMENTAL_PARAMETERS,
  normalizeEnvironmentalThresholds,
} from '../services/environmentalMonitoringService';
import {
  loadWorkspaceSettings,
  resetWorkspaceSettings,
  restoreWorkspaceSettings,
  saveWorkspaceSettings,
} from '../services/settingsPreferences';
import './Settings.css';

const settingTabs = [
  { id: 'Overview', icon: Settings2 },
  { id: 'Role Settings', icon: ShieldCheck },
  { id: 'Profile', icon: UserRound },
  { id: 'Notifications', icon: Bell },
  { id: 'Appearance', icon: Sun },
  { id: 'Intelligence', icon: MapPinned },
  { id: 'Storage & Data', icon: Database },
  { id: 'Access', icon: ShieldCheck },
  { id: 'System', icon: Activity },
];

const notificationTopicOptions = [
  { id: 'safety', label: 'Safety incidents', description: 'Hazards, incidents, and critical site alerts', roles: ['operational_manager', 'compliance_reporting'] },
  { id: 'production', label: 'Production & shifts', description: 'Output milestones, equipment, and shift handovers', roles: ['operational_manager'] },
  { id: 'engineering', label: 'Mine design & schedules', description: 'Plan reviews, targets, and engineering inputs', roles: ['mining_engineer'] },
  { id: 'geology', label: 'Geology & field work', description: 'Survey, borehole, and sampling updates', roles: ['geologist'] },
  { id: 'environment', label: 'Environmental monitoring', description: 'Water, air, and emissions thresholds', roles: Object.keys(roles) },
  { id: 'compliance', label: 'Compliance & deadlines', description: 'Evidence reviews and submission dates', roles: ['compliance_reporting'] },
  { id: 'system', label: 'Workspace updates', description: 'Documents, reports, and general app activity', roles: Object.keys(roles) },
];

const roleFeatureLabels = {
  designMinePlans: 'Design mine plans',
  editProductionPlans: 'Edit production plans',
  uploadGeology: 'Upload geological data',
  gisSpatialQuery: 'Run GIS spatial queries',
  annotateGIS: 'Annotate GIS layers',
  editGIS: 'Edit GIS records',
  viewExecutiveKPIs: 'View executive KPIs',
  approveOperations: 'Approve operations',
  exportExecutiveSummaries: 'Export executive summaries',
  validateData: 'Validate records',
  signOffReports: 'Sign off reports',
  auditLineage: 'Review audit lineage',
};

const routeLabels = {
  '/': 'Dashboard',
  '/role-dashboard': 'Role workspace',
  '/compliance': 'Compliance workspace',
  '/intelligence': 'Intelligence',
  '/projects': 'Projects',
  '/documents': 'Documents',
  '/reports/engineering': 'Engineering reports',
  '/reports/geology': 'Geology reports',
  '/reports/operations': 'Operations reports',
  '/reports/compliance': 'Compliance reports',
  '/shift-handover': 'Shift handover',
  '/analysis': 'Analysis',
  '/ai-assistant': 'AI Assistant',
  '/archives': 'Archives',
  '/settings': 'Settings',
  '/notifications': 'Notifications',
};

const defaultProfile = (user) => ({
  name: user?.name || 'Carbonexa User',
  email: user?.email || '',
  organization_name: user?.organization_name || '',
  phone: '',
  jobTitle: roles[normalizeRole(user?.role)]?.label || 'Mining Professional',
  workSite: '',
  avatarData: '',
});

const formatBytes = (bytes) => {
  if (bytes === null) return 'Unavailable';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function ToggleRow({ checked, onChange, title, description, id }) {
  return (
    <label className="settings-toggle-row" htmlFor={id}>
      <span className="settings-toggle-copy"><strong>{title}</strong><small>{description}</small></span>
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

function Settings({ theme, onThemeChange, user, projects = [], activeProjectId = '', modulePermissions }) {
  const [initialState] = useState(loadWorkspaceSettings);
  const saved = initialState.settings;
  const role = normalizeRole(user?.role);
  const {
    roleId: activeWorkMapRoleId,
    activeRole,
    activeFunctions,
    canAccess,
  } = useActiveRole(role);
  const [activeTab, setActiveTab] = useState('Overview');
  const [search, setSearch] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState(initialState.error);
  const importInputRef = useRef(null);
  const storedProfile = saved.profile && typeof saved.profile === 'object' && !Array.isArray(saved.profile) ? saved.profile : {};
  const [profile, setProfile] = useState(() => ({
    ...defaultProfile(user),
    ...storedProfile,
    name: typeof user?.name === 'string' && user.name.trim() ? user.name : (typeof storedProfile.name === 'string' ? storedProfile.name : 'Carbonexa User'),
    email: typeof user?.email === 'string' ? user.email : (typeof storedProfile.email === 'string' ? storedProfile.email : ''),
    organization_name: typeof user?.organization_name === 'string' ? user.organization_name : (typeof storedProfile.organization_name === 'string' ? storedProfile.organization_name : ''),
    phone: typeof storedProfile.phone === 'string' ? storedProfile.phone : '',
    jobTitle: typeof storedProfile.jobTitle === 'string' ? storedProfile.jobTitle : defaultProfile(user).jobTitle,
    workSite: typeof storedProfile.workSite === 'string' ? storedProfile.workSite : '',
    avatarData: typeof storedProfile.avatarData === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(storedProfile.avatarData) ? storedProfile.avatarData : '',
  }));
  const [notificationTopics, setNotificationTopics] = useState(() => {
    const current = saved.notificationTopics && typeof saved.notificationTopics === 'object' ? saved.notificationTopics : {};
    return Object.fromEntries(notificationTopicOptions.map(({ id, roles: topicRoles }) => [
      id,
      typeof current[id] === 'boolean' ? current[id] : topicRoles.includes(role),
    ]));
  });
  const [rolePrefs, setRolePrefs] = useState(() => (
    saved.rolePrefs && typeof saved.rolePrefs === 'object' ? saved.rolePrefs : {}
  ));
  const [compactMode, setCompactMode] = useState(() => saved.compactMode === true);
  const [reducedMotion, setReducedMotion] = useState(() => saved.reducedMotion === true);
  const [defaultMiningDatasetId, setDefaultMiningDatasetId] = useState(() => (
    miningDatasets.some((dataset) => dataset.id === saved.defaultMiningDatasetId)
      ? saved.defaultMiningDatasetId
      : miningDatasets[0].id
  ));
  const [showGeologySectors, setShowGeologySectors] = useState(() => saved.showGeologySectors !== false);
  const [showBoreholeMarkers, setShowBoreholeMarkers] = useState(() => saved.showBoreholeMarkers !== false);
  const [defaultGISQuery, setDefaultGISQuery] = useState(() => (
    GIS_QUICK_PROMPTS.includes(saved.defaultGISQuery) ? saved.defaultGISQuery : ''
  ));
  const [environmentalThresholds, setEnvironmentalThresholds] = useState(() => (
    normalizeEnvironmentalThresholds(saved.environmentalThresholds || DEFAULT_ENVIRONMENTAL_THRESHOLDS)
  ));
  const [systemCheckRequest, setSystemCheckRequest] = useState(0);
  const [systemStatus, setSystemStatus] = useState(() => (dataMode === 'php'
    ? { state: 'checking', message: 'Checking API health…', gemini: null }
    : { state: 'demo', message: 'Demo data mode is active.', gemini: null }));

  useEffect(() => {
    if (dataMode !== 'php') return undefined;
    let active = true;
    fetch('/api/health')
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('API unavailable')))
      .then((status) => {
        if (active) setSystemStatus({ state: 'online', message: 'Connected API is responding.', gemini: Boolean(status?.geminiConfigured) });
      })
      .catch(() => {
        if (active) setSystemStatus({ state: 'offline', message: 'Could not reach the connected API.', gemini: null });
      });
    return () => { active = false; };
  }, [systemCheckRequest]);

  const roleAllowedTabs = useMemo(() => settingTabs.filter((tab) => {
    if (['Overview', 'Role Settings', 'Profile', 'Notifications', 'Appearance'].includes(tab.id)) return true;
    if (tab.id === 'Intelligence') return canAccess('gis', 'write') || canAccess('rag', 'write') || canAccess('whatIf', 'read');
    if (tab.id === 'Storage & Data') return canAccess('reports', 'read') || canAccess('ocr', 'write');
    if (tab.id === 'Access') return true;
    if (tab.id === 'System') return canAccess('admin', 'read') || canAccess('reports', 'full');
    return true;
  }), [canAccess]);

  const visibleTabs = useMemo(() => roleAllowedTabs.filter((tab) => (
    `${tab.id} ${tab.id === 'Access' ? 'role permissions routes' : ''}`.toLowerCase().includes(search.trim().toLowerCase())
  )), [roleAllowedTabs, search]);

  // Hydrate the local draft controls after a workspace role switch.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const next = loadWorkspaceSettings(activeWorkMapRoleId).settings;
    let active = true;
    fetchCurrentUserRolePreferences(activeWorkMapRoleId)
      .then((preferences) => { if (active) setRolePrefs(preferences); })
      .catch(() => { if (active) setRolePrefs(next.rolePrefs && typeof next.rolePrefs === 'object' ? next.rolePrefs : {}); });
    setCompactMode(next.compactMode === true);
    setReducedMotion(next.reducedMotion === true);
    setShowGeologySectors(next.showGeologySectors !== false);
    setShowBoreholeMarkers(next.showBoreholeMarkers !== false);
    setDefaultGISQuery(GIS_QUICK_PROMPTS.includes(next.defaultGISQuery) ? next.defaultGISQuery : '');
    setDefaultMiningDatasetId(
      miningDatasets.some((dataset) => dataset.id === next.defaultMiningDatasetId)
        ? next.defaultMiningDatasetId
        : miningDatasets[0].id,
    );
    setEnvironmentalThresholds(normalizeEnvironmentalThresholds(next.environmentalThresholds || DEFAULT_ENVIRONMENTAL_THRESHOLDS));
    const currentTopics = next.notificationTopics && typeof next.notificationTopics === 'object' ? next.notificationTopics : {};
    setNotificationTopics(Object.fromEntries(notificationTopicOptions.map(({ id, roles: topicRoles }) => [
      id,
      typeof currentTopics[id] === 'boolean' ? currentTopics[id] : topicRoles.includes(role),
    ])));
    setActiveTab((prev) => (roleAllowedTabs.some((tab) => tab.id === prev) ? prev : 'Overview'));
    return () => { active = false; };
  }, [activeWorkMapRoleId, role, roleAllowedTabs]);
  /* eslint-enable react-hooks/set-state-in-effect */
  const activeProject = projects.find((project) => project.id === activeProjectId && !project.archived)
    || projects.find((project) => !project.archived)
    || null;
  const profileCompletion = Math.round(([
    profile.name,
    profile.email,
    profile.organization_name,
    profile.phone,
    profile.jobTitle,
    profile.workSite,
  ].filter((value) => String(value || '').trim()).length / 6) * 100);
  const activeProjectCount = projects.filter((project) => !project.archived).length;
  const permissionEntries = Object.entries(rolePermissions[role] || {}).filter(([, value]) => value === true || value === 'read' || value === 'full');
  const accessiblePages = (roleNavItems[role] || []).map((path) => routeLabels[path] || path);
  const moduleAccessLevels = modulePermissions?.roleId === role
    ? modulePermissions.modules
    : getModulePermissions(role);
  const moduleNameByKey = { gis: 'GIS', ocr: 'OCR', rag: 'RAG', reports: 'Reports', whatIf: 'WhatIf', admin: 'Admin' };
  const activeModuleEntries = [
    ['gis', 'GIS'],
    ['ocr', 'OCR'],
    ['rag', 'RAG'],
    ['reports', 'Reports'],
    ['whatIf', 'What-If'],
    ['admin', 'Admin'],
  ].map(([moduleKey, label]) => ({
    moduleKey,
    label,
    level: moduleAccessLevels?.[moduleNameByKey[moduleKey]] || 'none',
    readable: hasPermission(role, moduleKey, 'read'),
  }));

  const localStorageUsage = (() => {
    try {
      let bytes = 0;
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index) || '';
        const value = localStorage.getItem(key) || '';
        bytes += (key.length + value.length) * 2;
      }
      return { bytes, entries: localStorage.length };
    } catch {
      return { bytes: null, entries: null };
    }
  })();

  const saveSection = async (label, patch, options = {}) => {
    setSavedMessage('');
    setErrorMessage('');
    if (options.validateThresholds && ENVIRONMENTAL_PARAMETERS.some(({ id }) => (
      environmentalThresholds[id] === ''
      || !Number.isFinite(Number(environmentalThresholds[id]))
      || Number(environmentalThresholds[id]) < 0
      || Number(environmentalThresholds[id]) > 1_000_000
    ))) {
      setErrorMessage('Enter a non-negative threshold no greater than 1,000,000 for each environmental parameter.');
      return;
    }
    try {
      saveWorkspaceSettings(patch);
      if (options.profile) {
        try {
          await updateDemoUserProfile({ name: profile.name, organization_name: profile.organization_name });
        } catch {
          setSavedMessage('Browser profile details saved. Account name and organization could not sync with the service.');
          setErrorMessage('');
          return;
        }
      }
      if (options.intelligence) window.dispatchEvent(new Event(INTELLIGENCE_SETTINGS_UPDATED_EVENT));
      setSavedMessage(`${label} saved on this device.`);
    } catch (error) {
      setErrorMessage(error.message || 'Could not save these settings in this browser. Check available storage and try again.');
    }
  };

  const saveProfile = () => {
    if (!profile.name.trim()) {
      setErrorMessage('Add your name before saving the profile.');
      return;
    }
    saveSection('Profile', { profile: { ...profile, name: profile.name.trim() } }, { profile: true });
  };

  const changeTheme = (nextTheme) => {
    onThemeChange(nextTheme);
    setSavedMessage(`${nextTheme} mode selected.`);
    setErrorMessage('');
  };

  const handleProfilePhotoChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMessage('Choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 512 * 1024) {
      setErrorMessage('Choose an image smaller than 512 KB so it can be saved in this browser.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfile((current) => ({ ...current, avatarData: reader.result }));
        setSavedMessage('Photo selected. Save the profile to keep it.');
      }
    };
    reader.onerror = () => setErrorMessage('This image could not be opened. Choose another file.');
    reader.readAsDataURL(file);
  };

  const handleRolePreferenceImageChange = (field, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMessage('Choose a JPG, PNG, or WebP image for the company stamp.');
      return;
    }
    if (file.size > (field.maxBytes || 262144)) {
      setErrorMessage('Choose a company stamp image smaller than 256 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRolePrefs((current) => ({ ...current, [field.key]: reader.result }));
        setSavedMessage('Company stamp selected. Save role settings to keep it.');
      }
    };
    reader.onerror = () => setErrorMessage('This company stamp image could not be opened. Choose another file.');
    reader.readAsDataURL(file);
  };

  const handleRoleChange = async (event) => {
    const nextRoleId = toRbacRoleId(event.target.value);
    setSavedMessage('');
    setErrorMessage('');
    try {
      await updateUserRole(nextRoleId);
      setSavedMessage(`Switched to ${roles[nextRoleId]?.label || 'selected'} role in this browser.`);
    } catch (error) {
      setErrorMessage(error.message || 'The local role could not be changed.');
    }
  };

  const exportSettings = () => {
    try {
      const payload = JSON.stringify(loadWorkspaceSettings().settings, null, 2);
      const fileUrl = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = fileUrl;
      link.download = 'carbonexa-settings.json';
      link.click();
      URL.revokeObjectURL(fileUrl);
      setSavedMessage('Settings backup downloaded.');
      setErrorMessage('');
    } catch {
      setErrorMessage('Settings backup could not be created in this browser.');
    }
  };

  const importSettings = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setErrorMessage('Choose a settings backup smaller than 1 MB.');
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      if (!window.confirm('Restore this backup and replace your saved preferences on this browser?')) return;
      restoreWorkspaceSettings(parsed);
      window.location.reload();
    } catch (error) {
      setErrorMessage(error.message || 'This file is not a valid Carbonexa settings backup.');
    }
  };

  const resetSettings = () => {
    if (!window.confirm('Reset display, notification, and GIS preferences? Your profile, projects, documents, and notification records will be kept.')) return;
    try {
      resetWorkspaceSettings();
      window.location.reload();
    } catch {
      setErrorMessage('Preferences could not be reset in this browser.');
    }
  };

  return (
    <div className="workspace-page settings-console">
      <header className="settings-console-hero workspace-photo-hero">
        <div>
          <span className="settings-console-kicker">{(activeRole?.workDistribution || 'WORKSPACE PREFERENCES').toUpperCase()}</span>
          <h1>{WORK_MAP_ROLE_LABELS[activeWorkMapRoleId]?.shortLabel || roles[role]?.shortLabel} Settings</h1>
          <p>Preferences, modules, and permissions configured specifically for {WORK_MAP_ROLE_LABELS[activeWorkMapRoleId]?.label || roles[role]?.label}.</p>
        </div>
        <div className="settings-console-identity">
          <span className="settings-console-avatar">{profile.avatarData ? <img src={profile.avatarData} alt="" /> : profile.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
          <span><strong>{profile.name || 'Carbonexa User'}</strong><small>{WORK_MAP_ROLE_LABELS[activeWorkMapRoleId]?.label || roles[role]?.label}</small></span>
        </div>
      </header>

      {(errorMessage || savedMessage) && (
        <div className={`settings-feedback${errorMessage ? ' is-error' : ''}`} role={errorMessage ? 'alert' : 'status'}>
          {errorMessage ? <ShieldCheck size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}
          <span>{errorMessage || savedMessage}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => { setErrorMessage(''); setSavedMessage(''); }}>×</button>
        </div>
      )}

      <div className="settings-console-layout">
        <aside className="settings-console-sidebar">
          <label className="settings-console-search" htmlFor="settings-search">
            <Search size={16} aria-hidden="true" />
            <input id="settings-search" type="search" placeholder="Find a setting" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <nav aria-label="Settings categories">
            {visibleTabs.map(({ id, icon: Icon }) => (
              <button key={id} type="button" className={activeTab === id ? 'is-active' : ''} aria-current={activeTab === id ? 'page' : undefined} onClick={() => setActiveTab(id)}>
                <Icon size={17} aria-hidden="true" /><span>{id}</span><ChevronRight size={15} aria-hidden="true" />
              </button>
            ))}
            {visibleTabs.length === 0 && <p className="settings-search-empty">No settings match that search.</p>}
          </nav>
        </aside>

        <main className="settings-console-content">
          {activeTab === 'Role Settings' && (() => {
            const schema = ROLE_SETTINGS_SCHEMA[activeWorkMapRoleId] || ROLE_SETTINGS_SCHEMA.mine_manager;
            return (
              <section className="settings-panel">
                <header className="settings-panel-heading">
                  <span className="settings-panel-icon"><ShieldCheck size={19} /></span>
                  <div>
                    <span className="settings-console-kicker">{(WORK_MAP_ROLE_LABELS[activeWorkMapRoleId]?.shortLabel || 'ROLE').toUpperCase()} PREFERENCES</span>
                    <h2>{schema.title}</h2>
                    <p>{schema.description}</p>
                  </div>
                </header>
                <label className="settings-role-picker">
                  <span>Active workspace role</span>
                  <RoleSelect
                    value={activeWorkMapRoleId}
                    onChange={handleRoleChange}
                    ariaLabel="Choose workspace role for settings"
                  />
                  <small>Changing this role updates the local demo session and its permission preview.</small>
                </label>
                <div className="settings-form-grid">
                  {schema.fields.map((field) => {
                    const currentValue = rolePrefs[field.key] ?? field.defaultValue;
                    if (field.type === 'checkbox') {
                      return (
                        <div key={field.key} className="settings-role-field-full">
                          <ToggleRow
                            id={`pref-${activeWorkMapRoleId}-${field.key}`}
                            title={field.label}
                            description={field.description || 'Saved independently for this role.'}
                            checked={Boolean(currentValue)}
                            onChange={(checked) => setRolePrefs((p) => ({ ...p, [field.key]: checked }))}
                          />
                        </div>
                      );
                    }
                    if (field.type === 'select') {
                      return (
                        <label key={field.key}>
                          <span>{field.label}</span>
                          <select
                            value={currentValue}
                            onChange={(e) => setRolePrefs((p) => ({ ...p, [field.key]: e.target.value }))}
                          >
                            {field.options.map((opt) => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </label>
                      );
                    }
                    if (field.type === 'textarea') {
                      return (
                        <label className="settings-role-field-full" key={field.key}>
                          <span>{field.label}</span>
                          <textarea
                            rows={field.rows || 4}
                            value={currentValue}
                            placeholder={field.placeholder || ''}
                            onChange={(event) => setRolePrefs((p) => ({ ...p, [field.key]: event.target.value }))}
                          />
                          {field.description && <small>{field.description}</small>}
                        </label>
                      );
                    }
                    if (field.type === 'multi-select') {
                      const selectedValues = Array.isArray(currentValue) ? currentValue : [];
                      return (
                        <label key={field.key}>
                          <span>{field.label}</span>
                          <select
                            multiple
                            value={selectedValues}
                            onChange={(event) => setRolePrefs((p) => ({
                              ...p,
                              [field.key]: Array.from(event.target.selectedOptions, (option) => option.value),
                            }))}
                          >
                            {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                          </select>
                          {field.description && <small>{field.description}</small>}
                        </label>
                      );
                    }
                    if (field.type === 'image') {
                      return (
                        <div className="settings-role-image-field" key={field.key}>
                          <strong>{field.label}</strong>
                          {currentValue && <img src={currentValue} alt="Company stamp preview" />}
                          <label className="settings-button secondary" htmlFor={`role-pref-${activeWorkMapRoleId}-${field.key}`}>Choose image</label>
                          <input
                            id={`role-pref-${activeWorkMapRoleId}-${field.key}`}
                            type="file"
                            accept={field.accept || 'image/png,image/jpeg,image/webp'}
                            onChange={(event) => handleRolePreferenceImageChange(field, event)}
                          />
                          {currentValue && <button type="button" className="settings-button secondary" onClick={() => setRolePrefs((p) => ({ ...p, [field.key]: '' }))}>Remove image</button>}
                          {field.description && <small>{field.description}</small>}
                        </div>
                      );
                    }
                    return (
                      <label key={field.key}>
                        <span>{field.label}</span>
                        <input
                          type={field.type}
                          step={field.step}
                          min={field.min}
                          max={field.max}
                          value={currentValue}
                          placeholder={field.placeholder || ''}
                          onChange={(event) => setRolePrefs((p) => ({ ...p, [field.key]: field.type === 'number' && event.target.value !== '' ? Number(event.target.value) : event.target.value }))}
                        />
                        {field.description && <small>{field.description}</small>}
                      </label>
                    );
                  })}
                </div>
                <footer className="settings-panel-footer">
                  <span>Role preferences are saved locally. PDF stamping, team notifications, and server-side enforcement need connected services.</span>
                  <button
                    type="button"
                    className="settings-button primary"
                    onClick={async () => {
                      try {
                        await saveCurrentUserRolePreferences(activeWorkMapRoleId, rolePrefs);
                        setErrorMessage('');
                        setSavedMessage(`Saved ${WORK_MAP_ROLE_LABELS[activeWorkMapRoleId]?.shortLabel || 'role'} settings on this device.`);
                      } catch (error) {
                        setErrorMessage(error.message || 'Role settings could not be saved in this browser.');
                        setSavedMessage('');
                      }
                    }}
                  >
                    Save role settings
                  </button>
                </footer>
              </section>
            );
          })()}
          {activeTab === 'Overview' && (
            <section className="settings-panel">
              <header className="settings-panel-heading"><span className="settings-panel-icon"><Settings2 size={19} /></span><div><span className="settings-console-kicker">{(WORK_MAP_ROLE_LABELS[activeWorkMapRoleId]?.shortLabel || 'ROLE').toUpperCase()} OVERVIEW</span><h2>{WORK_MAP_ROLE_LABELS[activeWorkMapRoleId]?.label || roles[role]?.label} preferences</h2><p>{activeFunctions.length} role-specific functions enabled · {roleAllowedTabs.length} settings sections available for this role.</p></div></header>
              <div className="settings-summary-grid">
                <article><UserRound size={18} /><span><small>Profile complete</small><strong>{profileCompletion}%</strong></span></article>
                <article><Bell size={18} /><span><small>Topics followed</small><strong>{Object.values(notificationTopics).filter(Boolean).length} of {notificationTopicOptions.length}</strong></span></article>
                <article><Database size={18} /><span><small>Saved projects</small><strong>{activeProjectCount}</strong></span></article>
                <article><MapPinned size={18} /><span><small>Default dataset</small><strong>{miningDatasets.find((dataset) => dataset.id === defaultMiningDatasetId)?.name || 'Not selected'}</strong></span></article>
              </div>
              <section className="settings-card" style={{ marginTop: 16 }}>
                <div className="settings-card-heading">
                  <h3>{WORK_MAP_ROLE_LABELS[activeWorkMapRoleId]?.shortLabel || roles[role]?.shortLabel} workspace configuration</h3>
                  <p>Measurement units, enabled functions, and module access assigned to this role.</p>
                </div>
                <div className="settings-summary-grid">
                  {activeWorkMapRoleId === 'geologist' && (
                    <>
                      <article><span><small>Core log units</small><strong>m, RQD %</strong></span></article>
                      <article><span><small>Reserve units</small><strong>ha, m, t/m³, Mt</strong></span></article>
                      <article><span><small>QA/QC tolerance</small><strong>±10% CRM / Dup</strong></span></article>
                      <article><span><small>Compliance code</small><strong>JORC Table 1</strong></span></article>
                    </>
                  )}
                  {activeWorkMapRoleId === 'mine_surveyor_drone_operator' && (
                    <>
                      <article><span><small>Coordinate units</small><strong>m (E, N, RL)</strong></span></article>
                      <article><span><small>Drone GSD unit</small><strong>cm/px</strong></span></article>
                      <article><span><small>Stockpile units</small><strong>m³, t/m³, t</strong></span></article>
                      <article><span><small>GCP RMSE limit</small><strong>≤ 3.0 cm (RTK/PPK)</strong></span></article>
                    </>
                  )}
                  {activeWorkMapRoleId === 'metallurgist' && (
                    <>
                      <article><span><small>Recovery unit</small><strong>% Recovery</strong></span></article>
                      <article><span><small>Throughput unit</small><strong>t/h</strong></span></article>
                      <article><span><small>Assay grading</small><strong>% / g/t</strong></span></article>
                      <article><span><small>Mass balance</small><strong>Feed vs. Tails</strong></span></article>
                    </>
                  )}
                  {activeWorkMapRoleId === 'environmental_manager' && (
                    <>
                      <article><span><small>Air quality</small><strong>PM10 / PM2.5 (µg/m³)</strong></span></article>
                      <article><span><small>Noise limit</small><strong>≤ 75 dB</strong></span></article>
                      <article><span><small>Water pH range</small><strong>6.5 – 8.5 pH</strong></span></article>
                      <article><span><small>TSS limit</small><strong>mg/L</strong></span></article>
                    </>
                  )}
                  {activeWorkMapRoleId === 'mechanical_electrical_engineer' && (
                    <>
                      <article><span><small>Electrical</small><strong>kW, V</strong></span></article>
                      <article><span><small>Hydraulics</small><strong>bar</strong></span></article>
                      <article><span><small>Bearing temp</small><strong>≤ 85 °C</strong></span></article>
                      <article><span><small>Downtime</small><strong>min</strong></span></article>
                    </>
                  )}
                  {!['geologist', 'mine_surveyor_drone_operator', 'metallurgist', 'environmental_manager', 'mechanical_electrical_engineer'].includes(activeWorkMapRoleId) && (
                    <>
                      <article><span><small>Department</small><strong>{activeRole?.workDistribution || 'Operations'}</strong></span></article>
                      <article><span><small>Active functions</small><strong>{activeFunctions.length} enabled</strong></span></article>
                      <article><span><small>GIS access</small><strong>{activeRole?.permissions?.gis || 'none'}</strong></span></article>
                      <article><span><small>Reports access</small><strong>{activeRole?.permissions?.reports || 'none'}</strong></span></article>
                    </>
                  )}
                </div>
              </section>
              <div className="settings-overview-project">
                <span className="settings-panel-icon"><MapPinned size={18} /></span>
                <div><small>Active workspace project</small><strong>{activeProject?.name || 'No active project selected'}</strong><p>{activeProject ? `${activeProject.site} · ${activeProject.commodity}` : 'Choose a project from the header to scope project tools.'}</p></div>
              </div>
            </section>
          )}

          {activeTab === 'Profile' && (
            <section className="settings-panel">
              <header className="settings-panel-heading"><span className="settings-panel-icon"><UserRound size={19} /></span><div><span className="settings-console-kicker">YOUR DETAILS</span><h2>Profile</h2><p>Name and organization update your signed-in account. The other details are kept on this browser.</p></div></header>
              <div className="settings-profile-photo-row">
                <span className="settings-console-avatar large">{profile.avatarData ? <img src={profile.avatarData} alt="Profile preview" /> : profile.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
                <div><strong>Profile photo</strong><p>JPG, PNG, or WebP · up to 512 KB</p><label className="settings-button secondary" htmlFor="settings-profile-photo">Choose photo</label><input id="settings-profile-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleProfilePhotoChange} /></div>
              </div>
              <div className="settings-form-grid">
                <label>Full name<input value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} autoComplete="name" /></label>
                <label>Email address<input value={profile.email} readOnly aria-readonly="true" autoComplete="email" /><small>Email changes are managed by the account service.</small></label>
                <label>Organization<input value={profile.organization_name} onChange={(event) => setProfile((current) => ({ ...current, organization_name: event.target.value }))} autoComplete="organization" /></label>
                <label>Phone<input type="tel" value={profile.phone || ''} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} autoComplete="tel" /></label>
                <label>Job title<input value={profile.jobTitle || ''} onChange={(event) => setProfile((current) => ({ ...current, jobTitle: event.target.value }))} /></label>
                <label>Primary site<input value={profile.workSite || ''} onChange={(event) => setProfile((current) => ({ ...current, workSite: event.target.value }))} /></label>
              </div>
              <footer className="settings-panel-footer"><span>Personal details are saved to your account where supported; phone, title, site, and photo stay in this browser.</span><button className="settings-button primary" type="button" onClick={saveProfile}>Save profile</button></footer>
            </section>
          )}

          {activeTab === 'Notifications' && (
            <section className="settings-panel">
              <header className="settings-panel-heading"><span className="settings-panel-icon"><Bell size={19} /></span><div><span className="settings-console-kicker">IN-APP FILTERS</span><h2>Notification topics</h2><p>Choose which categories appear in the notification center and unread badge.</p></div></header>
              <div className="settings-topic-list">
                {notificationTopicOptions.map(({ id, label, description }) => (
                  <ToggleRow key={id} id={`notification-topic-${id}`} checked={notificationTopics[id]} onChange={(checked) => setNotificationTopics((current) => ({ ...current, [id]: checked }))} title={label} description={description} />
                ))}
              </div>
              <div className="settings-inline-note"><Bell size={16} /><p>These preferences filter notifications stored in this app. Email, SMS, and operating-system push delivery are not configured.</p></div>
              <footer className="settings-panel-footer"><span>Muted notifications remain saved and can reappear when you follow the topic again.</span><button className="settings-button primary" type="button" onClick={() => saveSection('Notification preferences', { notificationTopics })}>Save preferences</button></footer>
            </section>
          )}

          {activeTab === 'Appearance' && (
            <section className="settings-panel">
              <header className="settings-panel-heading"><span className="settings-panel-icon"><Sun size={19} /></span><div><span className="settings-console-kicker">DISPLAY</span><h2>Appearance</h2><p>Set the app theme and tune display density and motion.</p></div></header>
              <fieldset className="settings-theme-picker"><legend>Color theme</legend><div>
                <button type="button" className={theme === 'Light' ? 'is-selected' : ''} aria-pressed={theme === 'Light'} onClick={() => changeTheme('Light')}><Sun size={19} /><strong>Light</strong><small>Bright surfaces and dark text</small></button>
                <button type="button" className={theme === 'Dark' ? 'is-selected' : ''} aria-pressed={theme === 'Dark'} onClick={() => changeTheme('Dark')}><Moon size={19} /><strong>Dark</strong><small>Low-light workspace colors</small></button>
              </div></fieldset>
              <div className="settings-topic-list settings-appearance-options">
                <ToggleRow id="settings-compact-mode" checked={compactMode} onChange={setCompactMode} title="Compact layout" description="Reduce page padding and card spacing across the workspace." />
                <ToggleRow id="settings-reduced-motion" checked={reducedMotion} onChange={setReducedMotion} title="Reduce motion" description="Limit interface transitions and animation for a calmer display." />
              </div>
              <footer className="settings-panel-footer"><span>Theme changes apply immediately. Layout preferences apply after saving.</span><button className="settings-button primary" type="button" onClick={() => saveSection('Appearance', { theme, compactMode, reducedMotion })}>Save display preferences</button></footer>
            </section>
          )}

          {activeTab === 'Intelligence' && (
            <section className="settings-panel">
              <header className="settings-panel-heading"><span className="settings-panel-icon"><MapPinned size={19} /></span><div><span className="settings-console-kicker">GIS DEFAULTS</span><h2>Intelligence</h2><p>Choose the starting dataset, map layers, and environmental alert thresholds used by Intelligence.</p></div></header>
              <div className="settings-form-grid settings-intelligence-grid">
                <label>Default mining dataset<select value={defaultMiningDatasetId} onChange={(event) => setDefaultMiningDatasetId(event.target.value)}>{miningDatasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}</select></label>
                <label>Default GIS query<select value={defaultGISQuery} onChange={(event) => setDefaultGISQuery(event.target.value)}><option value="">No default query</option>{GIS_QUICK_PROMPTS.map((prompt) => <option key={prompt} value={prompt}>{prompt}</option>)}</select></label>
              </div>
              <div className="settings-topic-list">
                <ToggleRow id="settings-geology-sectors" checked={showGeologySectors} onChange={setShowGeologySectors} title="Show geological sectors" description="Display sector boundaries when the Intelligence map opens." />
                <ToggleRow id="settings-borehole-markers" checked={showBoreholeMarkers} onChange={setShowBoreholeMarkers} title="Show borehole locations" description="Display borehole markers when the Intelligence map opens." />
              </div>
              <section className="settings-thresholds"><div><h3>Environmental alert thresholds</h3><p>Thresholds are used by the local environmental monitoring views.</p></div><div className="settings-threshold-grid">
                {ENVIRONMENTAL_PARAMETERS.map(({ id, label, unit }) => (
                  <label key={id}>{label}<span><input type="number" min="0" max="1000000" step="any" value={environmentalThresholds[id]} onChange={(event) => setEnvironmentalThresholds((current) => ({ ...current, [id]: event.target.value }))} /><small>{unit}</small></span></label>
                ))}
              </div></section>
              <footer className="settings-panel-footer"><span>Settings apply to the GIS and environmental views in this workspace.</span><button className="settings-button primary" type="button" onClick={() => saveSection('Intelligence preferences', { defaultMiningDatasetId, showGeologySectors, showBoreholeMarkers, defaultGISQuery, environmentalThresholds: normalizeEnvironmentalThresholds(environmentalThresholds) }, { validateThresholds: true, intelligence: true })}>Save Intelligence preferences</button></footer>
            </section>
          )}

          {activeTab === 'Storage & Data' && (
            <section className="settings-panel">
              <header className="settings-panel-heading"><span className="settings-panel-icon"><Database size={19} /></span><div><span className="settings-console-kicker">THIS BROWSER</span><h2>Storage & data</h2><p>Review browser storage and move your saved preferences between devices.</p></div></header>
              <div className="settings-storage-summary"><Database size={20} /><div><small>Approximate site storage</small><strong>{formatBytes(localStorageUsage.bytes)}</strong></div><span>{localStorageUsage.entries === null ? 'Unavailable' : `${localStorageUsage.entries} saved entries`}</span></div>
              <div className="settings-data-actions">
                <article><span className="settings-panel-icon"><Download size={18} /></span><div><h3>Export settings</h3><p>Download a JSON backup of your saved profile and workspace preferences.</p><button className="settings-button secondary" type="button" onClick={exportSettings}><Download size={15} />Download backup</button></div></article>
                <article><span className="settings-panel-icon"><FileUp size={18} /></span><div><h3>Restore settings</h3><p>Load a Carbonexa backup and replace the saved preference set on this browser.</p><button className="settings-button secondary" type="button" onClick={() => importInputRef.current?.click()}><FileUp size={15} />Choose backup</button><input ref={importInputRef} type="file" accept="application/json,.json" onChange={importSettings} /></div></article>
              </div>
              <div className="settings-danger-zone"><div><h3>Reset preferences</h3><p>Clear saved settings and return display, notification, and GIS preferences to their defaults. Project and document data are kept.</p></div><button className="settings-button danger" type="button" onClick={resetSettings}><RotateCcw size={15} />Reset settings</button></div>
            </section>
          )}

          {activeTab === 'Access' && (
            <section className="settings-panel">
              <header className="settings-panel-heading"><span className="settings-panel-icon"><ShieldCheck size={19} /></span><div><span className="settings-console-kicker">ROLE ACCESS</span><h2>Access for this role</h2><p>These capabilities come from the active workspace role and are enforced by the app’s route and action checks.</p></div></header>
              <div className="settings-access-role"><span className="settings-panel-icon"><UserRound size={19} /></span><div><small>Active demo role</small><strong>{WORK_MAP_ROLE_LABELS[activeWorkMapRoleId]?.label || roles[role]?.label}</strong></div><span className="settings-readonly-badge">Local session</span></div>
              <section className="settings-access-list"><h3>Module permissions</h3><div>{activeModuleEntries.map(({ moduleKey, label, level }) => (
                <article key={moduleKey}><span className={`settings-access-check${level === 'none' ? ' is-none' : ''}`}>{level === 'none' ? <X size={14} /> : <Check size={15} />}</span><span><strong>{label}</strong><small>{level || 'none'} access</small></span></article>
              ))}</div></section>
              <section className="settings-access-list"><h3>Active role functions</h3><div className="settings-route-list">{activeFunctions.map((fnName) => <span key={fnName}>{fnName}</span>)}</div></section>
              <section className="settings-access-list"><h3>Available capabilities</h3><div>{permissionEntries.map(([key, value]) => (
                <article key={key}><span className="settings-access-check"><Check size={15} /></span><span><strong>{roleFeatureLabels[key] || key}</strong>{key === 'viewExecutiveKPIs' && <small>{value === 'full' ? 'Full dashboard access' : 'Read access'}</small>}</span></article>
              ))}</div></section>
              <section className="settings-access-list"><h3>Pages available to this role</h3><div className="settings-route-list">{accessiblePages.map((label) => <span key={label}>{label}</span>)}</div></section>
              <p className="settings-inline-note"><ShieldCheck size={16} />This matrix only controls the demo UI. Server-side permissions and protected API authorization require the backend integration.</p>
            </section>
          )}

          {activeTab === 'System' && (
            <section className="settings-panel">
              <header className="settings-panel-heading"><span className="settings-panel-icon"><Activity size={19} /></span><div><span className="settings-console-kicker">SERVICE STATUS</span><h2>System</h2><p>See which data mode is active and whether the configured API is responding.</p></div><button className="settings-button secondary" type="button" disabled={dataMode !== 'php'} onClick={() => { setSystemStatus({ state: 'checking', message: 'Checking API health…', gemini: null }); setSystemCheckRequest((current) => current + 1); }}>Refresh status</button></header>
              <div className="settings-system-grid">
                <article><span className="settings-panel-icon"><Database size={17} /></span><div><small>Data mode</small><strong>{dataMode === 'php' ? 'Connected backend' : 'Demo data'}</strong><p>{dataMode === 'php' ? 'Project data uses the configured API.' : 'Workspace pages use local sample data.'}</p></div><span className={`settings-status-pill ${dataMode === 'php' ? 'online' : 'demo'}`}>{dataMode === 'php' ? 'Backend' : 'Demo'}</span></article>
                <article><span className="settings-panel-icon"><Globe2 size={17} /></span><div><small>API health</small><strong>{systemStatus.state === 'online' ? 'Available' : systemStatus.state === 'checking' ? 'Checking' : systemStatus.state === 'demo' ? 'Not enabled' : 'Unavailable'}</strong><p>{systemStatus.message}</p></div><span className={`settings-status-pill ${systemStatus.state}`}>{systemStatus.state}</span></article>
                <article><span className="settings-panel-icon"><Activity size={17} /></span><div><small>AI service status</small><strong>{systemStatus.gemini === true ? 'Configured' : systemStatus.gemini === false ? 'Not configured' : 'Not reported'}</strong><p>{systemStatus.state === 'online' ? 'Reported by the connected API.' : 'Available only when the API is connected.'}</p></div></article>
              </div>
              <p className="settings-inline-note"><ShieldCheck size={16} />API credentials are managed by the backend and are not stored or shown here.</p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export default Settings;
