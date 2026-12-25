import { updateDemoUserRole } from './authService';
import { getModulePermissions, normalizeRole } from './rbac';
import { toWorkMapRoleId } from '../hooks/useActiveRole';
import { loadWorkspaceSettings, saveWorkspaceSettings } from './settingsPreferences';

const preferenceStorageRoleId = (roleId) => toWorkMapRoleId(roleId) || normalizeRole(roleId);

export async function fetchCurrentUserPermissions(roleId) {
  const normalizedRoleId = normalizeRole(roleId);
  // TODO: BACKEND INTEGRATION - load the signed-in user's module permissions from GET /api/users/me/permissions.
  return Promise.resolve({ roleId: normalizedRoleId, modules: { ...getModulePermissions(normalizedRoleId) } });
}

export async function updateUserRole(roleId) {
  const normalizedRoleId = normalizeRole(roleId);
  // TODO: BACKEND INTEGRATION - persist the selected role with POST /api/users/me/role and validate it server-side.
  const updated = await updateDemoUserRole(normalizedRoleId);
  if (!updated) throw new Error('Sign in before changing the demo role.');
  const permissions = await fetchCurrentUserPermissions(normalizedRoleId);
  return { roleId: normalizedRoleId, permissions };
}

export async function fetchCurrentUserRolePreferences(roleId) {
  const localRoleId = preferenceStorageRoleId(roleId);
  // TODO: BACKEND INTEGRATION - load role-specific preferences from GET /api/users/me/role-preferences?roleId={roleId}.
  return Promise.resolve(loadWorkspaceSettings(localRoleId).settings.rolePrefs || {});
}

export async function saveCurrentUserRolePreferences(roleId, preferences) {
  const localRoleId = preferenceStorageRoleId(roleId);
  // TODO: BACKEND INTEGRATION - persist role-specific preferences through PUT /api/users/me/role-preferences.
  const settings = saveWorkspaceSettings({ rolePrefs: preferences }, localRoleId);
  return Promise.resolve(settings.rolePrefs || {});
}
