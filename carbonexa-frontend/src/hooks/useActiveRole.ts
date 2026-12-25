import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ROLE_WORK_MAP,
  type ModuleKey,
  type PermissionLevel,
  type RoleWorkMapEntry,
} from '../config/roleWorkMap';

export type RoleId = keyof typeof ROLE_WORK_MAP;
export type RoleDefinition = RoleWorkMapEntry;
export type ActiveRole = RoleWorkMapEntry & { id: RoleId };

export interface RoleWorkMapLabel {
  label: string;
  shortLabel: string;
}

export interface RoleWorkMapGroup {
  category: string;
  roleIds: RoleId[];
}

export interface UseActiveRoleResult {
  roleId: RoleId;
  activeRole: ActiveRole;
  activeFunctions: string[];
  switchRole: (newRoleId: string) => boolean;
  canAccess: (moduleKey: ModuleKey, requiredLevel?: PermissionLevel) => boolean;
  hasFunction: (functionName: string) => boolean;
}

const ACTIVE_ROLE_STORAGE_KEY = 'carbonexa_active_role';
const LEGACY_ACTIVE_ROLE_STORAGE_KEY = 'carbonexa-active-role';
export const ACTIVE_ROLE_CHANGED_EVENT = 'carbonexa-workmap-role-changed';
const LEGACY_ACTIVE_ROLE_CHANGED_EVENT = 'carbonexa-active-role-changed';

export const WORK_MAP_ROLE_LABELS: Record<RoleId, RoleWorkMapLabel> = {
  general_manager: { label: 'General Manager / Project Director', shortLabel: 'General Manager' },
  mine_manager: { label: 'Mine Manager / Site Manager', shortLabel: 'Mine Manager' },
  geologist: { label: 'Geologist', shortLabel: 'Geologist' },
  mine_surveyor_drone_operator: { label: 'Mine Surveyor / Drone Operator', shortLabel: 'Mine Surveyor' },
  mining_engineer: { label: 'Mining Engineer', shortLabel: 'Engineer' },
  drill_and_blast_engineer: { label: 'Drill & Blast Engineer', shortLabel: 'Drill & Blast' },
  geotechnical_engineer: { label: 'Geotechnical Engineer', shortLabel: 'Geotechnical' },
  metallurgist: { label: 'Metallurgist / Mineral Processing Engineer', shortLabel: 'Metallurgy' },
  mechanical_electrical_engineer: { label: 'Mechanical & Electrical Engineer', shortLabel: 'M&E Engineer' },
  health_safety_manager: { label: 'Health & Safety Manager / Officer', shortLabel: 'Health & Safety' },
  environmental_manager: { label: 'Environmental Manager / Specialist', shortLabel: 'Environment' },
  heavy_equipment_operator: { label: 'Heavy Equipment Operator', shortLabel: 'Equipment Operator' },
  blaster_driller: { label: 'Blaster / Driller', shortLabel: 'Blaster / Driller' },
  underground_miner_supervisor: { label: 'Underground Miner / Mine Supervisor', shortLabel: 'Underground' },
};

export const ROLE_WORK_MAP_TO_RBAC: Record<RoleId, string> = {
  general_manager: 'general_manager',
  mine_manager: 'mine_manager',
  geologist: 'geologist',
  mine_surveyor_drone_operator: 'mine_surveyor_drone_operator',
  mining_engineer: 'mining_engineer',
  drill_and_blast_engineer: 'drill_and_blast_engineer',
  geotechnical_engineer: 'geotechnical_engineer',
  metallurgist: 'metallurgist',
  mechanical_electrical_engineer: 'mechanical_electrical_engineer',
  health_safety_manager: 'health_safety_manager',
  environmental_manager: 'environmental_manager',
  heavy_equipment_operator: 'heavy_equipment_operator',
  blaster_driller: 'blaster_driller',
  underground_miner_supervisor: 'underground_miner_supervisor',
};

export const LEGACY_ROLE_TO_WORK_MAP: Record<string, RoleId> = {
  general_manager: 'general_manager',
  general_manager_project_director: 'general_manager',
  mine_manager: 'mine_manager',
  mine_manager_site_manager: 'mine_manager',
  operational_manager: 'mine_manager',
  engineer_geologist: 'geologist',
  drill_and_blast_engineer: 'drill_and_blast_engineer',
  drill_blast_engineer: 'drill_and_blast_engineer',
  metallurgist: 'metallurgist',
  metallurgist_mineral_processing_engineer: 'metallurgist',
  health_safety_manager: 'health_safety_manager',
  health_safety_manager_officer: 'health_safety_manager',
  compliance_reporting: 'health_safety_manager',
  environmental_manager: 'environmental_manager',
  environmental_manager_specialist: 'environmental_manager',
  underground_miner_supervisor: 'underground_miner_supervisor',
  underground_miner_mine_supervisor: 'underground_miner_supervisor',
};

const roleRank: Record<PermissionLevel, number> = {
  none: 0,
  read: 1,
  write: 2,
  full: 3,
};

