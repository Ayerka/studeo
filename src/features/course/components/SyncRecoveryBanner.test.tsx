// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SyncRecoveryBanner } from './SyncRecoveryBanner';

afterEach(cleanup);

const props = () => ({
  hasConflict: false,
  syncStatus: 'Gotowy',
  onDownloadBackup: vi.fn(),
  onRetrySync: vi.fn(),
  onReloadCloud: vi.fn(),
});

describe('SyncRecoveryBanner', () => {
  it('stays hidden when synchronization is healthy', () => {
    const { container } = render(<SyncRecoveryBanner {...props()} />);
    expect(container.innerHTML).toBe('');
  });

  it('offers a retry after a failed save', () => {
    const handlers = props();
    render(<SyncRecoveryBanner {...handlers} syncStatus="Nie zapisano postępu" />);
    expect(screen.getByRole('alert').textContent).toContain('Postęp nie został zsynchronizowany');
    fireEvent.click(screen.getByRole('button', { name: 'Ponów zapis' }));
    expect(handlers.onRetrySync).toHaveBeenCalledTimes(1);
  });

  it('offers a cloud reload on a revision conflict', () => {
    const handlers = props();
    render(<SyncRecoveryBanner {...handlers} hasConflict />);
    expect(screen.getByRole('alert').textContent).toContain('innym urządzeniu');
    fireEvent.click(screen.getByRole('button', { name: 'Wczytaj z chmury' }));
    expect(handlers.onReloadCloud).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Kopia zmian (JSON)' }));
    expect(handlers.onDownloadBackup).toHaveBeenCalledTimes(1);
  });

  it('allows retrying when the cloud state failed to load', () => {
    const handlers = props();
    render(<SyncRecoveryBanner {...handlers} syncStatus="Nie udało się wczytać konta" />);
    expect(screen.getByRole('alert').textContent).toContain('Nie udało się wczytać danych');
    fireEvent.click(screen.getByRole('button', { name: 'Wczytaj ponownie' }));
    expect(handlers.onReloadCloud).toHaveBeenCalledTimes(1);
  });
});
