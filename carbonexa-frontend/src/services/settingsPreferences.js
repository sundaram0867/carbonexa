export const SETTINGS_STORAGE_KEY = 'carbonexa-settings';
export const SETTINGS_UPDATED_EVENT = 'carbonexa-settings-updated';

const getRoleSettingsStorageKey = (roleId) => {
  try {
    const activeRole = roleId || localStorage.getItem('carbonexa_active_role') || localStorage.getItem('carbonexa-active-role') || 'default';
    return `${SETTINGS_STORAGE_KEY}-${activeRole}`;
  } catch {
    return SETTINGS_STORAGE_KEY;
  }
};

const retiredSettingKeys = [
  'twoFA',
  'emailAlerts',
  'smsAlerts',
  'pushAlerts',
  'weeklyDigest',
  'digestTime',
  'quietHoursEnabled',
  'quietHoursStart',
  'quietHoursEnd',
  'sessionTimeout',
  'aiModel',
  'autoSummaries',
  'includeArchivedData',
  'autoArchive',
  'retentionPeriod',
  'language',
  'dateFormat',
  'teamMembers',
];

const withoutRetiredSettings = (settings) => {
  const cleaned = { ...settings };
  retiredSettingKeys.forEach((key) => delete cleaned[key]);
  return cleaned;
};

export function loadWorkspaceSettings(roleId) {
  try {
    const raw = localStorage.getItem(getRoleSettingsStorageKey(roleId));
    if (!raw) return { settings: {}, error: '' };
    const settings = JSON.parse(raw);
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
      throw new Error('Invalid settings format.');
    }
    return { settings: withoutRetiredSettings(settings), error: '' };
  } catch {
    return { settings: {}, error: 'Saved preferences could not be read. Save or restore a settings backup to recover.' };
  }
}

export function saveWorkspaceSettings(patch, roleId) {
  const { settings } = loadWorkspaceSettings(roleId);
  const nextSettings = withoutRetiredSettings({ ...settings, ...patch });
  localStorage.setItem(getRoleSettingsStorageKey(roleId), JSON.stringify(nextSettings));
  window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
  return nextSettings;
}

export function restoreWorkspaceSettings(settings, roleId) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new Error('The selected file does not contain a settings object.');
  }
  const nextSettings = withoutRetiredSettings(settings);
  localStorage.setItem(getRoleSettingsStorageKey(roleId), JSON.stringify(nextSettings));
  window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
  return nextSettings;
}

export function resetWorkspaceSettings(roleId) {
  const { settings } = loadWorkspaceSettings(roleId);
  const key = getRoleSettingsStorageKey(roleId);
  if (settings.profile) {
    localStorage.setItem(key, JSON.stringify({ profile: settings.profile }));
  } else {
    localStorage.removeItem(key);
  }
  window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
}

const notificationTopicForCategory = (category = '') => {
  const normalized = category.toLowerCase();
  if (normalized.includes('environment') || normalized.includes('water') || normalized.includes('emission')) return 'environment';
  if (normalized.includes('safety') || normalized.includes('incident') || normalized.includes('hazard')) return 'safety';
  if (normalized.includes('production') || normalized.includes('shift') || normalized.includes('equipment')) return 'production';
  if (normalized.includes('engineering') || normalized.includes('mine design') || normalized.includes('schedule')) return 'engineering';
  if (normalized.includes('geolog') || normalized.includes('survey') || normalized.includes('borehole')) return 'geology';
  if (normalized.includes('compliance') || normalized.includes('regulatory') || normalized.includes('deadline')) return 'compliance';
  return 'system';
};

export function filterSubscribedNotifications(notifications, settings = loadWorkspaceSettings().settings) {
  const topics = settings.notificationTopics;
  if (!topics || typeof topics !== 'object' || Array.isArray(topics)) return notifications;
  return notifications.filter((notification) => {
    const category = notification.category || ({ alert: 'Environmental', success: 'Reports', info: 'System' }[notification.type]);
    const topic = notificationTopicForCategory(category);
    return typeof topics[topic] !== 'boolean' || topics[topic];
  });
}
