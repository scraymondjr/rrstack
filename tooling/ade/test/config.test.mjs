import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { APP_DIR, loadConfig } from '../lib/config.mjs';

// Loading creates the data folder, so tests that leave it at the default only touch this app's own data/.
const data = path.join(APP_DIR, 'data-test', `paths-${process.pid}`);
const OTHER = '/srv/ade/project';

test('defaults are the current folder, product-model beside it, and claude on PATH', () => {
  const c = loadConfig({});
  assert.equal(c.root, path.resolve(process.cwd()));
  assert.equal(c.modelDir, path.join(path.resolve(process.cwd()), 'product-model'));
  assert.equal(c.claudeBin, 'claude');
  assert.equal(c.stateFile, path.join(APP_DIR, 'checklist.json'));
  assert.equal(c.dataDir, path.join(APP_DIR, 'data'));
  assert.equal(c.practice, path.resolve(process.cwd()) === path.join(APP_DIR, 'fixtures', 'project'));
});

test('ADE_ env vars win over WORKBENCH_ names', () => {
  const c = loadConfig({
    ADE_PROJECT_ROOT: OTHER,
    WORKBENCH_PROJECT_ROOT: '/tmp/ignored',
    ADE_MODEL_DIR: '/srv/model',
    WORKBENCH_MODEL_DIR: '/tmp/ignored-model',
    ADE_CLAUDE_BIN: '/opt/claude',
    WORKBENCH_CLAUDE_BIN: '/tmp/ignored-claude',
    WORKBENCH_DATA: data,
  });
  assert.equal(c.root, OTHER);
  assert.equal(c.modelDir, '/srv/model');
  assert.equal(c.claudeBin, '/opt/claude');
  assert.equal(c.practice, true);
});

test('a project somewhere else is practice unless it is named as the real one', () => {
  const c = loadConfig({ WORKBENCH_PROJECT_ROOT: OTHER, WORKBENCH_DATA: data });
  assert.equal(c.practice, true);
  assert.equal(c.modelDir, path.join(OTHER, 'product-model'));
});

test('ADE_REAL_ROOT marks another layout as real', () => {
  for (const realRoot of [OTHER, OTHER + '/']) {
    const c = loadConfig({ ADE_PROJECT_ROOT: OTHER, ADE_REAL_ROOT: realRoot });
    assert.equal(c.practice, false);
    assert.equal(c.modelDir, path.join(OTHER, 'product-model'));
  }
  assert.equal(loadConfig({ ADE_PROJECT_ROOT: OTHER, ADE_REAL_ROOT: OTHER, ADE_MODEL_DIR: '/srv/model' }).modelDir, '/srv/model');
});

test('naming a real root does not make copies or test history real', () => {
  const real = { ADE_PROJECT_ROOT: OTHER, ADE_REAL_ROOT: OTHER };
  assert.equal(loadConfig({ ...real, ADE_DATA: data }).practice, true);
  assert.equal(loadConfig({ ...real, ADE_STATE: path.join(data, 'checklist.json') }).practice, true);
  assert.equal(loadConfig({ ADE_REAL_ROOT: OTHER, ADE_DATA: data }).practice, true);
});
