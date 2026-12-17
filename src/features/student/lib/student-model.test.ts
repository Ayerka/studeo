import { describe, expect, it } from 'vitest';
import { completeTask, dueCards, normalizeAnswer, occursOn, reviewCard } from './student-model';
import type { FlashCard, StudentEntry } from '@/types';

const entry = (payload: StudentEntry['payload'], kind: StudentEntry['kind'] = 'event'): StudentEntry => ({
  id: 'e1',
  subject_id: 's1',
  kind,
  title: 'Wpis',
  payload,
});

describe('normalizeAnswer', () => {
  it('ignores case, accents and surrounding spaces', () => {
    expect(normalizeAnswer('  Zażółć Gęślą Jaźń ')).toBe(normalizeAnswer('zazolc gesla jazn'));
  });
});

describe('reviewCard', () => {
  it('schedules the next review and tracks the attempt', () => {
    const card: FlashCard = { id: 'c1', front: 'Pytanie', back: 'Odpowiedź' };
    const reviewed = reviewCard(card, 'good');

    expect(reviewed.known).toBe(true);
    expect(reviewed.review?.count).toBe(1);
    expect(reviewed.review?.intervalDays).toBe(2);
    expect(Date.parse(reviewed.review?.dueAt || '')).toBeGreaterThan(Date.now());
  });

  it('marks a failed card as unknown and due again soon', () => {
    const reviewed = reviewCard({ id: 'c1', front: 'P', back: 'O', review: { count: 2, intervalDays: 8 } }, 'again');
    expect(reviewed.known).toBe(false);
    expect(reviewed.review?.intervalDays).toBe(0.0069);
    expect(reviewed.review?.count).toBe(3);
  });
});

describe('dueCards', () => {
  it('includes new cards and cards whose review date passed', () => {
    const deck = entry(
      {
        cards: [
          { id: 'new', front: 'Nowa', back: 'A' },
          { id: 'known', front: 'Opanowana', back: 'K', known: true },
          { id: 'past', front: 'Stara', back: 'B', review: { dueAt: '2020-01-01T00:00:00.000Z' } },
          { id: 'future', front: 'Później', back: 'C', review: { dueAt: '2999-01-01T00:00:00.000Z' } },
        ],
      },
      'deck',
    );

    expect(dueCards([deck]).map((item) => item.card.id)).toEqual(['new', 'past']);
  });
});

describe('occursOn', () => {
  it('matches a one-off event only on its date', () => {
    const event = entry({ date: '2026-01-05' });
    expect(occursOn(event, new Date('2026-01-05T12:00:00'))).toBe(true);
    expect(occursOn(event, new Date('2026-01-06T12:00:00'))).toBe(false);
  });

  it('repeats weekly events on the same weekday until the end date', () => {
    const event = entry({ date: '2026-01-05', weekly: true, until: '2026-01-19' });
    expect(occursOn(event, new Date('2026-01-12T12:00:00'))).toBe(true);
    expect(occursOn(event, new Date('2026-01-19T12:00:00'))).toBe(true);
    expect(occursOn(event, new Date('2026-01-26T12:00:00'))).toBe(false);
    expect(occursOn(event, new Date('2026-01-13T12:00:00'))).toBe(false);
  });
});

describe('completeTask', () => {
  it('moves a repeating task to its next occurrence and keeps history', () => {
    const result = completeTask({ due: '2026-01-05', repeat: 'weekly', status: 'todo' });
    expect(result.status).toBe('todo');
    expect(result.due).not.toBe('2026-01-05');
    expect(result.completions).toHaveLength(1);
    expect(result.completions?.[0].due).toBe('2026-01-05');
  });

  it('marks a one-off task as done', () => {
    const result = completeTask({ due: '2026-01-05', repeat: 'none', status: 'todo' });
    expect(result.status).toBe('done');
    expect(result.completedAt).toBeTruthy();
  });
});
