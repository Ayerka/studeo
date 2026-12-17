const json = (error, status, extraHeaders = {}) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store', ...extraHeaders } });

async function readBody(request, limit) {
  const reader = request.body?.getReader();
  const chunks = [];
  let size = 0;

  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  }

  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}

export async function proxyAI(request, route, config, requestFetch = fetch) {
  if (request.method !== 'POST') return json('Użyj POST.', 405, { Allow: 'POST' });

  const auth = request.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return json('Zaloguj się.', 401);

  if (!config?.url || !config?.publishableKey) {
    return json('Usługa Supabase nie została skonfigurowana.', 503);
  }

  let body;
  try {
    body = await readBody(request, route === 'ocr' ? 3_000_000 : 12_000);
  } catch {
    return json('Nie udało się odczytać żądania.', 400);
  }
  if (!body) return json('Za duże żądanie.', 413);

  try {
    const response = await requestFetch(
      `${config.url.replace(/\/+$/, '')}/functions/v1/student-ai/${route}`,
      {
        method: 'POST',
        headers: {
          Authorization: auth,
          apikey: config.publishableKey,
          'Content-Type': 'application/json',
        },
        body,
        signal: AbortSignal.timeout(120_000),
      },
    );

    const headers = {
      'Content-Type': response.headers.get('content-type') || 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    const retryAfter = response.headers.get('retry-after');
    if (retryAfter) headers['Retry-After'] = retryAfter;

    return new Response(response.body, { status: response.status, headers });
  } catch {
    return json('Usługa AI nie odpowiedziała. Spróbuj później.', 502);
  }
}
