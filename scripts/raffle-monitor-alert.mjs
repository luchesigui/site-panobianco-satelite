import { checkRaffle } from './raffle-monitor.mjs';

const attemptLimit = 3;
const leaseMs = 60_000;

// Only the monitor's own codes enter the message. Never forward reader data.
const descriptions = {
  production_failure: 'falha na execução',
  runs_missing: 'execuções ausentes',
  sent_missing: 'envio sem confirmação',
  runs_unavailable: 'consulta de execuções indisponível',
  confirmation_unavailable: 'consulta de envio indisponível',
};

/**
 * incidents.transact(key, fn) must atomically commit fn(previous).record
 * before returning its result. Use a durable store separate from draw state.
 * incidents.pendingKeys() lists unresolved raffle-alert keys for retries
 * after a run leaves the observed interval. The store is monitor-only.
 * The channel must deduplicate by key across retries, including lost replies,
 * and return {delivered: true, key} only on confirmed delivery.
 */
async function dispatch(identity, message, {incidents, deliver, clock = Date.now}) {
  const key = 'raffle-alert:' + identity;
  try {
    const reservation = await incidents.transact(key, previous => {
      const now = clock();
      if (previous?.status === 'delivered' || previous?.until > now) {
        return {record: previous, result: {status: previous.status}};
      }
      if (previous?.attempt >= attemptLimit) {
        return {record: previous, result: {status: 'exhausted'}};
      }
      if (!previous && !message) return {record: null, result: {status: 'clear'}};
      const record = {
        message: previous?.message ?? message,
        attempt: (previous?.attempt ?? 0) + 1,
        status: 'pending',
        until: now + leaseMs,
      };
      return {record, result: record};
    });
    if (!reservation.attempt) return {status: reservation.status};

    let status = 'unconfirmed';
    try {
      const receipt = await deliver({key, message: reservation.message});
      if (receipt?.delivered === true && receipt.key === key) status = 'delivered';
    } catch {
      status = 'transport_error';
    }
    return await incidents.transact(key, current => {
      // A late failure cannot overwrite a newer reservation or its receipt.
      if (current.status === 'delivered' || (current.attempt !== reservation.attempt && status !== 'delivered')) {
        return {record: current, result: {status}};
      }
      const record = {...current, status, until: 0};
      return {record, result: {status}};
    });
  } catch {
    return {status: 'store_error'};
  }
}

export async function monitorAndAlert(readers, output) {
  const now = readers.now ?? new Date();
  const observation = await checkRaffle({...readers, now});
  const sourceKey = 'sources-runs-' + new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
  // Reconcile lost receipts even when the diagnosis changes.
  const groups = new Map([[sourceKey, []]]);
  for (const {key} of observation.attempts) {
    groups.set(key, []);
    groups.set('sources-' + key, []);
  }
  for (const {key, code} of observation.incidents) {
    const identity = code === 'runs_unavailable' ? sourceKey
      : code === 'confirmation_unavailable' ? 'sources-' + key : key;
    if (!groups.has(identity)) groups.set(identity, []);
    groups.get(identity).push(descriptions[code]);
  }
  let listingFailed = false;
  if (output.incidents.pendingKeys) {
    try {
      for (const id of await output.incidents.pendingKeys()) {
        if (!id.startsWith('raffle-alert:')) continue;
        const identity = id.slice('raffle-alert:'.length);
        if (!groups.has(identity)) groups.set(identity, []);
      }
    } catch {
      listingFailed = true;
    }
  }
  const alerts = await Promise.all([...groups].map(async ([key, reasons]) => {
    const message = reasons.length ? `Sorteio (${key}) com ${reasons.join(', ')}.` : null;
    const {status} = await dispatch(key, message, output);
    return {key: 'raffle-alert:' + key, status};
  }));
  if (listingFailed) alerts.push({key: 'raffle-alert:pending', status: 'store_error'});
  return {observation, alerts};
}
