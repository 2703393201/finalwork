import type { User } from './auth';

export interface Ctx {
  request: Request;
  env: Env;
  url: URL;
  params: Record<string, string>;
  user: User;
  sessionHash: string | null;
}

export type Handler = (ctx: Ctx) => Promise<Response> | Response;

interface Route {
  method: string;
  segments: string[];
  handler: Handler;
}

export interface Router {
  get(pattern: string, handler: Handler): void;
  post(pattern: string, handler: Handler): void;
  put(pattern: string, handler: Handler): void;
  patch(pattern: string, handler: Handler): void;
  delete(pattern: string, handler: Handler): void;
  match(method: string, pathname: string): { handler: Handler; params: Record<string, string> } | null;
}

export function createRouter(): Router {
  const routes: Route[] = [];
  const add = (method: string, pattern: string, handler: Handler): void => {
    routes.push({ method, segments: pattern.split('/').filter(Boolean), handler });
  };

  return {
    get: (pattern, handler) => add('GET', pattern, handler),
    post: (pattern, handler) => add('POST', pattern, handler),
    put: (pattern, handler) => add('PUT', pattern, handler),
    patch: (pattern, handler) => add('PATCH', pattern, handler),
    delete: (pattern, handler) => add('DELETE', pattern, handler),
    match(method, pathname) {
      const parts = pathname.split('/').filter(Boolean);
      for (const route of routes) {
        if (route.method !== method) continue;
        const params: Record<string, string> = {};
        let matched = true;
        for (let index = 0; index < route.segments.length; index += 1) {
          const segment = route.segments[index];
          if (segment === '*') {
            params['*'] = parts
              .slice(index)
              .map((part) => decodeURIComponent(part))
              .join('/');
            return { handler: route.handler, params };
          }
          if (index >= parts.length) {
            matched = false;
            break;
          }
          if (segment.startsWith(':')) {
            params[segment.slice(1)] = decodeURIComponent(parts[index]);
          } else if (segment !== parts[index]) {
            matched = false;
            break;
          }
        }
        if (matched && route.segments.length === parts.length) {
          return { handler: route.handler, params };
        }
      }
      return null;
    },
  };
}
