import { useEffect, useState } from 'react';

const PROGRESS_MESSAGES = [
  'Montando seu perfil olfativo…',
  'Buscando perfumes semelhantes no catálogo…',
  'Ajustando o ranking para a ocasião…',
  'Escrevendo por que cada perfume combina…',
];

const STEP_INTERVAL_MS = 2600;

export function useProgressMessage(active: boolean): string {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!active) {
      setStep(0);
      return;
    }
    const timer = setInterval(() => {
      setStep((current) => Math.min(current + 1, PROGRESS_MESSAGES.length - 1));
    }, STEP_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [active]);

  return PROGRESS_MESSAGES[step];
}
