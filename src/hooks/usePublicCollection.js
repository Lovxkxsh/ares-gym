import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '../utils/api.js';

export function usePublicCollection(path) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestNumber, setRequestNumber] = useState(0);

  const retry = useCallback(() => setRequestNumber((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiGet(path).then((payload) => {
      if (!active) return;
      if (!Array.isArray(payload.items)) throw new Error('The website information could not be read.');
      setItems(payload.items);
    }).catch((requestError) => {
      if (!active) return;
      setItems([]);
      setError(requestError.message || 'Website information is unavailable right now.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [path, requestNumber]);

  return { items, loading, error, retry };
}
