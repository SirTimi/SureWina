-- Agent app: devices with push tokens, and the agent notification inbox.

CREATE TABLE "agent_devices" (
    "device_id" TEXT NOT NULL,
    "agent_id" TEXT NOT NULL,
    "push_token" VARCHAR(255) NOT NULL,
    "platform" VARCHAR(16) NOT NULL,
    "app_version" VARCHAR(32),
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_devices_pkey" PRIMARY KEY ("device_id")
);

CREATE UNIQUE INDEX "agent_devices_push_token_key" ON "agent_devices"("push_token");
CREATE INDEX "agent_devices_agent_id_idx" ON "agent_devices"("agent_id");

ALTER TABLE "agent_devices" ADD CONSTRAINT "agent_devices_agent_id_fkey"
    FOREIGN KEY ("agent_id") REFERENCES "agents"("agent_id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "agent_notifications" (
    "notification_id" TEXT NOT NULL,
    "agent_id" TEXT NOT NULL,
    "kind" VARCHAR(32) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" VARCHAR(1000) NOT NULL,
    "data" JSONB,
    "dedupe_key" VARCHAR(160),
    "read_at" TIMESTAMP(3),
    "pushed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_notifications_pkey" PRIMARY KEY ("notification_id")
);

CREATE UNIQUE INDEX "agent_notifications_dedupe_key_key" ON "agent_notifications"("dedupe_key");
CREATE INDEX "agent_notifications_agent_id_created_at_idx" ON "agent_notifications"("agent_id", "created_at");
CREATE INDEX "agent_notifications_pushed_at_created_at_idx" ON "agent_notifications"("pushed_at", "created_at");

ALTER TABLE "agent_notifications" ADD CONSTRAINT "agent_notifications_agent_id_fkey"
    FOREIGN KEY ("agent_id") REFERENCES "agents"("agent_id") ON DELETE CASCADE ON UPDATE CASCADE;
