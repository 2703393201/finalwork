import { schema, seed, uid, type Data } from "./data";
const key = (name: string) => "campus.v1.data:" + name;
async function digest(password: string, salt: string) {
  const bytes = new TextEncoder();
  const k = await crypto.subtle.importKey(
    "raw",
    bytes.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return Array.from(
    new Uint8Array(
      await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          hash: "SHA-256",
          iterations: 600000,
          salt: bytes.encode(salt),
        },
        k,
        256,
      ),
    ),
  ).join(",");
}
export const endpoints = {
  courses: "/api/courses",
  books: "/api/books",
  rooms: "/api/classrooms",
  favorites: "/api/favorites",
  auth: "/api/auth",
  backup: "/api/backup",
  uploads: "/api/uploads",
  config: "/api/config",
};
export interface Repository {
  current(): string;
  load(name: string): Data;
  save(name: string, data: Data): void;
  login(name: string, password: string, register: boolean): Promise<void>;
  switchTo(name: string): void;
}
export const api: Repository = {
  current: () => localStorage.getItem("campus.user") || "",
  load(name) {
    const raw = localStorage.getItem(key(name));
    if (raw) return schema.parse(JSON.parse(raw));
    const d = seed();
    this.save(name, d);
    return d;
  },
  save(name, d) {
    localStorage.setItem(key(name), JSON.stringify(d));
  },
  async login(name, password, register) {
    const k = "campus.auth:" + name;
    const raw = localStorage.getItem(k);
    if (register && raw) throw Error("用户名已存在");
    const salt = raw ? JSON.parse(raw).salt : uid();
    const hash = await digest(password, salt);
    if (register) localStorage.setItem(k, JSON.stringify({ salt, hash }));
    else if (!raw || JSON.parse(raw).hash !== hash)
      throw Error("用户名或密码错误");
    this.switchTo(name);
  },
  switchTo(name) {
    this.load(name);
    localStorage.setItem("campus.user", name);
    location.reload();
  },
};

export const API_BASE_URL = '/api';

export interface ApiIssue {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details: ApiIssue[] | null;
}

export type ApiResponse<T> =
  | { data: T; error: null }
  | { data: null; error: ApiErrorPayload };
