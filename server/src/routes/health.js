import { Router } from 'express';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'AlertLab API is running',
    data: { status: 'healthy' },
  });
});

export default router;
