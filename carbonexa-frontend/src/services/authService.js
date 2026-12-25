import { normalizeRole, setActiveRole } from './rbac';
import { dataMode, requestJson } from './api';

const authStorageKey = 'carbonexa-demo-auth';
export const authStateChangedEvent = 'carbonexa-auth-state-changed';
let apiSessionAvailable = false;

const demoUser = {
  email: 'prathamesh08rt@gmail.com',
  password: '123456789',
  name: 'Prathamesh Tripathi',
  role: 'operational_manager',
  organization_name: 'Carbonexa Mining Group',
};

const readSession = (storage) => {
  try {
    const savedSession = storage.getItem(authStorageKey);
    if (!savedSession) return null;

    const session = JSON.parse(savedSession);
    return session?.email === demoUser.email
      ? {
        email: demoUser.email,
        name: session.name || demoUser.name,
        role: normalizeRole(session.role),
        organization_name: session.organization_name || demoUser.organization_name,
      }
      : null;
  } catch {
    return null;
  }
};

const clearStoredSession = () => {
  try {
    window.sessionStorage.removeItem(authStorageKey);
  } catch {
    // Continue clearing the other storage type if this one is unavailable.
  }
  try {
    window.localStorage.removeItem(authStorageKey);
  } catch {
    // The next sign-in attempt will report if browser storage is unavailable.
  }
  try {
    window.localStorage.removeItem('carbonexa_active_role');
  } catch {
    // Ignore storage removal errors.
  }
};

export const getAuthenticatedUser = () => {
  try {
    return readSession(window.sessionStorage) || readSession(window.localStorage);
  } catch {
    return null;
  }
};

export const signInDemoUser = async (email, password, remember = false, profile = {}) => {
  const isValidUser = email.trim().toLowerCase() === demoUser.email
    && password === demoUser.password;
  if (!isValidUser) return false;

  const requestedRole = profile?.role ? normalizeRole(profile.role) : null;

  let serverUser = null;
  try {
    const response = await requestJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        name: profile.name || demoUser.name,
        organization_name: profile.organization_name || demoUser.organization_name,
      }),
    });
    serverUser = response.user;
    apiSessionAvailable = true;
  } catch (error) {
    apiSessionAvailable = false;
    if (dataMode === 'php' || [400, 401, 403].includes(error.status)) throw error;
  }

  clearStoredSession();
  const storage = remember ? window.localStorage : window.sessionStorage;
  const signedInUser = {
    email: demoUser.email,
    name: serverUser?.name || (typeof profile.name === 'string' && profile.name.trim() ? profile.name.trim() : demoUser.name),
    // TODO: BACKEND INTEGRATION - persist onboarding roleId in the user record and return it from POST /api/auth/register.
    role: requestedRole || normalizeRole(serverUser?.role || demoUser.role),
    organization_name: serverUser?.organization_name || (typeof profile.organization_name === 'string' && profile.organization_name.trim()
      ? profile.organization_name.trim()
      : demoUser.organization_name),
  };
  storage.setItem(authStorageKey, JSON.stringify(signedInUser));
  setActiveRole(signedInUser.role);
  window.dispatchEvent(new Event(authStateChangedEvent));
  return true;
};

export const updateDemoUserRole = async (role) => {
  const user = getAuthenticatedUser();
  if (!user) return false;
  const remember = Boolean(window.localStorage.getItem(authStorageKey));
  const storage = remember ? window.localStorage : window.sessionStorage;
  clearStoredSession();
  storage.setItem(authStorageKey, JSON.stringify({ ...user, role: normalizeRole(role) }));
  setActiveRole(normalizeRole(role));
  window.dispatchEvent(new Event(authStateChangedEvent));
  return true;
};

export const updateDemoUserProfile = async ({ name, organization_name }) => {
  const user = getAuthenticatedUser();
  if (!user) return false;
  if (apiSessionAvailable || dataMode === 'php') {
    await requestJson('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name, organization_name }),
    });
    apiSessionAvailable = true;
  }
  const updatedUser = {
    ...user,
    name: typeof name === 'string' && name.trim() ? name.trim() : user.name,
    organization_name: typeof organization_name === 'string' && organization_name.trim()
      ? organization_name.trim()
      : user.organization_name,
  };
  const remember = Boolean(window.localStorage.getItem(authStorageKey));
  const storage = remember ? window.localStorage : window.sessionStorage;
  clearStoredSession();
  storage.setItem(authStorageKey, JSON.stringify(updatedUser));
  window.dispatchEvent(new Event(authStateChangedEvent));
  return true;
};

export const signOutDemoUser = async () => {
  if (apiSessionAvailable || dataMode === 'php') {
    await requestJson('/auth/logout', { method: 'POST' });
    apiSessionAvailable = false;
  }
  clearStoredSession();
  window.dispatchEvent(new Event(authStateChangedEvent));
};
