import { dashboardSummary } from '../services/dashboardService.js';

export async function getSummary(_req, res) {
  const data = await dashboardSummary();
  res.json({ success: true, message: 'Dashboard summary retrieved', data });
}
