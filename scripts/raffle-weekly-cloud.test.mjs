import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolveCloudRun } from './raffle-weekly-cloud.mjs';

const script = fileURLToPath(new URL('./raffle-weekly-cloud.mjs', import.meta.url));
const repository = 'luchesigui/site-panobianco-satelite';
const ref = 'refs/heads/main';
const manual = {
  GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: ref, GITHUB_REPOSITORY: repository,
  GITHUB_WORKFLOW_REF: repository + '/.github/workflows/weekly-raffle.yml@' + ref,
  GITHUB_SHA: 'a'.repeat(40), GITHUB_RUN_ID: '12345678901234567890', GITHUB_RUN_ATTEMPT: '1234567890',
  RAFFLE_MODE: 'live',
};

test('live accepts manual dispatch without day, proof, flag, or a valid reference date', () => {
  for (const env of [manual, { ...manual, RAFFLE_PRODUCTION_ENABLED: 'false' }]) {
    for (const period of [undefined, '', 'invalid', '2026-02-30', '2026-12-16']) {
      const config = resolveCloudRun({ ...env, RAFFLE_PERIOD: period });
      assert.equal(config.mode, 'live');
      assert.equal(config.key, 'live-run-12345678901234567890-1234567890');
      assert.equal(config.referenceDate, period === '2026-12-16' ? period : undefined);
      assert.ok(!config.recoverOnly);
    }
  }
});

test('live requires an authorized manual main dispatch and canonical decimal identity', () => {
  for (const env of [manual]) {
    for (const patch of [
      { GITHUB_REF: 'refs/heads/topic' }, { GITHUB_REPOSITORY: 'other/project' },
      { GITHUB_WORKFLOW_REF: manual.GITHUB_WORKFLOW_REF.replace('weekly-raffle', 'other') },
      { GITHUB_EVENT_NAME: 'push' }, { GITHUB_EVENT_NAME: 'schedule', RAFFLE_CRON: '0 11 * * 0' },
      { GITHUB_RUN_ID: '1'.repeat(21) },
      { GITHUB_RUN_ATTEMPT: '1'.repeat(11) },
    ]) assert.throws(() => resolveCloudRun({ ...env, ...patch }), JSON.stringify(patch));
    for (const field of ['GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT']) {
      for (const value of [undefined, '', '0', '01', '-1', '1.5', '2e1', '1 ', 1]) {
        assert.throws(() => resolveCloudRun({ ...env, [field]: value }), field + '=' + value);
      }
    }
  }
  assert.throws(() => resolveCloudRun({ ...manual, RAFFLE_MODE: 'watchdog' }));
});

test('recovery requires a manual main dispatch and a precise target', () => {
  const recover = { ...manual, RAFFLE_MODE: 'recover', RAFFLE_PERIOD: 'live-run-101-1' };
  for (const patch of [
    { GITHUB_REF: 'refs/heads/topic' }, { GITHUB_EVENT_NAME: 'schedule', RAFFLE_CRON: '0 11 * * 0' },
    { RAFFLE_PERIOD: undefined }, { RAFFLE_PERIOD: 'live-run-01-1' }, { RAFFLE_PERIOD: 'live-run-101' },
  ]) assert.throws(() => resolveCloudRun({ ...recover, ...patch }));
});

test('CLI check and authorization exit before any private state or delivery configuration', () => {
  const cli = (flag, env) => spawnSync(process.execPath, [script, flag], {
    encoding: 'utf8', env: { NODE_OPTIONS: process.env.NODE_OPTIONS, ...env },
  });
  const check = cli('--check', {});
  assert.equal(check.status, 0, check.stderr);
  assert.match(check.stdout, /No draw or email/);
  for (const env of [manual, { ...manual, RAFFLE_MODE: 'recover', RAFFLE_PERIOD: '2026-12-13' }]) {
    const result = cli('--authorize-only', env);
    assert.equal(result.status, 0, result.stderr);
  }
  const invalid = cli('--authorize-only', { ...manual, GITHUB_REF: 'refs/heads/topic' });
  assert.equal(invalid.status, 1);
  assert.equal(JSON.parse(invalid.stderr).stage, 'configuration');
});

test('release addresses only an existing key and never draws', ()=>{
  const release = resolveCloudRun({...manual, RAFFLE_MODE:'release', RAFFLE_PERIOD:'live-run-101-1'});
  assert.deepEqual(release, {mode:'live', key:'live-run-101-1', recoverOnly:true, releaseOnly:true});
  for (const period of [undefined,'2026-12-13','live-run-101-0','mock-1']) assert.throws(()=>resolveCloudRun({...manual,RAFFLE_MODE:'release',RAFFLE_PERIOD:period}));
});
