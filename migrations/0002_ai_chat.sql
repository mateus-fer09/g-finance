CREATE TABLE ai_credentials (user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE, ciphertext TEXT NOT NULL, iv TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE ai_conversations (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, title TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX ai_conversations_user ON ai_conversations(user_id, updated_at DESC);
CREATE TABLE ai_messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK(role IN ('user','model')), content TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX ai_messages_conversation ON ai_messages(user_id, conversation_id, created_at);
CREATE TABLE ai_rate_limit (user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE, window_start INTEGER NOT NULL, count INTEGER NOT NULL);
