import {
  COMPANY_ORDER,
  SOURCE_CONFIG,
  isAuthorizedSyncRequest,
  mapGoogleResults,
  mapInstagramResults,
  mergeMarketingSnapshots,
} from '../_shared/marketing.ts'

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, x-sync-secret',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
}

const publicColumns = [
  'company_id',
  'instagram_username',
  'instagram_followers',
  'instagram_following',
  'instagram_posts',
  'instagram_profile_picture_url',
  'instagram_biography',
  'google_title',
  'google_rating',
  'google_review_count',
  'google_maps_url',
  'refreshed_at',
].join(',')

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'content-type': 'application/json; charset=utf-8' },
  })
}

function requiredEnvironment(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing required environment: ${name}`)
  return value
}

async function runActor(actor: string, input: unknown, token: string): Promise<unknown> {
  const actorId = actor.replace('/', '~')
  const response = await fetch(
    `https://api.apify.com/v2/acts/${actorId}/run-sync-get-dataset-items?timeout=300`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(input),
    },
  )

  if (!response.ok) throw new Error(`Actor ${actor} failed with ${response.status}`)
  return response.json()
}

async function readCachedRows(supabaseUrl: string, serviceRoleKey: string): Promise<unknown> {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/marketing_metrics?select=${publicColumns}&order=company_id.asc`,
    {
      headers: {
        apikey: serviceRoleKey,
        authorization: `Bearer ${serviceRoleKey}`,
      },
    },
  )
  if (!response.ok) throw new Error(`Snapshot read failed with ${response.status}`)
  return response.json()
}

async function upsertRows(
  supabaseUrl: string,
  serviceRoleKey: string,
  rows: unknown[],
): Promise<void> {
  if (rows.length === 0) return

  const response = await fetch(
    `${supabaseUrl}/rest/v1/marketing_metrics?on_conflict=company_id`,
    {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        authorization: `Bearer ${serviceRoleKey}`,
        'content-type': 'application/json',
        prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(rows),
    },
  )
  if (!response.ok) throw new Error(`Snapshot upsert failed with ${response.status}`)
}

async function syncMarketingData(): Promise<Response> {
  const apifyToken = requiredEnvironment('APIFY_TOKEN')
  const supabaseUrl = requiredEnvironment('SUPABASE_URL')
  const serviceRoleKey = requiredEnvironment('SUPABASE_SERVICE_ROLE_KEY')

  const instagramInput = {
    usernames: COMPANY_ORDER.map((id) => SOURCE_CONFIG[id].instagram),
  }
  const googleInput = {
    searchStringsArray: COMPANY_ORDER.map((id) => SOURCE_CONFIG[id].googleSearch),
    maxCrawledPlacesPerSearch: 1,
    language: 'en',
    countryCode: 'in',
    maxReviews: 0,
    maxImages: 0,
    maxQuestions: 0,
    scrapeContacts: false,
    includeWebResults: false,
    maximumLeadsEnrichmentRecords: 0,
  }

  const [instagramRows, googleRows] = await Promise.all([
    runActor('apify/instagram-profile-scraper', instagramInput, apifyToken),
    runActor('compass/crawler-google-places', googleInput, apifyToken),
  ])

  const refreshedAt = new Date().toISOString()
  const rows = mergeMarketingSnapshots(
    mapInstagramResults(instagramRows),
    mapGoogleResults(googleRows),
    refreshedAt,
  )
  await upsertRows(supabaseUrl, serviceRoleKey, rows)

  const updatedCompanyIds = rows.map((row) => row.company_id)
  return json({
    updatedCompanyIds,
    missingCompanyIds: COMPANY_ORDER.filter((id) => !updatedCompanyIds.includes(id)),
    refreshedAt,
  })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders })

  try {
    const supabaseUrl = requiredEnvironment('SUPABASE_URL')
    const serviceRoleKey = requiredEnvironment('SUPABASE_SERVICE_ROLE_KEY')

    if (request.method === 'GET') {
      return json(await readCachedRows(supabaseUrl, serviceRoleKey))
    }

    if (request.method === 'POST') {
      const syncSecret = requiredEnvironment('SYNC_SECRET')
      if (!isAuthorizedSyncRequest(request.headers.get('x-sync-secret') ?? undefined, syncSecret)) {
        return json({ error: 'Unauthorized' }, 401)
      }
      return await syncMarketingData()
    }

    return json({ error: 'Method not allowed' }, 405)
  } catch {
    return json({ error: 'Marketing data operation failed' }, 502)
  }
})