const isRoleId = (value: unknown): value is RoleId => (
  typeof value === 'string'
  && Object.prototype.hasOwnProperty.call(ROLE_WORK_MAP, value)
);

export const toWorkMapRoleId = (value: unknown): RoleId | null => {
  if (typeof value !== 'string') return null;
  if (isRoleId(value)) return value;
  return Object.prototype.hasOwnProperty.call(LEGACY_ROLE_TO_WORK_MAP, value)
    ? LEGACY_ROLE_TO_WORK_MAP[value]
    : null;
};

export const toRbacRoleId = (value: unknown): string => {
  const mapped = toWorkMapRoleId(value);
  if (mapped) return ROLE_WORK_MAP_TO_RBAC[mapped];
  return typeof value === 'string' && value.trim() ? value : 'operational_manager';
};

export const ROLE_WORK_MAP_GROUPS: RoleWorkMapGroup[] = Object.entries(ROLE_WORK_MAP).reduce<RoleWorkMapGroup[]>(
  (groups, [roleId, entry]) => {
    const category = entry.workDistribution;
    const existing = groups.find((group) => group.category === category);
    if (existing) {
      existing.roleIds.push(roleId as RoleId);
    } else {
      groups.push({ category, roleIds: [roleId as RoleId] });
    }
    return groups;
  },
  [],
);

const readInitialRoleId = (fallbackRoleId: RoleId): RoleId => {
  try {
    const storedRoleId = toWorkMapRoleId(localStorage.getItem(ACTIVE_ROLE_STORAGE_KEY));
    if (storedRoleId) return storedRoleId;
    const legacyStoredRoleId = toWorkMapRoleId(localStorage.getItem(LEGACY_ACTIVE_ROLE_STORAGE_KEY));
    if (legacyStoredRoleId) return legacyStoredRoleId;
  } catch {
    // Fall back to default role when browser storage is unavailable.
  }
  return fallbackRoleId;
};

export default function useActiveRole(defaultRoleId: string = 'geologist'): UseActiveRoleResult {
  const fallbackRoleId: RoleId = toWorkMapRoleId(defaultRoleId) || 'geologist';

  const [roleId, setRoleId] = useState<RoleId>(() => readInitialRoleId(fallbackRoleId));

  useEffect(() => {
    const syncRoleFromStorage = (event: StorageEvent) => {
      if (event.key !== ACTIVE_ROLE_STORAGE_KEY && event.key !== LEGACY_ACTIVE_ROLE_STORAGE_KEY) return;
      const nextRole = toWorkMapRoleId(event.newValue);
      setRoleId(nextRole || fallbackRoleId);
    };

    const syncRoleFromEvent = (event: Event) => {
      const detailRole = (event as CustomEvent<{ roleId?: string }>).detail?.roleId;
      const nextRole = toWorkMapRoleId(detailRole);
      if (nextRole) setRoleId(nextRole);
    };

    window.addEventListener('storage', syncRoleFromStorage);
    window.addEventListener(ACTIVE_ROLE_CHANGED_EVENT, syncRoleFromEvent);
    window.addEventListener(LEGACY_ACTIVE_ROLE_CHANGED_EVENT, syncRoleFromEvent);
    return () => {
      window.removeEventListener('storage', syncRoleFromStorage);
      window.removeEventListener(ACTIVE_ROLE_CHANGED_EVENT, syncRoleFromEvent);
      window.removeEventListener(LEGACY_ACTIVE_ROLE_CHANGED_EVENT, syncRoleFromEvent);
    };
  }, [fallbackRoleId]);

  const switchRole = useCallback((newRoleId: string) => {
    const resolvedRoleId = toWorkMapRoleId(newRoleId);
    if (!resolvedRoleId) return false;

    setRoleId(resolvedRoleId);
    try {
      localStorage.setItem(ACTIVE_ROLE_STORAGE_KEY, resolvedRoleId);
    } catch {
      // React state still carries the selected role when browser storage is unavailable.
    }
    try {
      window.dispatchEvent(new CustomEvent(ACTIVE_ROLE_CHANGED_EVENT, { detail: { roleId: resolvedRoleId } }));
    } catch {
      // Window events may be unavailable outside a browser session.
    }
    return true;
  }, []);

  const activeRole = useMemo<ActiveRole>(
    () => ({ id: roleId, ...(ROLE_WORK_MAP[roleId] as RoleDefinition) }),
    [roleId],
  );
  const activeFunctions = activeRole.functions;

  const canAccess = useCallback((moduleKey: ModuleKey, requiredLevel: PermissionLevel = 'read') => (
    roleRank[activeRole.permissions[moduleKey]] >= roleRank[requiredLevel]
  ), [activeRole]);

  const hasFunction = useCallback((functionName: string) => (
    activeFunctions.includes(functionName)
  ), [activeFunctions]);

  return {
    roleId,
    activeRole,
    activeFunctions,
    switchRole,
    canAccess,
    hasFunction,
  };
}
