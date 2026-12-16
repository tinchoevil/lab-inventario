import { CircleAlert, Hourglass, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ApiError } from '../api';
import { useAuth } from '../auth';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { PasswordField, TextField } from '../components/ui/Field';
import { useSlowNotice } from '../useSlowNotice';

export default function Login() {
  const { usuario, login, entrarDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [entrandoDemo, setEntrandoDemo] = useState(false);
  const lento = useSlowNotice(enviando || entrandoDemo);

  if (usuario) return <Navigate to="/" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error.');
    } finally {
      setEnviando(false);
    }
  }

  async function probarDemo() {
    setError('');
    setEntrandoDemo(true);
    try {
      await entrarDemo();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear la demo.');
      setEntrandoDemo(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Iniciar sesión</h1>
      <p className="mt-1 text-sm text-slate-500">Ingresa para gestionar tus laboratorios.</p>

      <form onSubmit={enviar} className="mt-8 grid gap-4">
        <TextField
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          label="Contraseña"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
        {lento && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"
          >
            <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            El servidor está despertando, puede tardar hasta un minuto…
          </p>
        )}

        <Button type="submit" cargando={enviando} disabled={entrandoDemo} className="w-full py-2.5">
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-slate-400" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        o
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <Button
        type="button"
        variante="secundario"
        onClick={probarDemo}
        cargando={entrandoDemo}
        disabled={enviando}
        className="w-full py-2.5"
      >
        <Sparkles className="size-4" aria-hidden="true" />
        {entrandoDemo ? 'Preparando la demo…' : 'Probar demo'}
      </Button>
      <p className="mt-2 text-center text-xs text-slate-500">
        Sin registro: entras a una institución de ejemplo con equipos ya cargados.
      </p>

      <p className="mt-6 text-center text-sm text-slate-500">
        ¿Tu institución aún no tiene cuenta?{' '}
        <Link
          to="/registro"
          className="rounded font-semibold text-indigo-600 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Regístrala
        </Link>
      </p>
    </AuthLayout>
  );
}
