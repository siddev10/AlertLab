import { useCallback, useEffect, useState } from 'react';
import useResource from '@/hooks/useResource.js';

export function lastPage(page, totalPages) {
  return Math.min(page, Math.max(1, totalPages));
}

export default function useDirectory(resource, limit = 10, initial = {}) {
  const [query, setQuery] = useState({ page: 1, limit, ...initial });
  const [input, setInput] = useState(initial.search ?? '');
  const [version, setVersion] = useState(0);
  const search = input.trim();
  useEffect(() => {
    if (search === (query.search ?? '')) return;
    const timer = setTimeout(
      () => setQuery((q) => ({ ...q, page: 1, search: search || undefined })),
      300,
    );
    return () => clearTimeout(timer);
  }, [search, query.search]);
  const load = useCallback((signal) => resource.list(query, signal), [resource, query]);
  const result = useResource(load, JSON.stringify([query, version]));
  const data = result.loading || result.failed ? null : result.data;
  if (data && query.page > Math.max(1, data.pagination.totalPages)) {
    setQuery({ ...query, page: lastPage(query.page, data.pagination.totalPages) });
  }
  function change(name, value) {
    setQuery((q) => ({ ...q, page: 1, [name]: value || undefined }));
  }
  function clear() {
    setInput('');
    setQuery({ page: 1, limit: query.limit });
  }
  return {
    ...result,
    data,
    query,
    change,
    input,
    setInput,
    clear,
    refresh: () => setVersion((v) => v + 1),
  };
}
