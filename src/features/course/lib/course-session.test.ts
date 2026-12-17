import { describe, expect, it } from 'vitest';
import { LESSONS, GLOSSARY, LECTURE_MULTI } from '@/data/courseData';
import { normalizeProgress } from './state';
import { restoreCourseSession, serializeCourseSession } from './course-session';

const sources = { lessons: LESSONS, glossary: GLOSSARY, lectureMulti: LECTURE_MULTI };
const progress = normalizeProgress({ done: [LESSONS[0].id] }, LESSONS, GLOSSARY);

describe('course session', () => {
  it('round-trips a lesson quiz question', () => {
    const question = LESSONS[0].quiz[0];
    const state = serializeCourseSession({
      progress,
      quizAnswers: { [`${LESSONS[0].id}-0`]: 0 },
      quizShown: { [`${LESSONS[0].id}-0`]: true },
      flashIndex: 3,
      examType: '1',
      questions: [{ ...question, lesson: LESSONS[0].id }],
      answers: [{ answer: 0, shown: true }],
      examIndex: 0,
      examActive: true,
      history: [],
      lessons: LESSONS,
    });

    const restored = restoreCourseSession(state, progress, sources);
    expect(restored.quiz.answers).toEqual({ [`${LESSONS[0].id}-0`]: 0 });
    expect(restored.flashIndex).toBe(3);
    expect(restored.examType).toBe('1');
    expect(restored.examActive).toBe(true);
    expect(restored.examQuestions[0].q).toBe(question.q);
  });

  it('drops answers pointing outside the option list', () => {
    const question = LESSONS[0].quiz[0];
    const state = serializeCourseSession({
      progress,
      quizAnswers: {},
      quizShown: {},
      flashIndex: 0,
      examType: 'all',
      questions: [{ ...question, lesson: LESSONS[0].id }],
      answers: [{ answer: 999 }],
      examIndex: 0,
      examActive: true,
      history: [],
      lessons: LESSONS,
    });

    const restored = restoreCourseSession(state, progress, sources);
    expect(restored.examAnswers).toEqual([undefined]);
  });

  it('clamps the flashcard index and ignores malformed history', () => {
    const restored = restoreCourseSession(
      {
        flashIndex: 9999,
        history: [{ at: '2026-01-01', correct: 2, total: 3, pct: 67 }, { at: 1 }, null] as never,
      },
      progress,
      sources,
    );

    expect(restored.flashIndex).toBe(GLOSSARY.length - 1);
    expect(restored.history).toHaveLength(1);
    expect(restored.history[0].pct).toBe(67);
  });

  it('does not resume an exam without questions', () => {
    const restored = restoreCourseSession(
      { exam: { questions: [], answers: [], index: 5, type: 'all', active: true } },
      progress,
      sources,
    );
    expect(restored.examActive).toBe(false);
    expect(restored.examIndex).toBe(0);
  });
});
