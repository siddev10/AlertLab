import * as policies from '../services/policyService.js';

export async function createPolicy(_req, res) {
  const data = await policies.createPolicy(res.locals.body);
  res.status(201).json({ success: true, message: 'Policy created', data });
}

export async function listPolicies(_req, res) {
  const data = await policies.listPolicies(res.locals.query);
  res.json({ success: true, message: 'Policies retrieved', data });
}

export async function getPolicy(_req, res) {
  const data = await policies.getPolicy(res.locals.params.id);
  res.json({ success: true, message: 'Policy retrieved', data });
}

export async function updatePolicy(_req, res) {
  const data = await policies.updatePolicy(res.locals.params.id, res.locals.body);
  res.json({ success: true, message: 'Policy updated', data });
}

export async function deletePolicy(_req, res) {
  const data = await policies.deletePolicy(res.locals.params.id);
  res.json({ success: true, message: 'Policy deleted', data });
}
