import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

/**
 * Charge des données à chaque affichage de l'écran (retour depuis un formulaire inclus).
 * `loader` doit être stable (useCallback) ; renvoie aussi `reload` pour forcer un rafraîchissement.
 */
export function useFocusData<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    try {
      const result = await loader();
      if (alive.current) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e : new Error(String(e)));
    }
  }, [loader]);

  useFocusEffect(
    useCallback(() => {
      alive.current = true;
      reload();
      return () => {
        alive.current = false;
      };
    }, [reload]),
  );

  return { data, error, reload };
}
