import { api } from '@/api/client.js';

async function request(method, url, options) {
  const { data } = await api.request({ method, url, ...options });
  if (data?.success !== true || !data.data) throw new Error('Invalid response');
  return data.data;
}

export function resource(path) {
  const url = '/' + path;
  return {
    async list(params, signal) {
      const data = await request('get', url, { params, signal });
      const { pagination } = data;
      if (
        !Array.isArray(data[path]) ||
        !Number.isSafeInteger(pagination?.total) ||
        !Number.isSafeInteger(pagination.totalPages)
      )
        throw new Error('Invalid list');
      return { rows: data[path], pagination };
    },
    get: (id, signal) => request('get', url + '/' + encodeURIComponent(id), { signal }),
    save: (id, data) => request(id ? 'patch' : 'post', id ? url + '/' + id : url, { data }),
    remove: (id) => request('delete', url + '/' + id),
  };
}
export const engineers = resource('engineers');
export const policies = resource('policies');

export async function loadPolicy(id, signal) {
  const policy = await policies.get(id, signal);
  await Promise.all(
    policy.escalationLevels.map(async (level) => {
      if (!level.engineer) return;
      try {
        level.engineer = await engineers.get(level.engineerId, signal);
      } catch (err) {
        if (err.response?.status === 404) level.engineer = null;
        else throw err;
      }
    }),
  );
  return policy;
}

export function publicError(error, operation) {
  switch (error.response?.status) {
    case 400:
      return operation === 'policy'
        ? 'Check the policy fields and make sure every responder still exists.'
        : 'Check the submitted fields and try again.';
    case 404:
      return 'This record no longer exists. Refresh the directory.';
    case 409:
      if (operation === 'deleteEngineer')
        return 'This engineer is assigned to an escalation policy. Remove the engineer from the policy before deleting.';
      if (operation === 'engineer')
        return 'This email is already in use. Choose a different email.';
      return 'The policy changed. Reload it before trying again.';
    case 503:
      return 'Database unavailable. Try again shortly.';
    default:
      return error.code === 'ECONNABORTED'
        ? 'Request timed out. Refresh to verify the result.'
        : 'Request failed. Check the connection and try again.';
  }
}
