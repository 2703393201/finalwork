-- 账号表
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  password_salt TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  seeded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

-- 公共基础表：无用户归属，仅后端维护
CREATE TABLE IF NOT EXISTS buildings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS classrooms (
  id TEXT PRIMARY KEY,
  building_id TEXT NOT NULL REFERENCES buildings(id),
  floor INTEGER NOT NULL,
  room_number TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  open_time TEXT NOT NULL,
  has_socket INTEGER NOT NULL DEFAULT 0,
  distance_dorm INTEGER NOT NULL,
  distance_library INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_classrooms_building_id ON classrooms(building_id);

CREATE TABLE IF NOT EXISTS classroom_occupancy (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL,
  start_section INTEGER NOT NULL,
  end_section INTEGER NOT NULL,
  title TEXT
);
CREATE INDEX IF NOT EXISTS idx_occupancy_classroom_weekday ON classroom_occupancy(classroom_id, weekday);

-- 个人数据表：均带 user_id，按账号隔离
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  teacher TEXT,
  location TEXT,
  weekday INTEGER NOT NULL,
  start_section INTEGER NOT NULL,
  end_section INTEGER NOT NULL,
  start_week INTEGER NOT NULL,
  end_week INTEGER NOT NULL,
  parity TEXT NOT NULL DEFAULT 'every',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON courses(user_id);

CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  author TEXT,
  course_name TEXT,
  price REAL NOT NULL,
  condition TEXT NOT NULL,
  contact TEXT NOT NULL,
  description TEXT,
  cover_key TEXT,
  status TEXT NOT NULL DEFAULT 'on_sale',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_books_user_id ON books(user_id);
CREATE INDEX IF NOT EXISTS idx_books_status ON books(status);

CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS idx_favorites_user_type ON favorites(user_id, target_type);

CREATE TABLE IF NOT EXISTS preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'light',
  current_week INTEGER,
  schedule_view TEXT NOT NULL DEFAULT 'week',
  classroom_view TEXT NOT NULL DEFAULT 'list',
  books_view TEXT NOT NULL DEFAULT 'card',
  updated_at TEXT NOT NULL
);

-- 内置演示账号：未登录请求按该账号作用域处理
INSERT OR IGNORE INTO users (id, username, is_demo, seeded, created_at)
VALUES ('demo', 'demo', 1, 0, datetime('now'));
