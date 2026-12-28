import { getSemesterConfig } from '../lib/config';
import { ok } from '../lib/http';
import type { Router } from '../lib/router';

// 学期配置为公开只读：默认周次与作息时间表由后端在 KV 中维护
export function registerConfigRoutes(router: Router): void {
  router.get('/api/config', async ({ env }) => ok(await getSemesterConfig(env)));
}
