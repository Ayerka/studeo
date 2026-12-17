import { describe, expect, it, vi } from 'vitest';
import { proxyAI } from './proxy.js';

const config = { url: 'https://example.supabase.co', publishableKey: 'public-key' };

const request = (body = '{}', method = 'POST', auth = 'Bearer token') => {
  const options = {
    method,
    headers: auth
      ? { Authorization: auth, 'Content-Type': 'application/json' }
      : { 'Content-Type': 'application/json' },
  };
  if (method === 'POST') options.body = body;
  return new Request('https://app.example/api/study', options);
};

describe('proxyAI', () => {
  it('rejects unsupported methods and missing authentication', async () => {
    const upstream = vi.fn();
    expect((await proxyAI(request('{}', 'GET'), 'study', config, upstream)).status).toBe(405);
    expect((await proxyAI(request('{}', 'POST', ''), 'study', config, upstream)).status).toBe(401);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('reports missing Supabase configuration', async () => {
    const response = await proxyAI(request(), 'study', { url: '', publishableKey: '' }, vi.fn());
    expect(response.status).toBe(503);
  });

  it('limits the request body before forwarding', async () => {
    const upstream = vi.fn();
    const response = await proxyAI(request(JSON.stringify({ text: 'x'.repeat(13_000) })), 'study', config, upstream);
    expect(response.status).toBe(413);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('forwards the body and keeps the upstream status', async () => {
    const upstream = vi.fn(async () => Response.json({ answer: 'ok' }, { status: 200 }));
    const response = await proxyAI(request(JSON.stringify({ question: 'Pytanie' })), 'task-help', config, upstream);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ answer: 'ok' });
    expect(upstream).toHaveBeenCalledTimes(1);
    const [url, init] = upstream.mock.calls[0];
    expect(url).toBe('https://example.supabase.co/functions/v1/student-ai/task-help');
    expect(init.headers.Authorization).toBe('Bearer token');
    expect(init.headers.apikey).toBe('public-key');
  });

  it('returns 502 when the upstream fails', async () => {
    const response = await proxyAI(request(), 'study', config, vi.fn(async () => { throw new Error('network'); }));
    expect(response.status).toBe(502);
  });
});
