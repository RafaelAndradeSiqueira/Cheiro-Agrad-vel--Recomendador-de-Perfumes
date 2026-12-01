import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../../auth/AuthContext';
import { ErrorNotice } from '../../components/Feedback';
import { TextField } from '../../components/TextField';
import { AuthLayout } from './AuthLayout';
import { useAuthSubmit } from './useAuthSubmit';

export function LoginPage() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { error, pending, submit } = useAuthSubmit(() => login(email, password));

  if (user) return <Navigate to="/" replace />;

  const canSubmit = !pending && email.length > 0 && password.length > 0;

  return (
    <AuthLayout
      title="Entrar"
      subtitle="Suas recomendações, preferências e histórico ficam na sua conta."
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        <TextField
          label="E-mail"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
        />
        <TextField
          label="Senha"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        {error && <ErrorNotice message={error} />}
        <button className="btn btn-primary w-full" disabled={!canSubmit}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Entrar
        </button>
      </form>

      <p className="text-sm text-muted">
        Ainda não tem conta?{' '}
        <Link to="/cadastro" className="font-semibold text-ink underline underline-offset-4">
          Criar conta
        </Link>
      </p>
    </AuthLayout>
  );
}
