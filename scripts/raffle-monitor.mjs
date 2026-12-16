import { liveKey } from './raffle-schedule.mjs';

// Observation only. This calendar must never authorize a draw or a recovery.
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function observationWindow(now) {
  const local = Object.fromEntries(clock.formatToParts(now).map(({type, value}) => [type, Number(value)]));
  const date = new Date(Date.UTC(local.year, local.month - 1, local.day));
  if (date.getUTCDay() !== 0 || local.hour * 60 + local.minute < 750) return null;
  return 'missing-' + date.toISOString().slice(0, 10);
}

const failed = new Set(['failure', 'configuration', 'startup_failure', 'cancelled', 'timed_out', 'action_required', 'stale']);

const knownConclusions = new Set([...failed, null, 'success', 'neutral', 'skipped']);
const knownStatuses = new Set(['claimed', 'selected', 'rendered', 'sending', 'sent']);

// Only the read-only simulation consumes this projection. The public run
// title classifies a job for observation and can never authorize a draw.
export function projectAttempt(run, {jobs, expectedSchedule} = {}) {
  if (run?.repository?.full_name !== 'luchesigui/site-panobianco-satelite' ||
      run.path !== '.github/workflows/weekly-raffle.yml' || run.head_branch !== 'main' ||
      !['schedule', 'workflow_dispatch'].includes(run.event)) {
    throw new Error('Unexpected raffle observation source.');
  }
  const mode = /^Raffle \/ (live|watchdog|recover|replace|mock|preflight)$/.exec(run.display_title)?.[1];
  const decimal = value => typeof value === 'string' || Number.isSafeInteger(value) ? String(value) : '';
  const runId = decimal(run.id);
  const attempt = decimal(run.run_attempt);
  liveKey(runId, attempt);
  if (!mode || !knownConclusions.has(run.conclusion)) throw new Error('Incomplete raffle observation.');
  const row = {runId, attempt, eventName: run.event, mode, conclusion: run.conclusion};
  if (expectedSchedule !== undefined) row.expectedSchedule = expectedSchedule;
  if (jobs !== undefined) {
    if (!Array.isArray(jobs)) throw new Error('Incomplete raffle jobs.');
    row.jobs = jobs.map(job => ({
      name: ['raffle', 'watchdog', 'schedule-keepalive'].includes(job?.name) ? job.name : 'unknown',
      conclusion: knownConclusions.has(job?.conclusion) ? job.conclusion : undefined,
    }));
  }
  return row;
}

function validRun(run) {
  if (!knownConclusions.has(run?.conclusion)) return false;
  if (run.jobs === undefined) return true;
  return Array.isArray(run.jobs) && run.jobs.every(job =>
    typeof job?.name === 'string' && job.name.trim() && knownConclusions.has(job.conclusion));
}

function productionFailure(run) {
  const jobs = Array.isArray(run?.jobs) ? run.jobs : [];
  const raffle = jobs.find(job => job?.name === 'raffle' && failed.has(job.conclusion));
  if (raffle) return raffle.conclusion;
  // A workflow may fail before any job starts, or solely because keepalive failed.
  if (failed.has(run?.conclusion) && !jobs.some(job => failed.has(job?.conclusion))) {
    return run.conclusion;
  }
}

// A stalled source must not suppress a failure already seen by the other one.
async function readWithin(reader, key, timeoutMs) {
  const controller = new AbortController();
  let timer;
  try {
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error('Monitor source timeout.'));
        controller.abort();
      }, timeoutMs);
    });
    return await Promise.race([reader(key, controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * readRuns(now, signal) scopes weekly-raffle.yml on main to the observed
 * interval. Mark other scheduled live runs with expectedSchedule: false.
 * Rows: {runId, attempt, mode, eventName, conclusion, jobs?: [{name, conclusion}]}.
 * readConfirmation(key, signal) returns {key, status} or null for verified absence.
 * Both readers must reject incomplete queries. No draw state is needed.
 */
export async function checkRaffle({now = new Date(), readRuns, readConfirmation, timeoutMs = 15_000}) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000) {
    throw new Error('Invalid monitor timeout.');
  }
  const absenceKey = observationWindow(now);
  const runs = await readWithin(readRuns, now, timeoutMs).catch(() => null);
  let incomplete = !Array.isArray(runs);
  let scheduled = false;
  const live = new Map();
  for (const run of incomplete ? [] : runs) {
    if (['watchdog', 'mock', 'recover', 'recovery', 'preflight', 'replace'].includes(run?.mode)) continue;
    if (run?.mode !== 'live' || !['schedule', 'workflow_dispatch'].includes(run.eventName)) {
      incomplete = true;
      continue;
    }
    let key;
    try {
      key = liveKey(run.runId, run.attempt);
    } catch {
      incomplete = true;
      continue;
    }
    if (!validRun(run)) incomplete = true;
    if (run.expectedSchedule !== undefined && typeof run.expectedSchedule !== 'boolean') incomplete = true;
    const expected = run.eventName === 'schedule' && run.expectedSchedule !== false;
    scheduled ||= expected;
    const attempt = live.get(key) ?? {key, completed: false, due: false};
    attempt.due ||= expected && Boolean(absenceKey);
    attempt.failure ??= productionFailure(run);
    attempt.completed ||= knownConclusions.has(run.conclusion) && run.conclusion !== null;
    live.set(key, attempt);
  }
  const incidents = [];
  if (incomplete) incidents.push({key: 'runs', code: 'runs_unavailable'});
  else if (absenceKey && !scheduled) incidents.push({key: absenceKey, code: 'runs_missing'});

  const attempts = await Promise.all([...live.values()].map(async ({key, completed, due, failure}) => {
    const record = await readWithin(readConfirmation, key, timeoutMs).catch(() => undefined);
    const confirmed = record === null ? false
      : record?.key === key && knownStatuses.has(record.status) ? record.status === 'sent' : null;
    return {key, confirmed, completed, due, failure};
  }));
  for (const {key, confirmed, completed, due, failure} of attempts) {
    if (failure) incidents.push({key, code: 'production_failure', conclusion: failure});
    if (confirmed === null) incidents.push({key, code: 'confirmation_unavailable'});
    else if ((completed || due) && !confirmed) incidents.push({key, code: 'sent_missing'});
  }
  return {attempts: attempts.map(({key, confirmed}) => ({key, confirmed})), incidents};
}
