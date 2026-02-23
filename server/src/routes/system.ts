import { Router } from 'express';

const router = Router();
const bootedAt = new Date().toISOString();

router.get('/version', (_req, res) => {
  res.json({
    success: true,
    data: {
      appVersion: process.env.APP_VERSION || '1.0.0',
      serverVersion: process.env.SERVER_VERSION || '1.0.0',
      buildTime: process.env.BUILD_TIME || bootedAt,
      commitHash: process.env.COMMIT_HASH || 'local',
      updateChannel: process.env.UPDATE_CHANNEL || 'latest',
    },
  });
});

export default router;
