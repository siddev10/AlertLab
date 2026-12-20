import { api } from '@/api/client.js';
import { resource, publicError } from '@/api/management.js';

const { list, get } = resource('simulations');
export const simulations = {
  list,
  async get(id, signal) {
    const report = await get(id, signal);
    if (
      !report.summary ||
      !report.policySnapshot ||
      !Array.isArray(report.timeline) ||
      !Array.isArray(report.scenario) ||
      !Array.isArray(report.responderSnapshot)
    )
      throw new Error('Invalid simulation report');
    return report;
  },
};

export async function runSimulation(payload) {
  const { status, data } = await api.post('/simulations/run', payload);
  if (status !== 201 || data?.success !== true || !/^[a-f\d]{24}$/i.test(data.data?._id))
    throw new Error('Missing saved simulation');
  return data.data._id;
}

export function runError(error) {
  return (
    {
      400: 'Check the incident fields and refresh the policy to verify the assigned engineers.',
      404: 'Policy no longer exists. Choose another active policy.',
      409: 'Policy is inactive or incomplete. Refresh or choose another policy.',
      500: 'The server could not run the simulation. Try again.',
    }[error.response?.status] ??
    (error.response
      ? publicError(error)
      : 'Could not confirm the result. Check history before trying again.')
  );
}
