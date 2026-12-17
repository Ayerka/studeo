import { describe, expect, it } from 'vitest';
import { correctChoices, examScore, isExamQuestionCorrect, selectedChoices } from './exam';
import type { QuizQuestion } from '@/types';

const single: QuizQuestion = { q: 'Jedna odpowiedź?', options: ['A', 'B', 'C'], answer: 1, why: '' };
const multi: QuizQuestion = { q: 'Wiele odpowiedzi?', options: ['A', 'B', 'C', 'D'], answers: [0, 2], why: '' };

describe('exam helpers', () => {
  it('normalizes correct and selected answers', () => {
    expect(correctChoices(single)).toEqual([1]);
    expect(correctChoices(multi)).toEqual([0, 2]);
    expect(selectedChoices({ answer: 2 })).toEqual([2]);
    expect(selectedChoices({ answer: [2, 0] })).toEqual([2, 0]);
    expect(selectedChoices(undefined)).toEqual([]);
  });

  it('requires the exact set for multiple answers', () => {
    expect(isExamQuestionCorrect(single, { answer: 1 })).toBe(true);
    expect(isExamQuestionCorrect(single, { answer: 0 })).toBe(false);
    expect(isExamQuestionCorrect(multi, { answer: [0, 2] })).toBe(true);
    expect(isExamQuestionCorrect(multi, { answer: [2, 0] })).toBe(true);
    expect(isExamQuestionCorrect(multi, { answer: [0] })).toBe(false);
    expect(isExamQuestionCorrect(multi, { answer: [0, 1, 2] })).toBe(false);
  });

  it('scores a set and handles an empty exam', () => {
    const score = examScore([single, multi], [{ answer: 1 }, { answer: [0] }]);
    expect(score).toEqual({ correct: 1, total: 2, pct: 50 });
    expect(examScore([], [])).toEqual({ correct: 0, total: 0, pct: 0 });
  });
});
