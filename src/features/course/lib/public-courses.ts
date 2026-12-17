import type { SupabaseClient } from '@supabase/supabase-js';
import type { GlossaryItem, Lesson, PublicCourse, QuizQuestion } from '@/types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isLesson = (value: unknown): value is Lesson => {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.track === 'number' &&
    Array.isArray(value.sections) &&
    value.sections.every((section) => isRecord(section) && Array.isArray(section.paragraphs)) &&
    Array.isArray(value.quiz)
  );
};

const isGlossaryItem = (value: unknown): value is GlossaryItem =>
  Array.isArray(value) && value.length === 2 && value.every((item) => typeof item === 'string');

const isQuestion = (value: unknown): value is QuizQuestion =>
  isRecord(value) &&
  typeof value.q === 'string' &&
  Array.isArray(value.options) &&
  value.options.every((option) => typeof option === 'string');

const normalizeLesson = (lesson: Lesson): Lesson => ({
  ...lesson,
  subtitle: typeof lesson.subtitle === 'string' ? lesson.subtitle : '',
  slides: typeof lesson.slides === 'string' ? lesson.slides : '',
  icon: typeof lesson.icon === 'string' ? lesson.icon : '',
  remember: typeof lesson.remember === 'string' ? lesson.remember : '',
  example: typeof lesson.example === 'string' ? lesson.example : '',
  pitfalls: typeof lesson.pitfalls === 'string' ? lesson.pitfalls : '',
  visual: typeof lesson.visual === 'string' ? lesson.visual : null,
  sections: lesson.sections.map((section) => ({
    title: typeof section.title === 'string' ? section.title : '',
    paragraphs: Array.isArray(section.paragraphs)
      ? section.paragraphs.filter((paragraph) => typeof paragraph === 'string')
      : [],
    ...(Array.isArray(section.bullets)
      ? { bullets: section.bullets.filter((bullet) => typeof bullet === 'string') }
      : {}),
  })),
  quiz: lesson.quiz.filter(isQuestion).map((question) => ({
    ...question,
    why: typeof question.why === 'string' ? question.why : '',
  })),
});

export function normalizePublicCourse(raw: unknown): PublicCourse | null {
  if (!isRecord(raw)) return null;
  const content = raw.content;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.slug !== 'string' ||
    typeof raw.title !== 'string' ||
    typeof raw.description !== 'string' ||
    !isRecord(content) ||
    !Array.isArray(content.lessons) ||
    !Array.isArray(content.glossary) ||
    !Array.isArray(content.lectureMulti)
  ) {
    return null;
  }

  const lessons = content.lessons.filter(isLesson);
  if (!lessons.length) return null;

  return {
    id: raw.id,
    slug: raw.slug,
    title: raw.title,
    description: raw.description,
    content: {
      lessons: lessons.map(normalizeLesson),
      glossary: content.glossary.filter(isGlossaryItem),
      lectureMulti: content.lectureMulti
        .filter(isQuestion)
        .map((question) => ({ ...question, why: typeof question.why === 'string' ? question.why : '' })),
    },
    published: raw.published === true,
    sort_order: typeof raw.sort_order === 'number' ? raw.sort_order : 0,
  };
}

export async function listPublishedCourses(client: SupabaseClient): Promise<PublicCourse[]> {
  const { data, error } = await client
    .from('public_courses')
    .select('id,slug,title,description,content,published,sort_order,created_at,updated_at')
    .eq('published', true)
    .order('sort_order', { ascending: true })
    .order('title', { ascending: true });

  if (error) throw error;

  return (data ?? [])
    .map(normalizePublicCourse)
    .filter((course): course is PublicCourse => course !== null);
}
