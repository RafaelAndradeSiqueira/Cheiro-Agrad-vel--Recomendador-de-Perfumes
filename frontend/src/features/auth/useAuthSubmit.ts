import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError } from '../../api/client';

const FALLBACK_ERROR = 'Não foi possível entrar. Tente novamente.';

export function useAuthSubmit(action: () => Promise<void>) {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await action();
      const returnTo = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(returnTo, { replace: true });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : FALLBACK_ERROR);
    } finally {
      setPending(false);
    }
  };

  return { error, pending, submit };
}
