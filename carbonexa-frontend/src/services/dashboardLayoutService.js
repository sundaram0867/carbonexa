export const dashboardLayoutStorageKey = 'carbonexa-dashboard-layout';

export const dashboardWidgets = Object.freeze([
  { id: 'context', label: 'Active project' },
  { id: 'kpis', label: 'Portfolio indicators' },
  { id: 'map', label: 'Mining map overview' },
]);

const widgetIds = dashboardWidgets.map(({ id }) => id);

export const defaultDashboardLayout = () => ({
  order: [...widgetIds],
  visible: [...widgetIds],
});

export function normalizeDashboardLayout(layout) {
  const normalizeIds = (ids) => {
    const savedIds = Array.isArray(ids) ? ids.filter((id) => widgetIds.includes(id)) : [];
    return [...new Set([...savedIds, ...widgetIds])];
  };

  const order = normalizeIds(layout?.order);
  const visible = Array.isArray(layout?.visible)
    ? [...new Set(layout.visible.filter((id) => widgetIds.includes(id)))]
    : [...widgetIds];

  return { order, visible };
}

export function loadDashboardLayout(storage) {
  try {
    const storedLayout = (storage ?? globalThis.localStorage).getItem(dashboardLayoutStorageKey);
    return {
      layout: storedLayout
        ? normalizeDashboardLayout(JSON.parse(storedLayout))
        : defaultDashboardLayout(),
      error: '',
    };
  } catch {
    return {
      layout: defaultDashboardLayout(),
      error: 'The saved dashboard layout could not be read. Changes may not persist in this browser.',
    };
  }
}

export function saveDashboardLayout(layout, storage) {
  (storage ?? globalThis.localStorage).setItem(
    dashboardLayoutStorageKey,
    JSON.stringify(normalizeDashboardLayout(layout)),
  );
}
