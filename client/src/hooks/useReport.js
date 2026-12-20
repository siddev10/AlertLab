import { useCallback, useState } from 'react';
import { simulations } from '@/api/simulations.js';
import useResource from '@/hooks/useResource.js';
export default function useReport(id) {
  const [version, setVersion] = useState(0);
  const load = useCallback((signal) => (id ? simulations.get(id, signal) : null), [id]);
  const result = useResource(load, id + ':' + version);
  return {
    ...result,
    retry: () => setVersion((v) => v + 1),
    message: [400, 404].includes(result.status)
      ? 'Simulation not found. Check the report address.'
      : result.unavailable
        ? 'Database unavailable.'
        : 'Could not load the simulation.',
  };
}
