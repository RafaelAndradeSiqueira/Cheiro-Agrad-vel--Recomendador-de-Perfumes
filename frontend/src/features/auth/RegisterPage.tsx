import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../../auth/AuthContext';
import { ErrorNotice } from '../../components/Feedback';
import { TextField } from '../../components/TextField';
import { AuthLayout } from './AuthLayout';
import { useAuthSubmit } from './useAuthSubmit';

const MIN_PASSWORD_LENGTH = 8;

export function RegisterPage() {
  const { user, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { error, pending, submit } = useAuthSubmit(() => register(name, email, password));

  if (user) return <Navigate to="/" replace />;

  const canSubmit =
    !pending && name.length > 0 && email.length > 0 && password.length >= MIN_PASSWORD_LENGTH;

  return (
    <AuthLayout
      title="Criar conta"
      subtitle="Leva menos de um minuto. Depois é só contar o que você gosta de usar."
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        <TextField
          label="Como quer ser chamado"
          value={name}
          onChange={setName}
          autoComplete="given-name"
        />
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
          autoComplete="new-password"
          hint={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres, com letras e números.`}
        />
        {error && <ErrorNotice message={error} />}
        <button className="btn btn-primary w-full" disabled={!canSubmit}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Criar conta
        </button>
      </form>

      <p className="text-sm text-muted">
        Já tem conta?{' '}
        <Link to="/entrar" className="font-semibold text-ink underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </AuthLayout>
  );
}
