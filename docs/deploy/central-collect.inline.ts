// central-collect: single-file version for the Supabase dashboard editor, which deploys one file.
// Generated from supabase/functions/central-collect/index.ts + _shared/central.mjs; the repo keeps them separate for tests.

// The central snapshot contract, v1. Shared by the collector and its tests; no runtime dependency.
// docs/central-snapshot-contract.md is the authoritative description.

const CONTRACT_VERSION = 1

const METRIC_KEYS = Object.freeze([
  'attendance_pct', 'staff_present', 'walkins', 'reservations', 'sales', 'rating', 'service_report_completion',
  'walkin_guests', 'repeat_guests', 'feedback_responses', 'customer_numbers_collected', 'customers_named',
  'loyalty_members_total', 'loyalty_members_new', 'loyalty_points_issued', 'loyalty_points_redeemed',
  'loyalty_redemptions', 'loyalty_repeat_visits', 'avg_food', 'avg_service',
  'staff_total', 'staff_absent', 'staff_late', 'staff_half_day', 'staff_missing_clock_out',
  'staff_suspicious_pending', 'staff_on_leave', 'staff_managers_present',
  'reports_scheduled', 'reports_submitted', 'reports_missed', 'reports_awaiting',
])

const OUTLETS = Object.freeze([
  'Kampai', 'Basque', 'Embassy Elan', 'Embassy Vasant Kunj', 'Embassy Restaurant', 'Embassy Catering',
])

/**
 * An app may publish its own outlet identifiers. Map them explicitly to the dashboard's outlet
 * names; never fold one outlet into another. Geo's organisation table also holds ARCLANE, DIGITAL
 * and a QA roster org - those exist as organisations but are not dashboard outlets, so they stay
 * unmapped and are counted in `skipped` rather than guessed at.
 */
const OUTLET_ALIASES = Object.freeze({
  'geo-attendance': Object.freeze({
    KAMPAI: 'Kampai',
    EMBASSYELAN: 'Embassy Elan',
    EMBASSY2: 'Embassy Vasant Kunj',
  }),
})

const resolveOutlet = (system, outlet) => OUTLET_ALIASES[system]?.[outlet] ?? outlet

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
    const outlet = resolveOutlet(system, String(day?.outlet || ''))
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
    const outlet = resolveOutlet(system, String(total?.outlet || ''))
    if (!OUTLETS.includes(outlet)) continue
    rangeRows.push({ system, outlet, from_date: payload.from, to_date: payload.to, metrics: normaliseMetrics(total.metrics), fetched_at: fetchedAt })
  }
  return { ok: true, rows, skipped, rangeRows }
}

// The collector: calls each app's GET /central/snapshot and writes the result into
// public.central_daily_metrics. Nothing else writes that table.
//
// POST, header x-collect-secret: COLLECT_SECRET. Query: ?days=30 (1..400, default 30).
// Apps come from CENTRAL_APPS, a JSON array: [{ "system": "walk-in-leads", "url": "...", "token": "..." }].
//
// A failing app writes nothing: its rows keep their previous fetched_at, so the dashboard shows an
// old figure rather than a zero that looks like a real number.

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

