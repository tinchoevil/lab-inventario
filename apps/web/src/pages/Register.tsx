import { CircleAlert, Hourglass } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ApiError } from '../api';
import { useAuth } from '../auth';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { PasswordField, TextField } from '../components/ui/Field';
import { useSlowNotice } from '../useSlowNotice';

export default function Register() {
  const { usuario, register } = useAuth();
  const [form, setForm] = useState({ institucion: '', nombre: '', email: '', password: '' });
  const [errorClave, setErrorClave] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const lento = useSlowNotice(enviando);

  // Quien está en la demo puede registrarse: la nueva sesión reemplaza a la de ejemplo.
  if (usuario && !usuario.institucion.esDemo) return <Navigate to="/" replace />;

  const campo = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      setForm((f) => ({ ...f, [k]: e.target.value }));
      if (k === 'password') setErrorClave('');
    },
  });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) {
      setErrorClave('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    setEnviando(true);
    try {
      await register(form);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Registrar institución</h1>
      <p className="mt-1 text-sm text-slate-500">
        Tu cuenta incluye 1 laboratorio gratis y tú serás el administrador.
      </p>

      <form onSubmit={enviar} className="mt-8 grid gap-4">
        <TextField
          label="Nombre de la institución"
          required
          minLength={2}
          maxLength={120}
          {...campo('institucion')}
        />
        <TextField
          label="Tu nombre"
          required
          minLength={2}
          maxLength={120}
          autoComplete="name"
          {...campo('nombre')}
        />
        <TextField
          label="Correo electrónico"
          type="email"
          required
          autoComplete="email"
          {...campo('email')}
        />
        <PasswordField
          label="Contraseña"
          required
          maxLength={72}
          autoComplete="new-password"
          hint="Mínimo 8 caracteres."
          error={errorClave}
          {...campo('password')}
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

        <Button type="submit" cargando={enviando} className="w-full py-2.5">
          {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        ¿Ya tienes cuenta?{' '}
        <Link
          to="/login"
          className="rounded font-semibold text-indigo-600 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Inicia sesión
        </Link>
      </p>
    </AuthLayout>
  );
}
