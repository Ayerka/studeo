import { describe, expect, it } from 'vitest';
import { createCsp, createSecurityHeaders } from './headers.js';

describe('Worker security headers', () => {
  it('allows only the configured Supabase project', () => {
    const csp = createCsp('https://example.supabase.co');
    expect(csp).toContain('connect-src \'self\' https://example.supabase.co wss://example.supabase.co');
    expect(csp).toContain('media-src \'self\' blob: https://example.supabase.co');
    expect(csp).not.toContain('*');
  });

  it('does not trust arbitrary HTTPS origins', () => {
    const csp = createCsp('https://evil.example.com');
    expect(csp).toContain("connect-src 'self';");
    expect(csp).not.toContain('evil.example.com');
  });

  it('adds frame-ancestors only to the HTTP header policy', () => {
    expect(createCsp('https://example.supabase.co')).not.toContain('frame-ancestors');
    expect(createSecurityHeaders('https://example.supabase.co')['Content-Security-Policy']).toContain("frame-ancestors 'none'");
  });

  it('includes the remaining hardening headers', () => {
    const headers = createSecurityHeaders('');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Strict-Transport-Security']).toContain('max-age=');
    expect(headers['Referrer-Policy']).toBe('no-referrer');
  });

  it('accepts local Supabase during development', () => {
    const csp = createCsp('http://localhost:54321');
    expect(csp).toContain('http://localhost:54321');
  });
});
