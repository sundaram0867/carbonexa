import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dashboardWidgets,
  dashboardLayoutStorageKey,
  defaultDashboardLayout,
  loadDashboardLayout,
  normalizeDashboardLayout,
  saveDashboardLayout,
} from './dashboardLayoutService.js';

test('normalizes saved layout by removing unknown and duplicate ids while retaining new widgets', () => {
  const normalized = normalizeDashboardLayout({
    order: ['map', 'map', 'unknown'],
    visible: ['recent-reports', 'unknown', 'recent-reports'],
  });

  assert.deepEqual(normalized.order, ['map', 'context', 'kpis']);
  assert.deepEqual(normalized.visible, []);
});

test('loads defaults when storage is empty and reports read failures', () => {
  assert.deepEqual(loadDashboardLayout({ getItem: () => null }), {
    layout: defaultDashboardLayout(),
    error: '',
  });

  const failed = loadDashboardLayout({
    getItem: () => {
      throw new Error('Storage unavailable');
    },
  });
  assert.equal(failed.layout.order.length, dashboardWidgets.length);
  assert.match(failed.error, /could not be read/);
});

test('saves only normalized dashboard preferences', () => {
  let savedKey = '';
  let savedValue = '';
  saveDashboardLayout(
    { order: ['map', 'bogus'], visible: ['map'] },
    {
      setItem: (key, value) => {
        savedKey = key;
        savedValue = value;
      },
    },
  );

  assert.equal(savedKey, dashboardLayoutStorageKey);
  assert.deepEqual(JSON.parse(savedValue), {
    order: ['map', 'context', 'kpis'],
    visible: ['map'],
  });
});

test('preserves the compact map overview while removing detailed dashboard workspaces', () => {
  assert.deepEqual(
    normalizeDashboardLayout({
      order: ['map', 'production-environment', 'activity-reports', 'recent-reports'],
      visible: ['map', 'production-environment', 'activity-reports', 'recent-reports'],
    }),
    {
      order: ['map', 'context', 'kpis'],
      visible: ['map'],
    },
  );
});
