/**
 * Chargement de données lié à l'affichage d'un écran.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

/**
 * Charge des données à chaque affichage de l'écran, y compris au retour depuis un formulaire :
 * la liste reflète donc toujours le dernier ajout ou la dernière correction.
 *
 * @param loader Fonction de lecture ; elle doit être stable (`useCallback`), sinon le
 *               chargement se répète à chaque rendu.
 * @returns `data` (null tant que rien n'est chargé), `error` en cas d'échec, et `reload`
 *          pour forcer une relecture.
 */
export function useFocusData<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  /** Évite de modifier l'état d'un écran quitté avant la fin de la lecture. */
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
