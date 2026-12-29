import {
  ApiError,
  type Issue,
  ok,
  queryString,
  readEnum,
  readJsonBody,
  readPagination,
  readString,
  throwIfIssues,
} from '../lib/http';
import { type FavoriteRow, mapFavorite } from '../lib/records';
import type { Router } from '../lib/router';
import { TARGET_TYPES } from '../lib/validators';
import { ensurePublicData } from '../seed';

const SELECT_FAVORITE = 'SELECT id, user_id, target_type, target_id, created_at FROM favorites';

// 收藏列表只返回目标仍存在且对当前账号可见的记录；已下架的他人书目按“不存在”处理
const FROM_FAVORITES = `FROM favorites f
  LEFT JOIN classrooms c ON f.target_type = 'classroom' AND c.id = f.target_id
  LEFT JOIN books b ON f.target_type = 'book' AND b.id = f.target_id`;
const VISIBLE_TARGET = `f.user_id = ?
  AND ((f.target_type = 'classroom' AND c.id IS NOT NULL)
    OR (f.target_type = 'book' AND b.id IS NOT NULL AND (b.status <> 'off_shelf' OR b.user_id = ?)))`;

function findFavorite(env: Env, userId: string, targetType: string, targetId: string): Promise<FavoriteRow | null> {
  return env.DB.prepare(`${SELECT_FAVORITE} WHERE user_id = ? AND target_type = ? AND target_id = ?`)
    .bind(userId, targetType, targetId)
    .first<FavoriteRow>();
}

async function assertTargetVisible(env: Env, targetType: string, targetId: string, userId: string): Promise<void> {
  if (targetType === 'classroom') {
    await ensurePublicData(env);
    const classroom = await env.DB.prepare('SELECT id FROM classrooms WHERE id = ?').bind(targetId).first();
    if (!classroom) throw new ApiError(404, 'NOT_FOUND', '教室不存在');
    return;
  }
  const book = await env.DB.prepare('SELECT id, user_id, status FROM books WHERE id = ?')
    .bind(targetId)
    .first<{ id: string; user_id: string; status: string }>();
  if (!book || (book.status === 'off_shelf' && book.user_id !== userId)) {
    throw new ApiError(404, 'NOT_FOUND', '书目不存在');
  }
}

export function registerFavoriteRoutes(router: Router): void {
  router.get('/api/favorites', async ({ env, url, user }) => {
    const targetType = queryString(url, 'targetType');
    if (targetType !== null && !(TARGET_TYPES as readonly string[]).includes(targetType)) {
      throw new ApiError(400, 'BAD_REQUEST', `参数 targetType 只能是 ${TARGET_TYPES.join(' / ')} 之一`);
    }
    const { page, pageSize, offset } = readPagination(url);

    const where = [VISIBLE_TARGET];
    const binds: unknown[] = [user.id, user.id];
    if (targetType !== null) {
      where.push('f.target_type = ?');
      binds.push(targetType);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;

    const total = await env.DB.prepare(`SELECT COUNT(*) AS total ${FROM_FAVORITES} ${whereSql}`)
      .bind(...binds)
      .first<{ total: number }>();
    const rows = await env.DB.prepare(
      `SELECT f.id, f.user_id, f.target_type, f.target_id, f.created_at ${FROM_FAVORITES} ${whereSql}
       ORDER BY f.created_at DESC, f.id DESC LIMIT ? OFFSET ?`,
    )
      .bind(...binds, pageSize, offset)
      .all<FavoriteRow>();

    return ok({ items: rows.results.map(mapFavorite), total: total?.total ?? 0, page, pageSize });
  });

  router.post('/api/favorites', async ({ request, env, user }) => {
    const body = await readJsonBody(request);
    const issues: Issue[] = [];
    const targetType = readEnum(body, 'targetType', issues, TARGET_TYPES, { required: true, label: '收藏类型' });
    const targetId = readString(body, 'targetId', issues, { required: true, max: 100, label: '收藏目标' });
    throwIfIssues(issues);

    await assertTargetVisible(env, targetType as string, targetId as string, user.id);

    // 重复收藏保持幂等：已存在时返回原记录，不新增也不报错
    const existing = await findFavorite(env, user.id, targetType as string, targetId as string);
    if (existing) return ok(mapFavorite(existing));

    await env.DB.prepare(
      `INSERT INTO favorites (id, user_id, target_type, target_id, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, target_type, target_id) DO NOTHING`,
    )
      .bind(crypto.randomUUID(), user.id, targetType, targetId, new Date().toISOString())
      .run();

    const row = await findFavorite(env, user.id, targetType as string, targetId as string);
    return ok(mapFavorite(row as FavoriteRow), 201);
  });

  router.delete('/api/favorites', async ({ env, url, user }) => {
    const targetType = queryString(url, 'targetType');
    if (targetType === null) throw new ApiError(400, 'BAD_REQUEST', '缺少参数 targetType');
    if (!(TARGET_TYPES as readonly string[]).includes(targetType)) {
      throw new ApiError(400, 'BAD_REQUEST', `参数 targetType 只能是 ${TARGET_TYPES.join(' / ')} 之一`);
    }
    const targetId = queryString(url, 'targetId');
    if (targetId === null) throw new ApiError(400, 'BAD_REQUEST', '缺少参数 targetId');

    const existing = await findFavorite(env, user.id, targetType, targetId);
    if (!existing) throw new ApiError(404, 'NOT_FOUND', '收藏记录不存在');

    await env.DB.prepare('DELETE FROM favorites WHERE id = ? AND user_id = ?').bind(existing.id, user.id).run();
    return ok({ deleted: true });
  });
}
