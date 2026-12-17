import { describe, expect, it } from 'vitest';
import { addDays, addMonths, dateKey, isDateKey, weekdayOf } from './date';

describe('date helpers', () => {
  it('uses the Europe/Warsaw calendar day regardless of the device time zone', () => {
    expect(dateKey(new Date('2026-01-01T23:30:00Z'))).toBe('2026-01-02');
    expect(dateKey(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02');
  });

  it('adds days across a daylight-saving change', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
  });

  it('adds months while clamping to the last day', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
  });

  it('keeps weekdays stable for a date key', () => {
    expect(weekdayOf('2026-01-05')).toBe(1); // poniedziałek
    expect(weekdayOf('2026-01-11')).toBe(0); // niedziela
  });

  it('validates date keys', () => {
    expect(isDateKey('2026-12-31')).toBe(true);
    expect(isDateKey('31.12.2026')).toBe(false);
    expect(isDateKey(20261231)).toBe(false);
  });
});
