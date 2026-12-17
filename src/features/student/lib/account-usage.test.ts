import { describe, expect, it } from 'vitest';
import { fileReferences, gb } from './account-usage';
import type { StudentEntry } from '@/types';

describe('gb', () => {
  it('formats plan limits in decimal units', () => {
    expect(gb(0)).toBe('0 MB');
    expect(gb(20_000_000_000)).toBe('20.0 GB');
    expect(gb(5_000_000_000)).toBe('5.0 GB');
    expect(gb(1_500_000)).toBe('2 MB');
    expect(gb(500_000)).toBe('500 KB');
  });
});

describe('fileReferences', () => {
  it('finds entries using a path directly or as an attachment', () => {
    const entries: StudentEntry[] = [
      { id: 'a', subject_id: 's', kind: 'material', title: 'A', payload: { path: 'u/1.pdf' } },
      {
        id: 'b',
        subject_id: 's',
        kind: 'task',
        title: 'B',
        payload: { attachments: [{ id: 'x', role: 'source', name: 'x.pdf', path: 'u/x.pdf', at: '2026-01-01' }] },
      },
      { id: 'c', subject_id: 's', kind: 'note', title: 'C', payload: { text: 'bez pliku' } },
    ];

    expect(fileReferences(entries, 'u/1.pdf').map((entry) => entry.id)).toEqual(['a']);
    expect(fileReferences(entries, 'u/x.pdf').map((entry) => entry.id)).toEqual(['b']);
    expect(fileReferences(entries, 'u/nie-ma.pdf')).toEqual([]);
  });
});
