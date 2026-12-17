import { describe, expect, it } from 'vitest';
import { normalizeProgress, safeAnswers } from './state';
import type { Lesson } from '@/types';

const lesson: Lesson = {
  id: 'l1',
  track: 1,
  title: 'Lekcja',
  subtitle: '',
  slides: '',
  icon: '',
  sections: [],
  remember: '',
  example: '',
  pitfalls: '',
  visual: null,
  quiz: [
    { q: 'Pytanie', options: ['A', 'B'], answer: 1, why: '' },
  ],
};

describe('normalizeProgress', () => {
  it('keeps only known lessons and glossary terms and clamps scores', () => {
    const result = normalizeProgress(
      {
        done: ['l1', 'unknown', 42],
        flashKnown: ['CIA', 'obce'],
        examBest: 140,
        examCount: -3,
        quizScores: {
          l1: { total: 4, correct: 9 },
          obcy: { total: 4, correct: 2 },
        },
      },
      [lesson],
      [['CIA', 'Poufność, integralność, dostępność']],
    );

    expect(result.done).toEqual(['l1']);
    expect(result.flashKnown).toEqual(['CIA']);
    expect(result.examBest).toBe(100);
    expect(result.examCount).toBe(0);
    expect(result.quizScores).toEqual({ l1: { total: 4, correct: 4 } });
  });

  it('returns an empty state for invalid input', () => {
    expect(normalizeProgress(null)).toEqual({
      done: [],
      flashKnown: [],
      examBest: 0,
      examCount: 0,
      quizScores: {},
    });
  });
});

describe('safeAnswers', () => {
  it('accepts only answers pointing at existing options', () => {
    expect(
      safeAnswers({ answers: { 'l1-0': 1, 'l1-1': 0, 'l1-x': 1 }, shown: { 'l1-0': true, other: true } }, [lesson]),
    ).toEqual({ answers: { 'l1-0': 1 }, shown: { 'l1-0': true } });
  });

  it('rejects non-object input', () => {
    expect(safeAnswers('nope', [lesson])).toEqual({ answers: {}, shown: {} });
  });
});
