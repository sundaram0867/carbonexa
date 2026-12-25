import { useEffect, useState } from 'react';
import {
  getRoleFunctionAuditLog,
  getRoleFunctionState,
  ROLE_FUNCTION_STATE_CHANGED_EVENT,
} from '../../services/roleFunctionRegistry';

export const useRoleHubSnapshot = () => {
  const [snapshot, setSnapshot] = useState(() => ({
    state: getRoleFunctionState(),
    auditLog: getRoleFunctionAuditLog(),
  }));

  useEffect(() => {
    const refresh = () => {
      setSnapshot({
        state: getRoleFunctionState(),
        auditLog: getRoleFunctionAuditLog(),
      });
    };
    window.addEventListener(ROLE_FUNCTION_STATE_CHANGED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ROLE_FUNCTION_STATE_CHANGED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return snapshot;
};

export const formatTimestamp = (iso) => {
  if (!iso) return 'Just now';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return String(iso);
  return parsed.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const usePersistedState = (storageKey, initialValue) => {
  const [value, setValue] = useState(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      // Ignore storage quota or private-mode failures.
    }
  }, [storageKey, value]);

  return [value, setValue];
};

export const downloadTextFile = (filename, content, mimeType = 'text/csv;charset=utf-8') => {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
};
