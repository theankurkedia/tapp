// Supabase pauses free-tier projects after 7 days without activity.
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json(
      { error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } },
      { status: 401 }
    );
  }

  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return Response.json(
      {
        error: { code: 'MISCONFIGURED', message: 'Supabase env vars missing' },
      },
      { status: 500 }
    );
  }

  try {
    // Publishable keys (sb_publishable_...) are rejected as a Bearer token; apikey header only.
    const res = await fetch(`${url}/rest/v1/keepalive?select=id&limit=1`, {
      headers: { apikey: key },
    });
    if (!res.ok) {
      return Response.json(
        {
          error: {
            code: 'UPSTREAM_ERROR',
            message: 'Supabase query failed',
            details: { status: res.status },
          },
        },
        { status: 502 }
      );
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      {
        error: {
          code: 'UPSTREAM_UNREACHABLE',
          message: 'Supabase unreachable',
        },
      },
      { status: 502 }
    );
  }
}
