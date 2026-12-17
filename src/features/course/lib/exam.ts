import type { ExamAnswer, QuizQuestion } from '@/types';

export function correctChoices(question: QuizQuestion): number[] {
  if (Array.isArray(question.answers)) return question.answers;
  if (Number.isInteger(question.answer)) return [question.answer as number];
  return [];
}

export function selectedChoices(answer?: ExamAnswer): number[] {
  if (Array.isArray(answer?.answer)) return answer.answer;
  if (typeof answer?.answer === 'number') return [answer.answer];
  return [];
}

export function isExamQuestionCorrect(question: QuizQuestion, answer?: ExamAnswer): boolean {
  const selected = selectedChoices(answer);
  const correct = correctChoices(question);
  return selected.length === correct.length && correct.every((choice) => selected.includes(choice));
}

export function examScore(questions: QuizQuestion[], answers: (ExamAnswer | undefined)[]) {
  const correct = questions.filter((question, index) => isExamQuestionCorrect(question, answers[index])).length;
  const total = questions.length;
  return { correct, total, pct: total ? Math.round((correct / total) * 100) : 0 };
}
