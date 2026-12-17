// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LessonCard } from './LessonCard';
import { LESSONS } from '@/data/courseData';

afterEach(cleanup);

describe('LessonCard', () => {
  it('opens a lesson with the keyboard', () => {
    const onOpen = vi.fn();
    render(<LessonCard lesson={LESSONS[0]} completed={false} onOpen={onOpen} />);
    const card = screen.getByRole('button', { name: `Otwórz lekcję: ${LESSONS[0].title}` });
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onOpen).toHaveBeenCalledWith(LESSONS[0].id);
  });

  it('opens a lesson with a click and shows completion', () => {
    const onOpen = vi.fn();
    render(<LessonCard lesson={LESSONS[0]} completed onOpen={onOpen} />);
    expect(screen.getByText('Ukończona')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: `Otwórz lekcję: ${LESSONS[0].title}` }));
    expect(onOpen).toHaveBeenCalledWith(LESSONS[0].id);
  });
});
