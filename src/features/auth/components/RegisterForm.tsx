import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase';

export const RegisterForm: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    if (!supabase) {
      setMessage('Brak konfiguracji Supabase.');
      setIsError(true);
      return;
    }

    setLoading(true);
    setMessage('');
    setIsError(false);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { display_name: name.trim() }, emailRedirectTo: window.location.origin },
      });
      if (error) throw error;

      if (data.session) {
        setMessage('Konto utworzone. Przechodzę do panelu…');
        onSuccess();
      } else {
        setMessage('Konto utworzone! Sprawdź e-mail i potwierdź adres, aby się zalogować.');
      }
    } catch (error: unknown) {
      const raw = error instanceof Error ? error.message : '';
      const message = raw.toLowerCase();
      setMessage(
        message.includes('already registered')
          ? 'Konto z tym adresem e-mail już istnieje. Zaloguj się lub zresetuj hasło.'
          : message.includes('password')
            ? 'Hasło nie spełnia wymagań. Użyj co najmniej 12 znaków.'
            : 'Nie udało się zarejestrować. Spróbuj ponownie.',
      );
      setIsError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit} aria-label="Formularz rejestracji">
      {message && (
        <p
          className={`text-sm font-medium ${isError ? 'text-destructive' : 'text-emerald-600'}`}
          role={isError ? 'alert' : 'status'}
        >
          {message}
        </p>
      )}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-foreground/80" htmlFor="regName">Twoje imię</label>
        <Input
          id="regName"
          placeholder="Imię lub pseudonim"
          autoComplete="nickname"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          disabled={loading}
        />
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-foreground/80" htmlFor="regEmail">E-mail</label>
        <Input
          id="regEmail"
          type="email"
          placeholder="twoj.email@student.pl"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          disabled={loading}
        />
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-foreground/80" htmlFor="regPassword">Hasło (min. 12 znaków)</label>
        <Input
          id="regPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          disabled={loading}
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? 'Tworzenie konta…' : 'Utwórz konto'}
      </Button>
    </form>
  );
};
