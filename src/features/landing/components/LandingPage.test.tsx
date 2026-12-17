// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LandingPage } from './LandingPage';

afterEach(cleanup);

const setup = () => {
  const props = { onLogin: vi.fn(), onRegister: vi.fn(), onExploreCourse: vi.fn() };
  render(<LandingPage {...props} />);
  return props;
};

describe('LandingPage', () => {
  it('renders the hero and calls the registration action', () => {
    const props = setup();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dołącz bezpłatnie' }));
    expect(props.onRegister).toHaveBeenCalledTimes(1);
  });

  it('opens login and the demo course', () => {
    const props = setup();
    fireEvent.click(screen.getAllByRole('button', { name: 'Zaloguj się' })[0]);
    expect(props.onLogin).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Zobacz kurs demo/ }));
    expect(props.onExploreCourse).toHaveBeenCalledTimes(1);
  });

  it('switches the hero preview tabs', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /1\. Wgrany PDF/ }));
    expect(screen.getByText('Wyklad_03_Zarzadzanie.pdf')).toBeTruthy();
  });
});
