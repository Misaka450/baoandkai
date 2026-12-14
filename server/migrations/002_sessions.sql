-- =====================================================
-- 包包和恺恺的小窝 - Session 管理
-- 版本: 2.1.0
-- =====================================================

-- -------------------------------------------------------
-- 2. Session 表（替代 users.token 字段）
-- 支持多设备登录、单个 Session 吊销、安全哈希存储
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL,          -- SHA-256(token)，避免明文存储
  csrf_token VARCHAR(64) NOT NULL,           -- CSRF 保护令牌
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,      -- 过期时间
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- -------------------------------------------------------
-- 3. 自动清理过期 Session 的函数
-- -------------------------------------------------------
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM sessions WHERE expires_at <= NOW();
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- 可选：迁移旧版 users.token 到 sessions 表（仅旧库保留这两列时）
-- 新版 001_init.sql 不创建旧字段，因此先检查列是否存在，再动态执行 SQL。
-- PostgreSQL 17 的 sha256(bytea) 与应用端 SHA-256(token UTF-8) 的格式一致。
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'users'
      AND column_name = 'token'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'users'
      AND column_name = 'token_expires'
  ) THEN
    EXECUTE $migration$
      UPDATE sessions AS s
      SET token_hash = encode(sha256(convert_to(u.token, 'UTF8')), 'hex')
      FROM users AS u
      WHERE s.user_id = u.id
        AND s.token_hash = u.token
        AND u.token IS NOT NULL
        AND u.token_expires > NOW();

      INSERT INTO sessions (user_id, token_hash, csrf_token, expires_at)
      SELECT u.id, encode(sha256(convert_to(u.token, 'UTF8')), 'hex'), 'migrated', u.token_expires
      FROM users AS u
      WHERE u.token IS NOT NULL
        AND u.token_expires > NOW()
        AND NOT EXISTS (
          SELECT 1
          FROM sessions AS s
          WHERE s.user_id = u.id
            AND s.token_hash = encode(sha256(convert_to(u.token, 'UTF8')), 'hex')
        )
    $migration$;
  END IF;
END $$;

-- 修复早期 002 曾以明文写入 token_hash 的仍有效迁移会话。
-- 仅处理带有旧迁移标记且尚非 SHA-256 小写十六进制格式的值；重跑时结果已符合格式。
UPDATE sessions
SET token_hash = encode(sha256(convert_to(token_hash, 'UTF8')), 'hex')
WHERE expires_at > NOW()
  AND csrf_token = 'migrated'
  AND token_hash !~ '^[0-9a-f]{64}$';
