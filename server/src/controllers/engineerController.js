import * as engineers from '../services/engineerService.js';

export async function createEngineer(_req, res) {
  const data = await engineers.createEngineer(res.locals.body);
  res.status(201).json({ success: true, message: 'Engineer created', data });
}

export async function listEngineers(_req, res) {
  const data = await engineers.listEngineers(res.locals.query);
  res.json({ success: true, message: 'Engineers retrieved', data });
}

export async function getEngineer(_req, res) {
  const data = await engineers.getEngineer(res.locals.params.id);
  res.json({ success: true, message: 'Engineer retrieved', data });
}

export async function updateEngineer(_req, res) {
  const data = await engineers.updateEngineer(res.locals.params.id, res.locals.body);
  res.json({ success: true, message: 'Engineer updated', data });
}

export async function deleteEngineer(_req, res) {
  const data = await engineers.deleteEngineer(res.locals.params.id);
  res.json({ success: true, message: 'Engineer deleted', data });
}
