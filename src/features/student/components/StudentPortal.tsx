import React, { useEffect, useState } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  completeTask,
  makeStudy,
  parseManualCards,
  reviewCard,
  validateEvent,
} from '../lib/student-model';
import type { ProgressState, StudentEntry, StudentSubject } from '@/types';
import { useStudentData } from '../hooks/useStudentData';
import { useStudentNavigation } from '../hooks/useStudentNavigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StudentDashboard } from './StudentDashboard';
import { StudentSubjectsView } from './StudentSubjectsView';
import { StudentTasksView, type StudentTaskStatus } from './StudentTasksView';
import {
  StudentEditor,
  type StudentEditorKind,
  type StudentEditorValues,
} from './StudentEditor';
import {
  StudentPortalShell,
} from '@/features/student/components/layout/StudentPortalShell';
import type { StudentView } from '../types';
import { StudentSubjectWorkspace, type StudentSubjectSection } from './StudentSubjectWorkspace';
import { uploadStudentFile } from '../lib/student-storage';
import { createStudentBackup, readStudentBackup } from '../lib/student-backup';
import { StudentEntryView } from './StudentEntryView';
import { StudentMaterialViewer } from './StudentMaterialViewer';
import { StudentReviewsView } from './StudentReviewsView';
import { StudentCalendarView } from './StudentCalendarView';
import { StudentNotesView } from './StudentNotesView';
import { StudentArchiveView } from './StudentArchiveView';
import { StudentPlanView } from './StudentPlanView';
import { AvailableCoursesView } from './AvailableCoursesView';
import { StudentCourseLibraryView } from './StudentCourseLibraryView';
import type { PublicCourse } from '@/types';
import { dateKey } from '@/lib/date';

interface StudentPortalProps {
  client: SupabaseClient;
  user: User;
  builtinProgress: ProgressState;
  onOpenCourse: () => void;
  onOpenProfile: () => void;
  onLogout: () => Promise<void>;
  onEntriesChange?: (entries: StudentEntry[]) => void;
  courseState?: Record<string, unknown>;
  onImportCourse?: (backup: Record<string, unknown>) => void;
}

