import { getSemesterConfig } from '../lib/config';
import { ApiError, ok, readJsonBody } from '../lib/http';
import { type CourseRow, insertCourse, mapCourse } from '../lib/records';
import type { Router } from '../lib/router';
import { readCourseInput } from '../lib/validators';
import { ensureUserSeeded } from '../seed';

async function findOwnedCourse(env: Env, id: string, userId: string): Promise<CourseRow> {
  const row = await env.DB.prepare('SELECT * FROM courses WHERE id = ?').bind(id).first<CourseRow>();
  if (!row) throw new ApiError(404, 'NOT_FOUND', '课程不存在');
  if (row.user_id !== userId) throw new ApiError(403, 'FORBIDDEN', '只能操作自己的课程');
  return row;
}

export function registerCourseRoutes(router: Router): void {
  router.get('/api/courses', async ({ env, user }) => {
    await ensureUserSeeded(env, user);
    const rows = await env.DB.prepare(
      'SELECT * FROM courses WHERE user_id = ? ORDER BY weekday, start_section, created_at',
    )
      .bind(user.id)
      .all<CourseRow>();
    return ok(rows.results.map(mapCourse));
  });

  router.post('/api/courses', async ({ request, env, user }) => {
    const config = await getSemesterConfig(env);
    const input = readCourseInput(await readJsonBody(request), config.sections.length);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await insertCourse(env, user.id, id, input, now).run();
    const row = await env.DB.prepare('SELECT * FROM courses WHERE id = ?').bind(id).first<CourseRow>();
    return ok(mapCourse(row as CourseRow), 201);
  });

  router.put('/api/courses/:id', async ({ request, env, params, user }) => {
    await findOwnedCourse(env, params.id, user.id);
    const config = await getSemesterConfig(env);
    const input = readCourseInput(await readJsonBody(request), config.sections.length);
    const now = new Date().toISOString();
    await env.DB.prepare(
      `UPDATE courses
       SET name = ?, teacher = ?, location = ?, weekday = ?, start_section = ?, end_section = ?,
           start_week = ?, end_week = ?, parity = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    )
      .bind(
        input.name,
        input.teacher,
        input.location,
        input.weekday,
        input.startSection,
        input.endSection,
        input.startWeek,
        input.endWeek,
        input.parity,
        now,
        params.id,
        user.id,
      )
      .run();
    const row = await env.DB.prepare('SELECT * FROM courses WHERE id = ?').bind(params.id).first<CourseRow>();
    return ok(mapCourse(row as CourseRow));
  });

  router.delete('/api/courses/:id', async ({ env, params, user }) => {
    await findOwnedCourse(env, params.id, user.id);
    await env.DB.prepare('DELETE FROM courses WHERE id = ? AND user_id = ?').bind(params.id, user.id).run();
    return ok({ deleted: true });
  });
}
