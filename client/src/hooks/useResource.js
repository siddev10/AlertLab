import { useEffect, useState } from 'react';

export default function useResource(fetchData, revision) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const data = await fetchData(signal);
        if (!signal.aborted) setResult({ revision, data, completedAt: Date.now() });
      } catch (error) {
        if (!signal.aborted)
          setResult((previous) => ({
            revision,
            data: previous?.data,
            failed: true,
            status: error.response?.status,
            unavailable: error.response?.status === 503,
          }));
      }
    }
    load();
    return () => controller.abort();
  }, [fetchData, revision]);
  return result?.revision === revision ? result : { loading: true, data: result?.data };
}
