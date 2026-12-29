import { ok, readJsonBody } from '../lib/http';
import { mapPreferences, type Preferences, type PreferencesRow, upsertPreferences } from '../lib/records';
import type { Router } from '../lib/router';
import { readPreferencesInput } from '../lib/validators';

// 与 preferences 表的列默认值保持一致
export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'light',
  currentWeek: null,
  scheduleView: 'week',
  classroomView: 'list',
  booksView: 'card',
};

async function loadPreferences(env: Env, userId: string): Promise<Preferences> {
  const row = await env.DB.prepare('SELECT * FROM preferences WHERE user_id = ?')
    .bind(userId)
    .first<PreferencesRow>();
  return row ? mapPreferences(row) : { ...DEFAULT_PREFERENCES };
}

export function registerPreferenceRoutes(router: Router): void {
  // 无记录时返回默认值，不写库
  router.get('/api/preferences', async ({ env, user }) => ok(await loadPreferences(env, user.id)));

  router.put('/api/preferences', async ({ request, env, user }) => {
    const patch = readPreferencesInput(await readJsonBody(request));
    const merged: Preferences = { ...(await loadPreferences(env, user.id)), ...patch };
    await upsertPreferences(env, user.id, merged, new Date().toISOString()).run();
    return ok(merged);
  });
}
