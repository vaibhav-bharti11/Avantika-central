// central-notify: single-file version for the Supabase dashboard editor, which deploys one file.
// Generated from supabase/functions/central-notify/index.ts + _shared/central.mjs; the repo keeps them separate for tests.


const CONTRACT_VERSION = 1

const METRIC_KEYS = Object.freeze([
  'attendance_pct', 'staff_present', 'walkins', 'reservations', 'sales', 'rating', 'service_report_completion',
  'walkin_guests', 'repeat_guests', 'feedback_responses', 'customer_numbers_collected',
  'staff_total', 'staff_absent', 'staff_late', 'staff_half_day',
  'reports_scheduled', 'reports_submitted', 'reports_missed', 'reports_awaiting',
])

const OUTLETS = Object.freeze([
  'Kampai', 'Basque', 'Embassy Elan', 'Embassy Vasant Kunj', 'Embassy Restaurant', 'Embassy Catering',
])

const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && Number.isFinite(Date.parse(`${value}T00:00:00Z`))

const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

const istToday = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date())

/** Every contract key, null where the app has nothing. A missing key and a zero are different things. */
function normaliseMetrics(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const out = {}
  for (const key of METRIC_KEYS) {
    const value = source[key]
    out[key] = typeof value === 'number' && Number.isFinite(value) ? value : null
  }
  return out
}

/**
 * One app's response -> rows for central_daily_metrics.
 * A day whose date or outlet is not in the contract is counted in `skipped`, never guessed at.
 */
function normaliseDays(payload, system, fetchedAt = new Date().toISOString()) {
  const days = Array.isArray(payload?.days) ? payload.days : null
  if (!days) return { ok: false, error: 'No days in the response' }
  const rows = []
  let skipped = 0
  for (const day of days) {
    const date = String(day?.date || '')
    const outlet = String(day?.outlet || '')
    if (!validDate(date) || !OUTLETS.includes(outlet)) {
      skipped += 1
      continue
    }
    rows.push({ system, outlet, date, metrics: normaliseMetrics(day.metrics), fetched_at: fetchedAt })
  }
  // Window totals: the only exact range figure, since daily counts cannot be added up.
  const totals = Array.isArray(payload?.totals) ? payload.totals : []
  const rangeRows = []
  for (const total of totals) {
    const outlet = String(total?.outlet || '')
    if (!OUTLETS.includes(outlet)) continue
    rangeRows.push({ system, outlet, from_date: payload.from, to_date: payload.to, metrics: normaliseMetrics(total.metrics), fetched_at: fetchedAt })
  }
  return { ok: true, rows, skipped, rangeRows }
}

// Event-driven intake: an app posts the windows it just changed, seconds after a write.
// Same contract, same table, same normalisation as the scheduled collector; this only skips the wait.
//
// POST, Authorization: Bearer NOTIFY_SECRET.
// Two modes, same auth:
//   { system, windows: [{ from, to, days, totals }] }   the app pushes the figures it just recomputed
//   { system, refresh: [{ from, to }] }                 the collector pulls those windows from the app
// Pull mode exists for apps that cannot compute the contract themselves, such as a database trigger
// that only knows "a report was filed" and must not overwrite a day's totals with a single count.

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

function digest(value: string): Promise<Uint8Array> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)).then((b) => new Uint8Array(b));
}

async function sameToken(candidate: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([digest(candidate), digest(expected)]);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  const secret = Deno.env.get('NOTIFY_SECRET');
  if (!secret) return reply({ error: 'Notifications are not configured.' }, 503);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token || !(await sameToken(token, secret))) return reply({ error: 'Notification authorization required.' }, 401);

  let body: { system?: string; windows?: { from: string; to: string; days: unknown[]; totals?: unknown[] }[] };
  try {
    body = await req.json();
  } catch {
    return reply({ error: 'Send valid JSON' }, 400);
  }
  const system = String(body?.system || '');
  const windows = Array.isArray(body?.windows) ? body.windows : [];
  const refresh = Array.isArray(body?.refresh) ? body.refresh : [];
  if (!system || (windows.length === 0 && refresh.length === 0)) return reply({ error: 'Send a system and at least one window' }, 400);
  if (JSON.stringify(body).length > 2_000_000) return reply({ error: 'Payload too large' }, 413);

  // Pull mode: find the app's endpoint and token, then collect the requested windows.
  if (refresh.length) {
    let apps: { system: string; url: string; token: string }[] = [];
    try {
      apps = JSON.parse(Deno.env.get('CENTRAL_APPS') || '[]');
    } catch {
      return reply({ error: 'CENTRAL_APPS is not valid JSON' }, 503);
    }
    const app = apps.find((a) => a.system === system);
    if (!app) return reply({ error: `No app configured for ${system}` }, 503);
    for (const window of refresh) {
      const response = await fetch(`${app.url}?from=${window.from}&to=${window.to}`, {
        headers: { authorization: `Bearer ${app.token}`, accept: 'application/json' },
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) return reply({ error: `App answered ${response.status}` }, 502);
      windows.push({ ...(await response.json()), from: window.from, to: window.to });
    }
  }

  const rows: Record<string, unknown>[] = [];
  const rangeRows: Record<string, unknown>[] = [];
  let skipped = 0;
  for (const window of windows) {
    const outcome = normaliseDays({ from: window.from, to: window.to, days: window.days, totals: window.totals }, system);
    if (!outcome.ok) return reply({ error: outcome.error }, 400);
    rows.push(...outcome.rows);
    rangeRows.push(...(outcome.rangeRows ?? []));
    skipped += outcome.skipped;
  }

  const { createClient } = await import('npm:@supabase/supabase-js@2');
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  if (rows.length) {
    const { error } = await supabase.from('central_daily_metrics').upsert(rows, { onConflict: 'system,outlet,date' });
    if (error) return reply({ error: `Write failed: ${error.message}` }, 502);
  }
  if (rangeRows.length) {
    const { error } = await supabase.from('central_range_metrics').upsert(rangeRows, { onConflict: 'system,outlet,from_date,to_date' });
    if (error) return reply({ error: `Range write failed: ${error.message}` }, 502);
  }
  return reply({ system, days: rows.length, ranges: rangeRows.length, skipped });
});
