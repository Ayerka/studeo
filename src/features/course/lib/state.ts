import type { Lesson, GlossaryItem, ProgressState } from '@/types';

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

export function normalizeProgress(
  raw: unknown,
  lessons: Lesson[] = [],
  glossary: GlossaryItem[] = [],
): ProgressState {
  const source = asRecord(raw);
  const lessonIds = new Set(lessons.map((lesson) => lesson.id));
  const glossaryTerms = new Set(glossary.map((item) => item[0]));

  const done = Array.isArray(source.done)
    ? source.done.filter((id): id is string => typeof id === 'string' && lessonIds.has(id))
    : [];

  const flashKnown = Array.isArray(source.flashKnown)
    ? source.flashKnown.filter((term): term is string => typeof term === 'string' && glossaryTerms.has(term))
    : [];

  const examBest = typeof source.examBest === 'number' && Number.isFinite(source.examBest)
    ? Math.max(0, Math.min(100, Math.round(source.examBest)))
    : 0;

  const examCount = typeof source.examCount === 'number' && Number.isFinite(source.examCount)
    ? Math.max(0, Math.round(source.examCount))
    : 0;

  const quizScores: Record<string, { total: number; correct: number }> = {};
  for (const [key, value] of Object.entries(asRecord(source.quizScores))) {
    if (!lessonIds.has(key)) continue;
    const score = asRecord(value);
    const total = typeof score.total === 'number' && Number.isFinite(score.total) ? Math.max(0, score.total) : 0;
    const correct = typeof score.correct === 'number' && Number.isFinite(score.correct)
      ? Math.max(0, Math.min(total, score.correct))
      : 0;
    quizScores[key] = { total, correct };
  }

  return { done, flashKnown, examBest, examCount, quizScores };
}

export function safeAnswers(rawQuiz: unknown, lessons: Lesson[] = []) {
  const answers: Record<string, number> = {};
  const shown: Record<string, boolean> = {};

  const source = asRecord(rawQuiz);
  if (!Object.keys(source).length) return { answers, shown };

  const rawAnswers = asRecord(source.answers);
  const rawShown = asRecord(source.shown);

  for (const lesson of lessons) {
    lesson.quiz.forEach((question, index) => {
      const key = `${lesson.id}-${index}`;
      const answer = rawAnswers[key];
      if (typeof answer === 'number' && Number.isInteger(answer) && answer >= 0 && answer < question.options.length) {
        answers[key] = answer;
      }
      if (typeof rawShown[key] === 'boolean') {
        shown[key] = rawShown[key];
      }
    });
  }

  return { answers, shown };
}
