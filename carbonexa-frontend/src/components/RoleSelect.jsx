import { ROLE_WORK_MAP_GROUPS, WORK_MAP_ROLE_LABELS, toWorkMapRoleId } from '../hooks/useActiveRole';

function RoleSelect({ value, onChange, ariaLabel = 'Workspace role', className = '', optionLabel = 'label', id, disabled = false }) {
  const selectedRoleId = toWorkMapRoleId(value) || 'mine_manager';
  return (
    <select id={id} aria-label={ariaLabel} className={className} value={selectedRoleId} onChange={onChange} disabled={disabled}>
      {ROLE_WORK_MAP_GROUPS.map((group) => (
        <optgroup label={group.category} key={group.category}>
          {group.roleIds.map((roleId) => (
            <option value={roleId} key={roleId}>
              {WORK_MAP_ROLE_LABELS[roleId][optionLabel] || WORK_MAP_ROLE_LABELS[roleId].label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export default RoleSelect;
