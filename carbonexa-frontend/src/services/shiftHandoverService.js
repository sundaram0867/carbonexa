const storagePrefix = 'carbonexa-shift-handovers:v1';

const text = (value, maxLength = 1200) => String(value ?? '').trim().slice(0, maxLength);

function keyFor(projectId) {
  if (!projectId) throw new Error('Select an active project before opening the shift handover log.');
  return `${storagePrefix}:${encodeURIComponent(projectId)}`;
}

function readRecords(projectId) {
  try {
    const saved = window.localStorage.getItem(keyFor(projectId));
    const records = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(records)) throw new Error('The saved shift handover log has an invalid format.');
    return records.filter((record) => record && typeof record.id === 'string' && typeof record.shiftDate === 'string');
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('Saved shift handovers are not valid JSON.', { cause: error });
    throw error;
  }
}

function writeRecords(projectId, records) {
  window.localStorage.setItem(keyFor(projectId), JSON.stringify(records));
}

function orderNewestFirst(records) {
  return [...records].sort((first, second) => {
    const firstDate = `${first.shiftDate}T${first.shift === 'Night' ? '23:59:59' : '12:00:00'}`;
    const secondDate = `${second.shiftDate}T${second.shift === 'Night' ? '23:59:59' : '12:00:00'}`;
    return Date.parse(secondDate) - Date.parse(firstDate) || Date.parse(second.createdAt) - Date.parse(first.createdAt);
  });
}

export const shiftHandoverService = {
  list(projectId) {
    return orderNewestFirst(readRecords(projectId));
  },

  create(projectId, draft, createdBy) {
    const shiftDate = text(draft.shiftDate, 10);
    const outgoingSupervisor = text(draft.outgoingSupervisor, 120);
    const incomingSupervisor = text(draft.incomingSupervisor, 120);
    const producedTonnes = Number(draft.producedTonnes);
    const dispatchedTonnes = Number(draft.dispatchedTonnes);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(shiftDate) || Number.isNaN(Date.parse(`${shiftDate}T12:00:00`))) {
      throw new Error('Enter a valid shift date.');
    }
    if (!['Day', 'Night'].includes(draft.shift)) throw new Error('Select a day or night shift.');
    if (!outgoingSupervisor || !incomingSupervisor) throw new Error('Enter both outgoing and incoming shift leads.');
    if (!Number.isFinite(producedTonnes) || producedTonnes < 0 || !Number.isFinite(dispatchedTonnes) || dispatchedTonnes < 0) {
      throw new Error('Production and dispatch must be zero or a positive number.');
    }

    const record = {
      id: globalThis.crypto?.randomUUID?.() || `handover-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      shiftDate,
      shift: draft.shift,
      outgoingSupervisor,
      incomingSupervisor,
      producedTonnes,
      dispatchedTonnes,
      equipmentStatus: ['Operational', 'Restricted', 'Out of service'].includes(draft.equipmentStatus) ? draft.equipmentStatus : 'Operational',
      equipmentNotes: text(draft.equipmentNotes),
      completedWork: text(draft.completedWork),
      pendingWork: text(draft.pendingWork),
      safetyNotes: text(draft.safetyNotes),
      status: 'Awaiting acknowledgment',
      createdBy: text(createdBy, 120),
      createdAt: new Date().toISOString(),
      acknowledgedBy: '',
      acknowledgedAt: '',
    };
    const records = orderNewestFirst([record, ...readRecords(projectId)]);
    writeRecords(projectId, records);
    return record;
  },

  acknowledge(projectId, recordId, acknowledgedBy) {
    const records = readRecords(projectId);
    const current = records.find((record) => record.id === recordId);
    if (!current) throw new Error('This shift handover no longer exists. Refresh the log and try again.');
    if (current.status === 'Acknowledged') return current;
    const updated = {
      ...current,
      status: 'Acknowledged',
      acknowledgedBy: text(acknowledgedBy, 120) || current.incomingSupervisor,
      acknowledgedAt: new Date().toISOString(),
    };
    writeRecords(projectId, orderNewestFirst(records.map((record) => record.id === recordId ? updated : record)));
    return updated;
  },

  clear(projectId) {
    try {
      window.localStorage.removeItem(keyFor(projectId));
    } catch {
      // Project deletion should still complete if browser storage is unavailable.
    }
  },
};
