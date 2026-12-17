import { describe, expect, it } from 'vitest';
import { normalizePublicCourse } from './public-courses';

const lesson = {
  id: 'l1',
  track: 1,
  title: 'Lekcja',
  subtitle: '',
  slides: '',
  icon: '',
  sections: [{ title: 'Wstęp', paragraphs: ['Treść'] }],
  remember: '',
  example: '',
  pitfalls: '',
  quiz: [{ q: 'Pytanie?', options: ['A', 'B'], answer: 0, why: 'Bo A.' }],
  visual: null,
};

const course = {
  id: 'c1',
  slug: 'kurs',
  title: 'Kurs',
  description: 'Opis',
  published: true,
  sort_order: 5,
  content: {
    lessons: [lesson, { id: 'broken' }],
    glossary: [['CIA', 'Poufność'], ['za krótko'], 'nie'],
    lectureMulti: [{ q: 'Pytanie?', options: ['A'], why: 'Bo A.' }, { q: 'Zepsute' }],
  },
};

describe('normalizePublicCourse', () => {
  it('keeps valid lessons and drops malformed content', () => {
    const normalized = normalizePublicCourse(course);
    expect(normalized).not.toBeNull();
    expect(normalized?.content.lessons).toHaveLength(1);
    expect(normalized?.content.glossary).toEqual([['CIA', 'Poufność']]);
    expect(normalized?.content.lectureMulti).toHaveLength(1);
    expect(normalized?.sort_order).toBe(5);
  });

  it('rejects a course without any valid lesson', () => {
    expect(normalizePublicCourse({ ...course, content: { ...course.content, lessons: [{ id: 'x' }] } })).toBeNull();
  });

  it('rejects non-object input', () => {
    expect(normalizePublicCourse(null)).toBeNull();
    expect(normalizePublicCourse('kurs')).toBeNull();
    expect(normalizePublicCourse([])).toBeNull();
  });
});
