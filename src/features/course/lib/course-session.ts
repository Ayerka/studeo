import { LECTURE_MULTI } from '@/data/courseData';
import { SECURITY_PLUS } from '@/data/security-plus';
import { safeAnswers } from './state';
import type {
  ExamAnswer,
  GlossaryItem,
  Lesson,
  ProgressState,
  QuizQuestion,
} from '@/types';

const EXAM_TYPES = new Set(['all', 'sec10', 'sec20', 'sec30']);

export interface ExamQuestionRef {
  lesson?: string;
  index?: number;
  lectureId?: string;
  securityId?: string;
}

export interface ExamHistoryEntry {
  at: string;
  type?: string;
  correct: number;
  total: number;
  pct: number;
}

/** Snapshot zapisywany w learning_state. */
export interface CourseSessionState {
  progress: ProgressState;
  quiz: { answers: Record<string, number>; shown: Record<string, boolean> };
  flashIndex: number;
  exam: {
    questions: ExamQuestionRef[];
    answers: (ExamAnswer | undefined)[];
    index: number;
    type: string;
    active: boolean;
  };
  history: ExamHistoryEntry[];
}

/** Wartości przywrócone do bieżącej sesji kursu. */
export interface RestoredCourseSession {
  progress: ProgressState;
  quiz: { answers: Record<string, number>; shown: Record<string, boolean> };
  flashIndex: number;
  examType: string;
  examQuestions: QuizQuestion[];
  examAnswers: (ExamAnswer | undefined)[];
  examIndex: number;
  examActive: boolean;
  history: ExamHistoryEntry[];
}

interface SessionSources {
  lessons: Lesson[];
  glossary: GlossaryItem[];
  lectureMulti: QuizQuestion[];
}

export function resolveExamQuestion(
  reference: ExamQuestionRef | null | undefined,
  sources: Pick<SessionSources, 'lessons' | 'lectureMulti'> = { lessons: [], lectureMulti: LECTURE_MULTI },
): QuizQuestion | null {
  if (reference && typeof reference.lectureId === 'string') {
    return sources.lectureMulti.find((question) => question.id === reference.lectureId) || null;
  }
  if (reference && typeof reference.securityId === 'string') {
    return SECURITY_PLUS.find((question) => question.id === reference.securityId) || null;
  }
  if (!reference || typeof reference.lesson !== 'string' || !Number.isInteger(reference.index)) return null;
  const lesson = sources.lessons.find((item) => item.id === reference.lesson);
  const index = reference.index as number;
  const question = lesson?.quiz[index];
  return question ? { ...question, lesson: lesson.id, lessonTitle: lesson.title, lessonIndex: index } : null;
}

export function restoreCourseSession(
  raw: Partial<CourseSessionState> | null | undefined,
  progress: ProgressState,
  sources: SessionSources,
): RestoredCourseSession {
  const quiz = safeAnswers(raw?.quiz, sources.lessons);
  const examRaw: Partial<CourseSessionState['exam']> = raw?.exam ?? {};
  const examQuestions = Array.isArray(examRaw.questions)
    ? examRaw.questions
        .map((reference) => resolveExamQuestion(reference, sources))
        .filter((question): question is QuizQuestion => Boolean(question))
        .slice(0, 30)
    : [];

  const examAnswers = examQuestions.map((question, index): ExamAnswer | undefined => {
    const answer = examRaw.answers?.[index];
    const selected = Array.isArray(answer?.answer) ? answer.answer : [answer?.answer];
    if (
      !selected.length ||
      !selected.every((choice) => Number.isInteger(choice) && Number(choice) >= 0 && Number(choice) < question.options.length)
    ) return undefined;

    const normalized = [...new Set(selected as number[])];
    if (question.answers && !Array.isArray(answer?.answer)) return undefined;
    if (!question.answers && normalized.length !== 1) return undefined;
    return { answer: question.answers ? normalized : normalized[0], shown: answer?.shown === true };
  });

  const examTypes = new Set([...EXAM_TYPES, ...sources.lessons.map((lesson) => String(lesson.track))]);
  const examType = typeof examRaw.type === 'string' && examTypes.has(examRaw.type) ? examRaw.type : 'all';
  const requestedIndex = Number.isInteger(examRaw.index) ? examRaw.index as number : 0;

  return {
    progress,
    quiz,
    flashIndex: Number.isInteger(raw?.flashIndex)
      ? Math.max(0, Math.min(raw?.flashIndex as number, Math.max(0, sources.glossary.length - 1)))
      : 0,
    examType,
    examQuestions,
    examAnswers,
    examIndex: examQuestions.length ? Math.max(0, Math.min(requestedIndex, examQuestions.length - 1)) : 0,
    examActive: examRaw.active === true && examQuestions.length > 0,
    history: Array.isArray(raw?.history)
      ? raw.history.filter((entry): entry is ExamHistoryEntry =>
          Boolean(entry) && typeof entry === 'object' && typeof entry.at === 'string' &&
          Number.isFinite(entry.correct) && Number.isFinite(entry.total) && Number.isFinite(entry.pct))
          .slice(-100)
      : [],
  };
}

export function serializeCourseSession(input: {
  progress: ProgressState;
  quizAnswers: Record<string, number>;
  quizShown: Record<string, boolean>;
  flashIndex: number;
  examType: string;
  questions: QuizQuestion[];
  answers: (ExamAnswer | undefined)[];
  examIndex: number;
  examActive: boolean;
  history: ExamHistoryEntry[];
  lessons: Lesson[];
}): CourseSessionState {
  const questionRefs: ExamQuestionRef[] = input.questions.map((question) => {
    if (question.id?.startsWith('lecture-multi-')) return { lectureId: question.id };
    if (question.id && SECURITY_PLUS.some((item) => item.id === question.id)) return { securityId: question.id };
    const lesson = input.lessons.find((item) => item.id === question.lesson);
    return {
      lesson: question.lesson || '',
      index: typeof question.lessonIndex === 'number'
        ? question.lessonIndex
        : lesson?.quiz.findIndex((item) => item.q === question.q) ?? -1,
    };
  });

  return {
    progress: input.progress,
    quiz: { answers: input.quizAnswers, shown: input.quizShown },
    flashIndex: input.flashIndex,
    exam: {
      questions: questionRefs,
      answers: input.answers,
      index: input.examIndex,
      type: input.examType,
      active: input.examActive,
    },
    history: input.history.slice(-100),
  };
}
