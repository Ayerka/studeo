import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '@/features/auth/AuthContext';
import { useCourseProgress } from '@/features/course/hooks/useCourseProgress';

import { LandingPage } from '@/features/landing/components/LandingPage';
import { SyncRecoveryBanner } from '@/features/course/components/SyncRecoveryBanner';

import { Toaster, toast } from '@/components/ui/toast';
import { supabase } from '@/lib/supabase';

const CourseApp = lazy(() =>
  import('@/features/course/components/CourseApp').then((module) => ({ default: module.CourseApp })),
);
const StudentPortal = lazy(() =>
  import('@/features/student/components/StudentPortal').then((module) => ({ default: module.StudentPortal })),
);
const AuthModal = lazy(() =>
  import('@/features/auth/components/AuthModal').then((module) => ({ default: module.AuthModal })),
);
const AccountPage = lazy(() =>
  import('@/features/auth/components/AccountPage').then((module) => ({ default: module.AccountPage })),
);

const PageLoading = () => (
  <div className="flex min-h-[50vh] items-center justify-center p-8 text-sm text-muted-foreground">
    Wczytywanie…
  </div>
);

export type ActiveAppView = 'landing' | 'course' | 'student' | 'account';

const appViewFromPath = (pathname: string): ActiveAppView => {
  if (pathname.startsWith('/student')) return 'student';
  if (pathname.startsWith('/course')) return 'course';
  if (pathname.startsWith('/account')) return 'account';
  return 'landing';
};

export const App: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const currentApp = appViewFromPath(location.pathname);

  const [accountReturnView, setAccountReturnView] = useState<'course' | 'student'>('student');

  const {
    user,
    loading,
    signOut,
    authModalOpen,
    authModalTab,
    passwordRecovery,
    openAuthModal,
    closeAuthModal,
    finishPasswordRecovery,
  } = useAuth();

  const {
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
  } = useCourseProgress(user);

  // Chronione widoki wymagają sesji; zalogowany użytkownik nie widzi landingu pod /.
  useEffect(() => {
    if (loading) return;

    if (!user && (currentApp === 'student' || currentApp === 'account')) {
      navigate('/', { replace: true });
      return;
    }

    if (user && location.pathname === '/' && !passwordRecovery) {
      navigate('/student', { replace: true });
      return;
    }

    if (
      currentApp === 'landing' &&
      location.pathname !== '/' &&
      location.pathname !== ''
    ) {
      navigate('/', { replace: true });
    }
  }, [user, loading, currentApp, location.pathname, navigate, passwordRecovery]);

  const handleOpenStudentPortal = () => {
    if (!user) {
      openAuthModal('login');
      return;
    }

    navigate('/student');
  };

  const handleOpenProfile = (returnView: 'course' | 'student') => {
    setAccountReturnView(returnView);
    navigate('/account');
  };

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/');

      toast.add({
        title: 'Pomyślnie wylogowano',
        type: 'info',
      });
    } catch (error) {
      console.error('Błąd wylogowania:', error);

      toast.add({
        title: 'Nie udało się wylogować',
        type: 'error',
      });
    }
  };

  // Nie pokazujemy landing page przed sprawdzeniem sesji.
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <p className="text-muted-foreground">
          Przywracanie sesji...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {currentApp !== 'account' && (
        <SyncRecoveryBanner
          hasConflict={hasConflict}
          syncStatus={syncStatus}
          onDownloadBackup={downloadBackup}
          onRetrySync={retrySync}
          onReloadCloud={reloadFromCloud}
        />
      )}

      <Suspense fallback={<PageLoading />}>
        <div>
        {currentApp === 'landing' && (
          <LandingPage
            onLogin={() => openAuthModal('login')}
            onRegister={() => openAuthModal('register')}
            onExploreCourse={() => navigate('/course')}
          />
        )}

        {currentApp === 'course' && (learningLoading ? (
          <PageLoading />
        ) : (
          <CourseApp
            key={`${user?.id ?? 'guest'}-${cloudVersion}`}
            progress={progress}
            initialSnapshot={learningPayload}
            syncStatus={syncStatus}
            onUpdateProgress={updateProgress}
            onStateChange={updateCourseSession}
            onOpenStudentPortal={handleOpenStudentPortal}
            onOpenProfile={() => handleOpenProfile('course')}
            onExportProgress={downloadBackup}
            showToast={(msg) =>
              toast.add({
                title: msg,
                type: 'info',
              })
            }
          />
        ))}

        {currentApp === 'student' && user && supabase && (
          <StudentPortal
            client={supabase}
            user={user}
            builtinProgress={progress}
            onOpenCourse={() => navigate('/course')}
            onOpenProfile={() => handleOpenProfile('student')}
            onLogout={handleLogout}
            courseState={learningPayload}
            onImportCourse={importBackup}
          />
        )}

        {currentApp === 'account' && user && (
          <AccountPage
            onBack={() => navigate(accountReturnView === 'course' ? '/course' : '/student')}
            onLogout={handleLogout}
          />
        )}
        </div>
      </Suspense>

      <Suspense fallback={null}>
        <AuthModal
          key={authModalOpen ? (passwordRecovery ? 'recovery' : authModalTab) : 'closed'}
          open={authModalOpen}
          initialTab={authModalTab}
          recovery={passwordRecovery}
          onRecoveryDone={finishPasswordRecovery}
          onOpenChange={(open) => {
            if (!open) {
              if (passwordRecovery) finishPasswordRecovery();
              else closeAuthModal();
            }
          }}
          onSuccess={() => {
            closeAuthModal();
            navigate('/student');
          }}
        />
      </Suspense>

      <Toaster />
    </div>
  );
};