async function collect(app: { system: string; url: string; token: string }, from: string, to: string) {
  const url = `${app.url}${app.url.includes('?') ? '&' : '?'}from=${from}&to=${to}`;
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${app.token}`, accept: 'application/json' },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) return { system: app.system, ok: false, error: `HTTP ${response.status}` };
  const body = await response.json();
  return { system: app.system, ...normaliseDays(body, app.system) };
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  const secret = Deno.env.get('COLLECT_SECRET');
  if (!secret) return reply({ error: 'Collector is not configured.' }, 503);
  if ((req.headers.get('x-collect-secret') || '') !== secret) return reply({ error: 'Collector authorization required.' }, 401);

  let apps: { system: string; url: string; token: string }[] = [];
  const rawApps = Deno.env.get('CENTRAL_APPS');
  if (rawApps) {
    try {
      apps = JSON.parse(rawApps);
    } catch {
      return reply({ error: 'CENTRAL_APPS is not valid JSON' }, 503);
    }
  }
  if (!Array.isArray(apps) || apps.length === 0) {
    // Per-app env vars, so each app's URL and token can be set on its own (vault-fillable).
    const pairs: [string, string][] = [['WALKIN', 'walk-in-leads'], ['MANAGER', 'manager-dashboard'], ['GEO', 'geo-attendance']];
    apps = pairs.flatMap(([key, system]) => {
      const url = Deno.env.get(`CENTRAL_APP_${key}_URL`);
      const token = Deno.env.get(`CENTRAL_APP_${key}_TOKEN`);
      return url && token ? [{ system, url, token }] : [];
    });
  }
  if (apps.length === 0) return reply({ error: 'No apps configured' }, 503);

  // The dashboard offers today, 7 days, 30 days and month-to-date. Range figures (distinct guests)
  // cannot be summed from daily rows, so each of those windows is collected by name.
  const to = istToday();
  const monthStart = `${to.slice(0, 7)}-01`;
  const windows = [...new Set([
    ...(new URL(req.url).searchParams.get('days') || '1,7,30').split(',').map((n) => Math.min(400, Math.max(1, Number(n) || 30))),
  ])].map((days) => ({ from: addDays(to, 1 - days), to })).concat([{ from: monthStart, to }]);

  const { createClient } = await import('npm:@supabase/supabase-js@2');
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const results = [];
  for (const app of apps) {
    try {
      const collected = [];
      for (const window of windows) collected.push(await collect(app, window.from, window.to));
      const failed = collected.find((c) => !c.ok);
      if (failed) {
        results.push({ system: failed.system, ok: false, error: failed.error });
        continue;
      }
      // Overlapping windows (today is inside both the 1-day and the month-to-date pass) produce the
      // same conflict key twice, which ON CONFLICT DO UPDATE refuses. Keep one row per key.
      const dedupe = <T>(list: T[], keyOf: (row: T) => string): T[] => {
        const byKey = new Map<string, T>();
        for (const row of list) byKey.set(keyOf(row), row);
        return [...byKey.values()];
      };
      const rows = dedupe(collected.flatMap((c) => c.rows ?? []), (r: any) => `${r.system}|${r.outlet}|${r.date}`);
      const rangeRows = dedupe(collected.flatMap((c) => c.rangeRows ?? []), (r: any) => `${r.system}|${r.outlet}|${r.from_date}|${r.to_date}`);
      const skipped = collected.reduce((t, c) => t + (c.skipped ?? 0), 0);
      const outcome = { system: app.system, ok: true, rows, rangeRows, skipped };
      if (!outcome.ok) {
        results.push({ system: outcome.system, ok: false, error: outcome.error });
        continue;
      }
      if (outcome.rows!.length) {
        const { error } = await supabase
          .from('central_daily_metrics')
          .upsert(outcome.rows!, { onConflict: 'system,outlet,date' });
        if (error) {
          results.push({ system: outcome.system, ok: false, error: `Write failed: ${error.message}` });
          continue;
        }
      }
      if (outcome.rangeRows?.length) {
        const { error: rangeError } = await supabase
          .from('central_range_metrics')
          .upsert(outcome.rangeRows, { onConflict: 'system,outlet,from_date,to_date' });
        if (rangeError) results.push({ system: outcome.system, ok: false, error: `Range write failed: ${rangeError.message}` });
      }
      results.push({ system: outcome.system, ok: true, rows: outcome.rows!.length, rangeRows: outcome.rangeRows?.length ?? 0, skipped: outcome.skipped });
    } catch (e) {
      results.push({ system: app.system, ok: false, error: e instanceof Error ? e.message : 'Failed' });
    }
  }

  return reply({ windows, collected_at: new Date().toISOString(), apps: results });
});
