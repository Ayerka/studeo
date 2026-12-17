// src/features/course/hooks/useCourseProgress.ts
import { useState, useEffect, useRef, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { normalizeProgress } from '../lib/state';
import { LESSONS, GLOSSARY } from '@/data/courseData';
import { dateKey } from '@/lib/date';
import type { CourseSessionState } from '@/features/course/lib/course-session';
import type { ProgressState } from '@/types';

const PREVIEW_PROGRESS_KEY = 'studeo-react-preview-progress-v1';
const EMPTY_PROGRESS: ProgressState = {
  done: [],
  flashKnown: [],
  examBest: 0,
  examCount: 0,
  quizScores: {},
};

/** Wczytuje zapis gościa; obsługuje też starszy format z samym postępem. */
function readPreviewPayload(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(PREVIEW_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const storedProgress = parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : parsed;
        return { ...parsed, progress: normalizeProgress(storedProgress, LESSONS, GLOSSARY) };
      }
    }
  } catch {
    // Uszkodzony zapis ignorujemy.
  }
  return { progress: EMPTY_PROGRESS };
}

export function useCourseProgress(user: User | null) {
  const [initialPreview] = useState(readPreviewPayload);
  const [progress, setProgress] = useState<ProgressState>(initialPreview.progress as ProgressState);

  const [learningPayload, setLearningPayload] = useState<Record<string, unknown>>(initialPreview);
  const [syncStatus, setSyncStatus] = useState<string>(user ? 'Gotowy' : 'Tryb gościa · zapis lokalny');
  const [hasConflict, setHasConflict] = useState(false);
  const [learningLoading, setLearningLoading] = useState(Boolean(user));
  const [cloudVersion, setCloudVersion] = useState(0);

  const ownerRef = useRef<string | null>(null);
  const revisionRef = useRef(0);
  const generationRef = useRef(0);
  const learningPayloadRef = useRef<Record<string, unknown>>(initialPreview);
  const pendingLearningPayloadRef = useRef<Record<string, unknown> | null>(null);
  const savingProgressRef = useRef(false);
  const stopRetryRef = useRef(false);

  // Zapis całej sesji kursu w trybie gościa.
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(PREVIEW_PROGRESS_KEY, JSON.stringify(learningPayload));
    } catch {
      // Brak miejsca lub prywatny tryb przeglądarki.
    }
  }, [learningPayload, user]);

  const flushProgress = useCallback(async () => {
    if (!supabase || !user || savingProgressRef.current) return;
    savingProgressRef.current = true;
    const owner = user.id;
    const generation = generationRef.current;

    try {
      while (pendingLearningPayloadRef.current) {
        const newPayload = pendingLearningPayloadRef.current;
        pendingLearningPayloadRef.current = null;
        setSyncStatus('Zapisywanie…');

        const { data, error } = await supabase.rpc('save_learning_state', {
          expected_revision: revisionRef.current,
          new_payload: newPayload,
        });

        if (generation !== generationRef.current || ownerRef.current !== owner) return;

        if (error) {
          const conflict = error.code === '40001';
          if (!pendingLearningPayloadRef.current) pendingLearningPayloadRef.current = newPayload;
          stopRetryRef.current = true;
          setHasConflict(conflict);
          setSyncStatus(conflict ? 'Konflikt zapisu na innym urządzeniu' : 'Nie zapisano postępu');
          return;
        }

        const newRevision = Number(data);
        if (!Number.isInteger(newRevision) || newRevision <= revisionRef.current) {
          if (!pendingLearningPayloadRef.current) pendingLearningPayloadRef.current = newPayload;
          stopRetryRef.current = true;
          setSyncStatus('Nie potwierdzono zapisu postępu');
          return;
        }

        revisionRef.current = newRevision;
        learningPayloadRef.current = newPayload;
        stopRetryRef.current = false;
        setHasConflict(false);
        setSyncStatus('✓ Zapisano na Twoim koncie');
      }
    } catch {
      if (generation !== generationRef.current || ownerRef.current !== owner) return;
      if (!pendingLearningPayloadRef.current) {
        pendingLearningPayloadRef.current = learningPayloadRef.current;
      }
      stopRetryRef.current = true;
      setSyncStatus('Nie zapisano postępu');
    } finally {
      savingProgressRef.current = false;
      if (pendingLearningPayloadRef.current && !stopRetryRef.current && ownerRef.current === owner) {
        void flushProgress();
      }
    }
  }, [user]);

  // Wczytanie stanu z Supabase po zalogowaniu
  const loadCloudState = useCallback(async (activeUser: User) => {
    if (!supabase || ownerRef.current === activeUser.id) return;

    const generation = generationRef.current + 1;
    generationRef.current = generation;
    ownerRef.current = activeUser.id;
    revisionRef.current = 0;
    stopRetryRef.current = false;
    pendingLearningPayloadRef.current = null;
    setLearningLoading(true);
    setSyncStatus('Wczytuję dane z chmury…');
    setHasConflict(false);

    try {
      const { data, error } = await supabase
        .from('learning_state')
        .select('payload, revision')
        .eq('user_id', activeUser.id)
        .maybeSingle();

      if (generation !== generationRef.current || ownerRef.current !== activeUser.id) return;
      if (error) throw error;

      const payload = data?.payload || {};
      learningPayloadRef.current = payload;
      setLearningPayload(payload);
      setProgress(normalizeProgress(payload.progress || {}, LESSONS, GLOSSARY));
      revisionRef.current = Number(data?.revision || 0);
      setCloudVersion((version) => version + 1);
      setSyncStatus('✓ Zsynchronizowano z kontem');
    } catch {
      if (generation !== generationRef.current || ownerRef.current !== activeUser.id) return;
      setSyncStatus('Nie udało się wczytać konta');
    } finally {
      if (generation === generationRef.current && ownerRef.current === activeUser.id) {
        setLearningLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadCloudState(user);
    } else {
      generationRef.current += 1;
      ownerRef.current = null;
      revisionRef.current = 0;
      const preview = readPreviewPayload();
      learningPayloadRef.current = preview;
      setLearningPayload(preview);
      setProgress(preview.progress as ProgressState);
      pendingLearningPayloadRef.current = null;
      stopRetryRef.current = false;
      setLearningLoading(false);
      setSyncStatus('Tryb gościa · zapis lokalny');
      setHasConflict(false);
    }
  }, [user, loadCloudState]);

  const updateProgress = useCallback((newProgress: ProgressState) => {
    setProgress(newProgress);
    const newPayload = { ...learningPayloadRef.current, progress: newProgress };
    learningPayloadRef.current = newPayload;
    setLearningPayload(newPayload);
    if (!supabase || !user) return;
    pendingLearningPayloadRef.current = newPayload;
    void flushProgress();
  }, [user, flushProgress]);

  const updateCourseSession = useCallback((snapshot: CourseSessionState) => {
    const newPayload = { ...learningPayloadRef.current, ...snapshot };
    learningPayloadRef.current = newPayload;
    setLearningPayload(newPayload);
    if (!supabase || !user) return;
    pendingLearningPayloadRef.current = newPayload;
    void flushProgress();
  }, [user, flushProgress]);

  const downloadBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify({ app: 'Studeo', version: 2, state: learningPayloadRef.current }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studeo-kopia-${dateKey()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const importBackup = useCallback((raw: Record<string, unknown>) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('Nieprawidłowy plik kopii zapasowej.');
    }
    const snapshot = raw.state && typeof raw.state === 'object' && !Array.isArray(raw.state)
      ? raw.state as Record<string, unknown>
      : null;
    const importedProgress = raw.progress || snapshot?.progress;
    if (!snapshot && !importedProgress) return;
    if (!importedProgress && snapshot && !Object.keys(snapshot).length) {
      throw new Error('Kopia nie zawiera stanu kursu.');
    }

    const normalized = importedProgress
      ? normalizeProgress(importedProgress, LESSONS, GLOSSARY)
      : undefined;
    const newPayload = {
      ...(snapshot || learningPayloadRef.current),
      ...(normalized ? { progress: normalized } : {}),
    };
    const encodedSize = new TextEncoder().encode(JSON.stringify(newPayload)).length;
    if (encodedSize > 500_000) {
      throw new Error('Stan kursu w kopii jest za duży (limit 512 KB).');
    }
    if (normalized) setProgress(normalized);
    learningPayloadRef.current = newPayload;
    setLearningPayload(newPayload);
    setCloudVersion((version) => version + 1);
    if (supabase && user) {
      pendingLearningPayloadRef.current = newPayload;
      void flushProgress();
    }
  }, [user, flushProgress]);

  const reloadFromCloud = useCallback(() => {
    if (!user) return;
    generationRef.current += 1;
    ownerRef.current = null;
    pendingLearningPayloadRef.current = null;
    stopRetryRef.current = false;
    void loadCloudState(user);
  }, [user, loadCloudState]);

  const retrySync = useCallback(() => {
    stopRetryRef.current = false;
    void flushProgress();
  }, [flushProgress]);

  return {
    progress,
    learningPayload,
    learningLoading,
    cloudVersion,
    syncStatus,
    hasConflict,
    updateProgress,
    updateCourseSession,
    downloadBackup,
    importBackup,
    reloadFromCloud,
    retrySync,
  };
}