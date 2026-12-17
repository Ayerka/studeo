import { describe, expect, it } from 'vitest';
import { createStudentBackup, readStudentBackup } from './student-backup';

const file = (content: unknown) =>
  new File([JSON.stringify(content)], 'kopia.json', { type: 'application/json' });

describe('student backup', () => {
  it('exports portable entries without binary paths or attachments', () => {
    const backup = createStudentBackup(
      [{ id: 's1', title: 'Przedmiot', user_id: 'u1' }],
      [{
        id: 'e1',
        subject_id: 's1',
        user_id: 'u1',
        kind: 'material',
        title: 'Materiał',
        payload: {
          path: 'u1/plik.pdf',
          attachments: [{ id: 'a1', role: 'source', name: 'a.pdf', path: 'u1/a.pdf', at: '2026-01-01' }],
          text: 'Treść',
        },
      }],
    );

    expect(backup.subjects[0].user_id).toBeUndefined();
    expect(backup.entries[0].payload.path).toBeUndefined();
    expect(backup.entries[0].payload.attachments).toEqual([]);
    expect(backup.entries[0].payload.fileRemoved).toBe(true);
    expect(backup.entries[0].payload.text).toBe('Treść');
  });

  it('accepts the legacy Cyber od zera backup with a course state', async () => {
    const backup = await readStudentBackup(file({
      app: 'Cyber od zera',
      state: { progress: { done: ['w1-start'] } },
    }));

    expect(backup.app).toBe('Studeo');
    expect(backup.state).toEqual({ progress: { done: ['w1-start'] } });
    expect(backup.subjects).toEqual([]);
    expect(backup.entries).toEqual([]);
  });

  it('rejects unrelated or malformed files', async () => {
    await expect(readStudentBackup(file({ app: 'Inna aplikacja' }))).rejects.toThrow();
    await expect(readStudentBackup(file({ app: 'Studeo', version: 1, state: [] }))).rejects.toThrow();
    await expect(readStudentBackup(new File(['nie json'], 'kopia.json'))).rejects.toThrow();
  });
});
