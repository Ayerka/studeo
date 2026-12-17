// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { sanitizeHtml } from './sanitize';

describe('sanitizeHtml', () => {
  it('keeps formatting used by course content', () => {
    expect(sanitizeHtml('<strong>CIA</strong> i <em>NIST</em>')).toBe('<strong>CIA</strong> i <em>NIST</em>');
  });

  it('removes scripts, event handlers and unsafe URLs', () => {
    const result = sanitizeHtml(
      '<p onclick="alert(1)">Tekst<script>alert(2)</script><img src="x" onerror="alert(3)"><a href="javascript:alert(4)">link</a></p>',
    );
    expect(result).not.toContain('<script');
    expect(result).not.toContain('<img');
    expect(result).not.toContain('onclick');
    expect(result).not.toContain('onerror');
    expect(result).not.toContain('javascript:');
    expect(result).toContain('Tekst');
  });

  it('keeps safe links with rel=noopener', () => {
    const result = sanitizeHtml('<a href="https://example.com" target="_blank">Strona</a>');
    expect(result).toContain('href="https://example.com"');
    expect(result).toContain('rel="noopener noreferrer"');
    expect(result).not.toContain('target=');
  });
});
