import { useState } from 'react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase';

export const NewPasswordForm = ({ onDone }: { onDone: () => void }) => {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [finished, setFinished] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    setIsError(false);
    setMessage('');

    if (!supabase) {
      setIsError(true);
      setMessage('Brak konfiguracji Supabase.');
      return;
    }
    if (password.length < 12) {
      setIsError(true);
      setMessage('Hasło musi mieć co najmniej 12 znaków.');
      return;
    }
    if (password !== confirmation) {
      setIsError(true);
      setMessage('Hasła nie są identyczne.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setFinished(true);
      setMessage('Hasło zostało zmienione.');
      setPassword('');
      setConfirmation('');
    } catch {
      setIsError(true);
      setMessage('Nie udało się zmienić hasła. Link mógł wygasnąć — poproś o nowy.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit} aria-label="Ustawianie nowego hasła">
      {message && (
        <p
          className={`text-sm font-medium ${isError ? 'text-destructive' : 'text-emerald-600'}`}
          role={isError ? 'alert' : 'status'}
        >
          {message}
        </p>
      )}

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-foreground/80" htmlFor="newPassword">
          Nowe hasło (min. 12 znaków)
        </label>
        <Input
          id="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setFinished(false);
          }}
          required
          disabled={loading}
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-foreground/80" htmlFor="newPasswordConfirmation">
          Powtórz nowe hasło
        </label>
        <Input
          id="newPasswordConfirmation"
          type="password"
          autoComplete="new-password"
          minLength={12}
          value={confirmation}
          onChange={(event) => {
            setConfirmation(event.target.value);
            setFinished(false);
          }}
          required
          disabled={loading}
        />
      </div>

      {finished ? (
        <Button type="button" className="w-full" onClick={onDone}>
          Przejdź do aplikacji
        </Button>
      ) : (
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Zapisywanie…' : 'Ustaw nowe hasło'}
        </Button>
      )}
    </form>
  );
};
