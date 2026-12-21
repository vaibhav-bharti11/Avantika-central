// The collector: calls each app's GET /central/snapshot and writes the result into
// public.central_daily_metrics. Nothing else writes that table.
//
// POST, header x-collect-secret: COLLECT_SECRET. Query: ?days=30 (1..400, default 30).
// Apps come from CENTRAL_APPS, a JSON array: [{ "system": "walk-in-leads", "url": "...", "token": "..." }].
//
// A failing app writes nothing: its rows keep their previous fetched_at, so the dashboard shows an
// old figure rather than a zero that looks like a real number.
import { normaliseDays, istToday, addDays } from '../_shared/central.mjs';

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
