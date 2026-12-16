const repository = 'luchesigui/site-panobianco-satelite';
const main = 'refs/heads/main';
const acceptance = 'refs/heads/ci/raffle-cloud-acceptance';

function refuse() {
  throw Object.assign(new Error('Unauthorized raffle context or target.'), {safeReason: 'RAFFLE_REJECTED'});
}

// Keep GitHub's decimal strings intact, including IDs beyond JS safe integers.
export function liveKey(runId, attempt) {
  if (typeof runId !== 'string' || !/^[1-9]\d{0,19}$/.test(runId) ||
      typeof attempt !== 'string' || !/^[1-9]\d{0,9}$/.test(attempt)) refuse();
  return 'live-run-' + runId + '-' + attempt;
}

function calendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Recovery and replacement explicitly name an existing result. Never infer the
// latest attempt from a date, and never reuse a legacy date for a new live draw.
export function originalKey(target, allowReplacement = false) {
  if (typeof target !== 'string') refuse();
  const suffix = allowReplacement && target.endsWith('-replacement') ? '-replacement' : '';
  const base = suffix ? target.slice(0, -suffix.length) : target;
  const match = /^live-run-(\d+)-(\d+)$/.exec(base);
  if (match) return liveKey(match[1], match[2]) + suffix;
  const date = base.replace(/^live-/, '');
  if (!calendarDate(date) || new Date(date + 'T12:00:00Z').getUTCDay() !== 0) refuse();
  return 'live-' + date + suffix;
}

export function resolveRaffleRun(input) {
  const {mode, eventName, ref, period, runId, attempt, sha} = input;
  const manual = eventName === 'workflow_dispatch';
  const acceptanceMock = eventName === 'push' && mode === 'mock' && ref === acceptance;
  if ((!manual && !acceptanceMock) || (!acceptanceMock && ref !== main) ||
      input.repository !== repository || input.workflowRef !== repository + '/.github/workflows/weekly-raffle.yml@' + ref ||
      typeof sha !== 'string' || !/^[a-f0-9]{40}$/.test(sha)) refuse();
  const key = liveKey(runId, attempt);

  if (mode === 'live') {
    return {mode, key, runId, attempt, recoverOnly: false,
      ...(calendarDate(period) ? {referenceDate: period} : {})};
  }
  if (mode === 'mock') return {mode, key: 'mock-' + runId, recoverOnly: false};
  if (mode === 'preflight') return {mode};
  if (mode === 'recover' || mode === 'release') {
    if (mode === 'release' && (typeof period !== 'string' || !/^live-run-[1-9][0-9]*-[1-9][0-9]*(?:-replacement)?$/.test(period))) refuse();
    const target = originalKey(period, true);
    const config = {mode: 'live', key: target, recoverOnly: true};
    if (mode === 'release') config.releaseOnly = true;
    if (target.endsWith('-replacement')) config.replacementOf = target.replace(/-replacement$/, '');
    return config;
  }
  if (mode === 'replace') {
    const replacementOf = originalKey(period, false);
    return {mode: 'live', key: replacementOf + '-replacement', replacementOf, recoverOnly: false};
  }
  refuse();
}
