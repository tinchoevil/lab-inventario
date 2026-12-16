import { useAuth } from '../auth';

const ROL: Record<string, string> = {
  admin: 'Administrador',
  encargado: 'Encargado de laboratorio',
  lector: 'Solo lectura',
};

export default function Dashboard() {
  const { usuario, logout } = useAuth();
  if (!usuario) return null;

  return (
    <div className="layout">
      <header className="topbar">
        <strong>{usuario.institucion.nombre}</strong>
        <span className="spacer" />
        <span>
          {usuario.nombre} · {ROL[usuario.rol]}
        </span>
        <button className="link" onClick={logout}>
          Cerrar sesión
        </button>
      </header>
      <main className="content">
        <h1>Panel</h1>
        <section className="card">
          <h2>Plan actual</h2>
          <p>
            Laboratorios permitidos: <strong>{usuario.institucion.maxLaboratorios}</strong>
          </p>
        </section>
        <section className="card vacio">
          <h2>Laboratorios</h2>
          <p>Aquí aparecerán tus laboratorios y sus equipos (próxima fase).</p>
        </section>
      </main>
    </div>
  );
}
