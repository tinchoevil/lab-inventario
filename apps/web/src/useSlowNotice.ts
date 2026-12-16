import { useEffect, useState } from 'react';

// El backend gratuito de Render se apaga tras 15 min sin tráfico y tarda cerca
// de un minuto en despertar. Si una petición pasa de unos segundos, se avisa.
export function useSlowNotice(activo: boolean, ms = 4000): boolean {
  const [lento, setLento] = useState(false);
  useEffect(() => {
    if (!activo) {
      setLento(false);
      return;
    }
    const t = setTimeout(() => setLento(true), ms);
    return () => clearTimeout(t);
  }, [activo, ms]);
  return lento;
}
