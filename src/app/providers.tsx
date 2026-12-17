import React from 'react';

import { AuthProvider } from '@/features/auth/AuthContext';
import { ThemeProvider } from './theme';

interface ProvidersProps {
  children: React.ReactNode;
}

export const Providers = ({ children }: ProvidersProps) => {
  return (
    <ThemeProvider>
      <AuthProvider>{children}</AuthProvider>
    </ThemeProvider>
  );
};
