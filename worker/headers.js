// Nagłówki bezpieczeństwa ustawiane przez Workera dla każdej odpowiedzi.
// Workers nie przetwarzają public/_headers, więc to jest źródło prawdy dla wdrożenia.
// Polityka musi odpowiadać meta CSP w index.html (tylko build produkcyjny).
function supabaseOrigin(supabaseUrl) {
  try {
    const url = new URL(supabaseUrl);
    const isSupabase = url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.supabase.in');
    const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !isLocal) || (url.protocol === 'https:' && !isSupabase)) return '';
    return url.origin;
  } catch {
    return '';
  }
}

export function createCsp(supabaseUrl, includeFrameAncestors = false) {
  const origin = supabaseOrigin(supabaseUrl);
  const socket = origin ? origin.replace(/^http/, 'ws') : '';
  const connect = origin ? ` ${origin} ${socket}` : '';
  const media = origin ? ` ${origin}` : '';
  return `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:${media}; connect-src 'self'${connect}; worker-src 'self' blob:; media-src 'self' blob:${media}; object-src 'none'; base-uri 'self'; form-action 'self'${includeFrameAncestors ? "; frame-ancestors 'none'" : ''}`;
}

export function createSecurityHeaders(supabaseUrl) {
  return {
    'Content-Security-Policy': createCsp(supabaseUrl, true),
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=(self)',
    'Cross-Origin-Opener-Policy': 'same-origin',
  };
}