export const StudentPortal: React.FC<StudentPortalProps> = ({
  client,
  user,
  builtinProgress,
  onOpenCourse,
  onOpenProfile,
  onLogout,
  onEntriesChange,
  courseState,
  onImportCourse,
}) => {
  const data = useStudentData(client, user);
  const navigation = useStudentNavigation();

  const view = navigation.view;
  const setView = navigation.setView;

  const subjectId = navigation.subjectId;
  const selectedEntryId = navigation.entryId;
  const [subjectSection, setSubjectSection] = useState<StudentSubjectSection>('course');
  const [reviewStartCardId, setReviewStartCardId] = useState<string | null>(null);
  const [entryReturnPath, setEntryReturnPath] = useState('/student/subjects');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const [editorKind, setEditorKind] = useState<StudentEditorKind | null>(null);
  const [editingEntry, setEditingEntry] = useState<StudentEntry | null>(null);
  const [editingSubject, setEditingSubject] = useState<StudentSubject | null>(null);
  const [editorReturnPath, setEditorReturnPath] = useState('/student');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [messageError, setMessageError] = useState(false);
  const [autoBuildCourse, setAutoBuildCourse] = useState(false);

  useEffect(() => {
    onEntriesChange?.(data.entries);
  }, [data.entries, onEntriesChange]);

  const activeSubjects = data.subjects.filter((subject) => !subject.archived);
  const activeSubjectIds = new Set(activeSubjects.map((subject) => subject.id));

  const activeEntries = data.entries.filter(
    (entry) =>
      !entry.archived &&
      !entry.payload.courseSnapshot &&
      activeSubjectIds.has(entry.subject_id),
  );

  const currentSubject =
    activeSubjects.find((subject) => subject.id === subjectId) ?? null;
  const selectedEntry = data.entries.find((entry) => entry.id === selectedEntryId) ?? null;

  useEffect(() => {
    let active = true;
    setAudioUrl(null);
    if (view === 'entry' && selectedEntry?.kind === 'audio' && selectedEntry.payload.path) {
      void client.storage.from('student-private')
        .createSignedUrl(selectedEntry.payload.path, 60 * 60)
        .then(({ data: signed, error }) => {
          if (active && !error) setAudioUrl(signed.signedUrl);
        });
    }
    return () => { active = false; };
  }, [client, selectedEntry?.id, selectedEntry?.kind, selectedEntry?.payload.path, view]);

  const notify = (text: string, isError = false) => {
    setMessage(text);
    setMessageError(isError);
  };

  useEffect(() => {
    if (!message || busy) return;
    const timer = window.setTimeout(() => setMessage(''), messageError ? 10_000 : 5_000);
    return () => window.clearTimeout(timer);
  }, [message, messageError, busy]);

  const run = async (operation: () => Promise<void>) => {
    if (busy) return;

    setBusy(true);
    notify('Przetwarzam…');

    try {
      await operation();
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Wystąpił nieznany błąd.';

      notify(errorMessage, true);
    } finally {
      setBusy(false);
    }
  };

  const clearEditor = () => {
    setEditorKind(null);
    setEditingEntry(null);
    setEditingSubject(null);
  };

  const openSubject = (id: string) => {
    setSubjectSection('course');
    setAutoBuildCourse(false);
    clearEditor();
    navigation.openSubject(id);

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const beginEditor = (
    kind: StudentEditorKind,
    entry: StudentEntry | null = null,
    subject: StudentSubject | null = null,
  ) => {
    if (kind !== 'subject' && activeSubjects.length === 0) {
      notify('Najpierw dodaj przedmiot.', true);
      return;
    }

    setEditingEntry(entry);
    setEditingSubject(subject);
    setEditorReturnPath(window.location.pathname);
    setEditorKind(kind);
    navigation.openEditor();
  };

  const cancelEditor = () => {
    clearEditor();
    navigation.goTo(editorReturnPath);
  };

  const updateTaskStatus = (
    entry: StudentEntry,
    status: StudentTaskStatus,
  ) => {
    void run(async () => {
      const payload =
        status === 'done'
          ? completeTask({ ...entry.payload, status })
          : { ...entry.payload, status, completedAt: null };

      await data.saveEntry({
        ...entry,
        payload,
      });

      notify('Status zadania został zaktualizowany.');
    });
  };

  const handleEditorSubmit = async (values: StudentEditorValues) => {
    if (!editorKind) {
      notify('Nie wybrano typu wpisu.', true);
      return;
    }

    await run(async () => {
      if (editorKind === 'subject') {
        const saved = await data.saveSubject({
          id: editingSubject?.id || undefined,
          title: values.title.trim(),
        });

        if (!editingSubject) setSubjectSection('course');
        clearEditor();
        navigation.openSubject(saved.id);
        notify('Przedmiot został zapisany.');
        return;
      }

      if (!values.subjectId) {
        throw new Error('Wybierz przedmiot.');
      }

      let payload: StudentEntry['payload'] = { ...editingEntry?.payload };

      if (editorKind === 'note') {
        payload = { ...payload, text: values.text, workNotes: values.workNotes };
      } else if (editorKind === 'event') {
        payload = validateEvent({
          date: values.date,
          until: values.until,
          start: values.start,
          end: values.end,
          weekly: values.weekly,
          address: values.address,
          room: values.room,
          building: values.building,
          description: values.description,
        });
      } else if (editorKind === 'task') {
        const pending = [
          ...values.sourceFiles.map((file) => ({ file, role: 'source' as const })),
          ...values.submissionFiles.map((file) => ({ file, role: 'submission' as const })),
        ];
        const attachments = [...(editingEntry?.payload.attachments ?? [])];
        if (attachments.length + pending.length > 20) {
          throw new Error('Zadanie może mieć maksymalnie 20 załączników.');
        }
        for (const { file, role } of pending) {
          if (!/\.(pdf|docx?|pptx?|xlsx?|txt|md|csv|png|jpe?g)$/i.test(file.name)) {
            throw new Error('Nieobsługiwany format załącznika.');
          }
          attachments.push({
            id: crypto.randomUUID(),
            role,
            name: file.name,
            path: await uploadStudentFile(client, file, data.plan),
            at: new Date().toISOString(),
          });
        }
        payload = {
          ...payload,
          description: values.description,
          workNotes: values.workNotes,
          workNotesUpdatedAt: values.workNotes !== editingEntry?.payload.workNotes
            ? new Date().toISOString()
            : editingEntry?.payload.workNotesUpdatedAt,
          due: values.due,
          repeat: values.repeat as 'none' | 'daily' | 'weekly' | 'monthly',
          status: values.status as 'todo' | 'doing' | 'done',
          completedAt: values.status === 'done'
            ? editingEntry?.payload.completedAt || new Date().toISOString()
            : null,
          attachments,
        };
        if (values.status === 'done' && editingEntry?.payload.status !== 'done') {
          payload = completeTask(payload);
        }
      } else if (editorKind === 'deck') {
        const existingCards = editingEntry?.payload.cards ?? [];
        const parsed = parseManualCards(values.cards);
        if (!parsed.length) {
          throw new Error('Dodaj co najmniej jedną fiszkę w formacie: pytanie | odpowiedź.');
        }
        payload = {
          ...payload,
          cards: parsed.map((card) => {
            const previous = existingCards.find((item) => item.front === card.front && item.back === card.back);
            return previous ? { ...previous, ...card, id: previous.id } : card;
          }),
          sections: editingEntry?.payload.sections ?? [],
          method: editingEntry?.payload.method === 'ai' ? 'ai' : 'manual',
        };
      } else if (editorKind === 'material') {
        const { readMaterial } = await import('../lib/student-files');
        if (values.file && !/\.(pdf|txt|md)$/i.test(values.file.name)) {
          throw new Error('Obsługiwane są pliki PDF, TXT i MD.');
        }
        if (values.pdfPageRange && (!values.file || !/\.pdf$/i.test(values.file.name) || values.text.trim())) {
          throw new Error('Zakres stron wymaga wybranego pliku PDF.');
        }
        const pages = values.text.trim()
          ? [{ page: 1, text: values.text.trim() }]
          : values.file
            ? await readMaterial(values.file, values.pdfPageRange)
            : editingEntry?.payload.pages ?? [];
        if (!pages.some((page) => page.text.trim()) && !values.file && !editingEntry?.payload.path) {
          throw new Error('Dodaj tekst albo plik PDF, TXT lub MD.');
        }
        const path = values.file
          ? await uploadStudentFile(client, values.file, data.plan)
          : editingEntry?.payload.path;
        payload = {
          ...payload,
          pages,
          path,
          fileName: values.file?.name ?? editingEntry?.payload.fileName ?? '',
          fileRemoved: values.file ? false : editingEntry?.payload.fileRemoved,
          ...(values.pdfPageRange ? { pdfPageRange: values.pdfPageRange } : {}),
        };
      } else if (editorKind === 'audio') {
        if (!values.audio?.size || !values.audio.type.startsWith('audio/')) {
          throw new Error('Nagraj lub wybierz plik audio.');
        }
        payload = {
          ...payload,
          path: await uploadStudentFile(client, values.audio, data.plan),
          fileName: values.audio.name,
        };
      }

      await data.saveEntry({
        id: editingEntry?.id,
        subject_id: values.subjectId,
        kind: editorKind,
        title: values.title.trim() || 'Wpis',
        payload,
      });

      clearEditor();
      navigation.openSubject(values.subjectId);
      if (editorKind === 'material' && values.makeCourse) setAutoBuildCourse(true);
      notify('Wpis został zapisany.');
    });
  };

  const handleNavigate = (nextView: StudentView) => {
    clearEditor();
    if (nextView !== 'subject') setAutoBuildCourse(false);
    setView(nextView);
  };

  const openEntry = (entry: StudentEntry, cardId?: string) => {
    setReviewStartCardId(cardId || null);
    setEntryReturnPath(window.location.pathname);
    navigation.openEntry(entry.id);
  };

  const archiveSubject = async (subject: StudentSubject) => {
    if (!window.confirm(`Zarchiwizować przedmiot „${subject.title}”? Wpisy pozostaną w archiwum.`)) return;
    await run(async () => {
      await data.saveSubject({ ...subject, archived: true });
      handleNavigate('subjects');
      notify('Przedmiot przeniesiono do archiwum.');
    });
  };

  const restoreSubject = async (subject: StudentSubject) => {
    await run(async () => {
      await data.saveSubject({ ...subject, archived: false });
      notify('Przedmiot przywrócono z archiwum.');
    });
  };

  const downloadFile = async (path: string, name: string) => {
    const { data: file, error } = await client.storage.from('student-private').download(path);
    if (error) throw new Error('Nie udało się pobrać pliku. Sprawdź uprawnienia i spróbuj ponownie.');
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  const saveEntryAndNotify = async (input: Partial<StudentEntry>) => {
    const saved = await data.saveEntry(input);
    notify('Zmiany zostały zapisane.');
    return saved;
  };

  const generateStudy = async (entry: StudentEntry) => {
    const pages = entry.payload.pages?.length
      ? entry.payload.pages
      : entry.payload.text ? [{ page: 1, text: entry.payload.text }] : [];
    const study = makeStudy(pages);
    if (!study.cards.length) throw new Error('Dodaj więcej treści, aby utworzyć ćwiczenia.');
    const deck = await data.saveEntry({
      subject_id: entry.subject_id,
      kind: 'deck',
      title: `${entry.title.slice(0, 100)} — nauka`,
      payload: { ...study, sourceId: entry.id },
    });
    openEntry(deck);
  };

  const archiveEntry = async () => {
    if (!selectedEntry) return;
    await run(async () => {
      const restore = Boolean(selectedEntry.archived);
      await data.saveEntry({ ...selectedEntry, archived: !restore });
      navigation.goTo(entryReturnPath);
      notify(restore ? 'Wpis przywrócono z archiwum.' : 'Wpis przeniesiono do archiwum.');
    });
  };

  const askTaskAI = async (question: string) => {
    if (!selectedEntry || selectedEntry.kind !== 'task') return '';
    let answer = '';
    await run(async () => {
      const { data: sessionData } = await client.auth.getSession();
      if (!sessionData.session) throw new Error('Zaloguj się ponownie.');
      const response = await fetch('/api/task-help', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionData.session.access_token}`,
        },
        body: JSON.stringify({ taskId: selectedEntry.id, question }),
        signal: AbortSignal.timeout(95_000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Nie udało się uzyskać pomocy AI.');
      answer = String(result.answer || '');
      if (result.saved) {
        await data.refresh();
        notify('Odpowiedź zapisana jako notatka w przedmiocie.');
      } else {
        notify(result.warning || 'Odpowiedź powstała, ale nie została zapisana. Skopiuj ją przed zamknięciem.', true);
      }
    });
    return answer;
  };

  const exportBackup = () => {
    const backup = createStudentBackup(data.subjects, data.entries, courseState);
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `studeo-kopia-${dateKey()}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    notify('Kopia danych została pobrana. Oryginalne pliki pobierz osobno z profilu.');
  };

  const importBackup = async (file?: File) => {
    if (!file) return;
    await run(async () => {
      const backup = await readStudentBackup(file);
      const hasState = Boolean(backup.state && Object.keys(backup.state).length);
      if (backup.subjects.length || backup.entries.length) {
        const result = await data.importStudentData(backup.subjects, backup.entries);
        notify(`Przywrócono ${result.subjects} przedmiotów i ${result.entries} wpisów. Załączniki binarne nie są częścią kopii.`);
      }
      if (hasState) onImportCourse?.({ state: backup.state, progress: backup.state?.progress });
      if (!backup.subjects.length && !backup.entries.length && !hasState) {
        throw new Error('Kopia nie zawiera danych do przywrócenia.');
      }
    });
  };

  const addPublicCourse = async (course: PublicCourse) => {
    await run(async () => {
      const existing = activeSubjects.find((subject) =>
        data.entries.some((entry) => entry.subject_id === subject.id && entry.payload.publicCourseSlug === course.slug)
      );

      const subject = existing ?? await data.saveSubject({ title: course.title });
      const addedLessonIds = new Set(
        data.entries
          .filter((entry) => entry.subject_id === subject.id && entry.payload.publicCourseSlug === course.slug)
          .map((entry) => entry.payload.publicCourseLessonId)
          .filter((id): id is string => Boolean(id)),
      );

      for (const lesson of course.content.lessons) {
        if (addedLessonIds.has(lesson.id)) continue;
        addedLessonIds.add(lesson.id);

        await data.saveEntry({
          subject_id: subject.id,
          kind: 'deck',
          title: lesson.title,
          payload: {
            publicCourseSlug: course.slug,
            publicCourseLessonId: lesson.id,
            cards: lesson.quiz.map((question, index) => {
              const correct = question.answers?.length
                ? question.answers
                : Number.isInteger(question.answer)
                  ? [question.answer as number]
                  : [];
              return {
                id: question.id || `${lesson.id}-${index}`,
                front: question.q,
                back: correct.map((choice) => question.options[choice]).filter(Boolean).join('; ') || question.why,
              };
            }),
            sections: lesson.sections.map((section) => ({
              title: section.title,
              text: section.paragraphs.join('\n'),
              quote: section.bullets?.join('\n'),
            })),
            questions: lesson.quiz,
          },
        });
      }

      await data.refresh();
      openSubject(subject.id);
      setSubjectSection('study');
      notify('Kurs został dodany do biblioteki.');
    });
  };

  return (
    <StudentPortalShell
      user={user}
      plan={data.plan}
      view={view}
      status={message || data.status}
      statusError={message ? messageError : Boolean(data.error)}
      onNavigate={handleNavigate}
      onRefresh={() =>
        void run(async () => {
          await data.refresh();
          notify('Dane zostały zsynchronizowane.');
        })
      }
      onOpenProfile={onOpenProfile}
      onLogout={() => void run(onLogout)}
    >
      {view === 'edit' && (editorKind ? (
        <StudentEditor
          key={`${editorKind}-${editingEntry?.id ?? editingSubject?.id ?? 'new'}`}
          kind={editorKind}
          subjects={activeSubjects}
          subjectId={subjectId}
          entry={editingEntry}
          subject={editingSubject}
          busy={busy}
          onCancel={cancelEditor}
          onSubmit={handleEditorSubmit}
        />
      ) : (
        <Card className="mx-auto max-w-xl p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold">Nie wybrano wpisu do utworzenia</h1>
          <p className="text-sm text-muted-foreground">Otwórz edytor przyciskiem w przedmiocie albo na pulpicie.</p>
          <Button variant="outline" onClick={() => handleNavigate('home')}>Wróć do pulpitu</Button>
        </Card>
      ))}

      {view === 'home' && (
        <StudentDashboard
          user={user}
          subjects={data.subjects}
          entries={data.entries}
          builtinProgress={builtinProgress}
          onNavigate={handleNavigate}
          onOpenSubject={openSubject}
          onCreateSubject={() => beginEditor('subject')}
          onOpenBuiltinCourse={onOpenCourse}
        />
      )}

      {view === 'subjects' && (
        <StudentSubjectsView
          subjects={activeSubjects}
          entries={activeEntries}
          onCreateSubject={() => beginEditor('subject')}
          onOpenSubject={openSubject}
        />
      )}

      {view === 'tasks' && (
        <StudentTasksView
          entries={activeEntries}
          busy={busy}
          onCreateTask={() => beginEditor('task')}
          onUpdateStatus={updateTaskStatus}
          onOpenEntry={openEntry}
        />
      )}

      {view === 'entry' && (selectedEntry ? (
        selectedEntry.kind === 'material' ? (
          <StudentMaterialViewer
            client={client}
            entry={selectedEntry}
            onSave={saveEntryAndNotify}
            onDownload={() => {
              if (selectedEntry.payload.path) {
                void run(() => downloadFile(selectedEntry.payload.path!, selectedEntry.payload.fileName || selectedEntry.title));
              }
            }}
            onBuildCourse={() => { openSubject(selectedEntry.subject_id); setAutoBuildCourse(true); }}
            onArchive={() => void archiveEntry()}
          />
        ) : (
          <StudentEntryView
            key={selectedEntry.id}
            entry={selectedEntry}
            initialCardId={reviewStartCardId}
            subject={data.subjects.find((item) => item.id === selectedEntry.subject_id) ?? null}
            audioUrl={audioUrl}
            busy={busy}
            onBack={() => navigation.goTo(entryReturnPath)}
            onEdit={() => beginEditor(selectedEntry.kind, selectedEntry)}
            onDownload={() => {
              if (selectedEntry.payload.path) {
                void run(() => downloadFile(selectedEntry.payload.path!, selectedEntry.payload.fileName || selectedEntry.title));
              }
            }}
            onDownloadAttachment={(path, name) => void run(() => downloadFile(path, name))}
            onGenerate={() => void run(() => generateStudy(selectedEntry))}
            onGenerateAI={() => { openSubject(selectedEntry.subject_id); setAutoBuildCourse(true); }}
            onSave={data.saveEntry}
            onRate={(entry, cardId, grade) => {
              const card = entry.payload.cards?.find((item) => item.id === cardId);
              if (!card) return;
              void run(async () => {
                await data.saveEntry({ ...entry, payload: { ...entry.payload, cards: entry.payload.cards?.map((item) => item.id === cardId ? reviewCard(card, grade) : item) } });
              });
            }}
            onTaskAI={askTaskAI}
            onArchive={() => void archiveEntry()}
            notify={notify}
          />
        )
      ) : (
        <Card className="mx-auto max-w-xl p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold">Nie znaleziono wpisu</h1>
          <p className="text-sm text-muted-foreground">Wpis mógł zostać usunięty lub należy do innego konta.</p>
          <Button variant="outline" onClick={() => setView('subjects')}>Wróć do przedmiotów</Button>
        </Card>
      ))}

      {view === 'reviews' && <StudentReviewsView
        entries={activeEntries}
        subjects={activeSubjects}
        onOpenEntry={(entry, cardId) => openEntry(entry, cardId)}
        onOpenSubjects={() => handleNavigate('subjects')}
      />}
      {view === 'calendar' && <StudentCalendarView
        entries={activeEntries}
        subjects={activeSubjects}
        onOpenEntry={(entry) => openEntry(entry)}
        onOpenSubjects={() => handleNavigate('subjects')}
      />}
      {view === 'notes' && <StudentNotesView
        entries={activeEntries.filter((entry) => entry.kind === 'note' || entry.kind === 'audio')}
        subjects={activeSubjects}
        onOpenEntry={(entry) => openEntry(entry)}
        onOpenSubjects={() => handleNavigate('subjects')}
        onCreateNote={() => beginEditor('note')}
        onCreateAudio={() => beginEditor('audio')}
      />}
      {view === 'archive' && <StudentArchiveView
        entries={data.entries.filter((entry) =>
          entry.archived || data.subjects.some((subject) => subject.archived && subject.id === entry.subject_id))}
        subjects={data.subjects}
        onOpenEntry={(entry) => openEntry(entry)}
        onOpenSubjects={() => handleNavigate('subjects')}
        onRestoreSubject={(subject) => void restoreSubject(subject)}
      />}
      {view === 'plan' && (
        <StudentPlanView
          plan={data.plan}
          onOpenProfile={onOpenProfile}
          onExportBackup={exportBackup}
          onImportBackup={(file) => void importBackup(file)}
        />
      )}

      {view === 'subject' && (currentSubject ? (
        <StudentSubjectWorkspace
          client={client}
          user={user}
          subject={currentSubject}
          entries={data.entries.filter((entry) => entry.subject_id === currentSubject.id && !entry.archived)}
          busy={busy}
          section={subjectSection}
          onSectionChange={setSubjectSection}
          onBack={() => setView('subjects')}
          onCreateEntry={(kind) => beginEditor(kind)}
          onEditSubject={() => beginEditor('subject', null, currentSubject)}
          onArchiveSubject={() => void archiveSubject(currentSubject)}
          onOpenEntry={openEntry}
          onUpdateTaskStatus={updateTaskStatus}
          saveEntry={data.saveEntry}
          refresh={data.refresh}
          notify={notify}
          autoBuild={autoBuildCourse}
          onAutoBuildComplete={() => setAutoBuildCourse(false)}
        />
      ) : (
        <Card className="mx-auto max-w-xl p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold">Nie znaleziono przedmiotu</h1>
          <p className="text-sm text-muted-foreground">Przedmiot mógł zostać zarchiwizowany lub usunięty.</p>
          <Button variant="outline" onClick={() => setView('subjects')}>Wróć do przedmiotów</Button>
        </Card>
      ))}

      {view === 'courses' && (
        <AvailableCoursesView
          client={client}
          subjects={activeSubjects}
          entries={data.entries}
          busy={busy}
          onAddCourse={addPublicCourse}
          onOpenSubject={openSubject}
        />
      )}

      {view === 'library' && (
        <StudentCourseLibraryView
          subjects={activeSubjects}
          entries={data.entries}
          builtinProgress={builtinProgress}
          onOpenBuiltinCourse={onOpenCourse}
          onOpenSubject={openSubject}
          onBrowseCourses={() => handleNavigate('courses')}
        />
      )}
    </StudentPortalShell>
  );
};