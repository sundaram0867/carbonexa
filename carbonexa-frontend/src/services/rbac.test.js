import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAccessRoute,
  getReportsWorkspacePath,
  getRoleFunctions,
  getRoleWorkspacePath,
  hasPermission,
  modulePermissions,
  roleNavItems,
  roles,
} from './rbac.js';

test('each role has one clearly named primary workspace route', () => {
  assert.equal(getRoleWorkspacePath('engineer_geologist'), '/role-dashboard');
  assert.equal(getRoleWorkspacePath('operational_manager'), '/role-dashboard');
  assert.equal(getRoleWorkspacePath('compliance_reporting'), '/compliance');
  assert.equal(getRoleWorkspacePath('unknown-role'), '/role-dashboard');
});

test('each role has a separate authorized reports destination', () => {
  assert.equal(getReportsWorkspacePath('engineer_geologist'), '/reports/geology');
  assert.equal(getReportsWorkspacePath('operational_manager'), '/reports/operations');
  assert.equal(getReportsWorkspacePath('compliance_reporting'), '/reports/compliance');
  assert.ok(roleNavItems.engineer_geologist.includes('/reports/geology'));
  assert.ok(roleNavItems.operational_manager.includes('/reports/operations'));
  assert.ok(roleNavItems.compliance_reporting.includes('/reports/compliance'));
  assert.ok(roleNavItems.compliance_reporting.includes('/compliance'));
  assert.ok(!roleNavItems.compliance_reporting.includes('/role-dashboard'));
  assert.equal(canAccessRoute('compliance_reporting', '/compliance'), true);
  assert.equal(canAccessRoute('compliance_reporting', '/reports/compliance'), true);
  assert.equal(canAccessRoute('operational_manager', '/reports/compliance'), false);
  assert.equal(canAccessRoute('engineer_geologist', '/reports/operations'), false);
  assert.equal(canAccessRoute('engineer_geologist', '/compliance'), false);
});

test('all mining sector role keys are available and retain existing role IDs', () => {
  assert.ok(roles.mining_engineer);
  assert.ok(roles.geologist);
  assert.ok(roles.operational_manager);
  assert.ok(roles.compliance_reporting);
  assert.ok(Object.keys(modulePermissions).length >= 14);
  assert.equal(getRoleFunctions('environmental_manager_specialist').length, 4);
  assert.equal(getRoleFunctions('heavy_equipment_operator')[0], 'getAssignedHaulRoutes');
});

test('module permissions support exact and inherited access levels', () => {
  assert.equal(hasPermission('general_manager_project_director', 'reports', 'full'), true);
  assert.equal(hasPermission('general_manager_project_director', 'gis', 'read'), true);
  assert.equal(hasPermission('general_manager_project_director', 'gis', 'write'), false);
  assert.equal(hasPermission('geologist', 'gis', 'write'), true);
  assert.equal(hasPermission('heavy_equipment_operator', 'ocr', 'read'), false);
  assert.equal(hasPermission('underground_miner_mine_supervisor', 'ocr', 'write'), true);
});
