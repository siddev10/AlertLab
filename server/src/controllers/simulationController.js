import * as simulations from '../services/simulationService.js';

export async function runSimulation(_req, res) {
  const data = await simulations.runSimulation(res.locals.body);
  res.status(201).json({ success: true, message: 'Simulation created', data });
}

export async function listSimulations(_req, res) {
  const data = await simulations.listSimulations(res.locals.query);
  res.json({ success: true, message: 'Simulations retrieved', data });
}

export async function getSimulation(_req, res) {
  const data = await simulations.getSimulation(res.locals.params.id);
  res.json({ success: true, message: 'Simulation retrieved', data });
}
