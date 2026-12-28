import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../services/repository.js';

const router = Router();

router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const notifications = await listNotifications(req.user.id);
    const unreadCount = notifications.filter((n) => !n.is_read).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/read-all', requireAuth, async (req, res, next) => {
  try {
    await markAllNotificationsRead(req.user.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    const updated = await markNotificationRead(req.params.id, req.user.id);
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
