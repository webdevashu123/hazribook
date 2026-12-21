import { Router } from 'express';
import { withOrgTransaction } from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';

const router = Router();
router.use(requireAuth);
router.use(requirePermission('canViewAudit'));

/** GET /api/v1/audit?entity=&entity_id=&limit=50 */
router.get('/audit', async (req, res, next) => {
  try {
    const entity = typeof req.query.entity === 'string' ? req.query.entity.trim() : '';
    const entityId = typeof req.query.entity_id === 'string' ? req.query.entity_id.trim() : '';
    const limit = Math.min(Math.max(1, Number(req.query.limit ?? 50)), 200);

    const logs = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const params: unknown[] = [req.auth!.orgId];
      const where: string[] = ['a.org_id = $1'];
      if (entity) {
        params.push(entity);
        where.push(`a.entity = $${params.length}`);
      }
      if (entityId) {
        params.push(entityId);
        where.push(`a.entity_id = $${params.length}`);
      }
      params.push(limit);

      const r = await tx.query(
        `select a.id, a.entity, a.entity_id, a.action, a.reason,
                a.old_value, a.new_value, a.created_at,
                u.name as actor_name
         from audit_log a
         left join users u on u.id = a.actor_user_id
         where ${where.join(' and ')}
         order by a.created_at desc
         limit $${params.length}`,
        params
      );
      return r.rows;
    });

    res.json({ audit_logs: logs });
  } catch (err) {
    next(err);
  }
});

export default router;
