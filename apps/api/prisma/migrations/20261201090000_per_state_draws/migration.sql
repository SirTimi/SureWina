-- Per-state draws. Draws are separate per state: each state that is
-- switched on gets its own draw of each product at each draw time, with its
-- own pool and winners. Nothing changes until a SUPER admin switches a
-- state on: with no state on, draws stay national (state_code NULL).

CREATE TABLE "draw_states" (
  "state_code"    VARCHAR(3)   NOT NULL,
  "name"          VARCHAR(60)  NOT NULL,
  "active"        BOOLEAN      NOT NULL DEFAULT false,
  "changed_by"    TEXT,
  "changed_at"    TIMESTAMP(3),
  "change_reason" VARCHAR(500),
  "created_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"    TIMESTAMP(3) NOT NULL,
  CONSTRAINT "draw_states_pkey" PRIMARY KEY ("state_code"),
  CONSTRAINT "draw_states_code_format" CHECK ("state_code" ~ '^[A-Z]{2,3}$'),
  -- Switching a state on or off always records who, when and why.
  CONSTRAINT "draw_states_change_recorded" CHECK (
    "changed_at" IS NULL OR ("changed_by" IS NOT NULL AND "change_reason" IS NOT NULL)
  )
);

-- All 36 states and the FCT, switched off.
INSERT INTO "draw_states" ("state_code", "name", "updated_at") VALUES
  ('ABI', 'Abia', CURRENT_TIMESTAMP),
  ('ADA', 'Adamawa', CURRENT_TIMESTAMP),
  ('AKW', 'Akwa Ibom', CURRENT_TIMESTAMP),
  ('ANA', 'Anambra', CURRENT_TIMESTAMP),
  ('BAU', 'Bauchi', CURRENT_TIMESTAMP),
  ('BAY', 'Bayelsa', CURRENT_TIMESTAMP),
  ('BEN', 'Benue', CURRENT_TIMESTAMP),
  ('BOR', 'Borno', CURRENT_TIMESTAMP),
  ('CRO', 'Cross River', CURRENT_TIMESTAMP),
  ('DEL', 'Delta', CURRENT_TIMESTAMP),
  ('EBO', 'Ebonyi', CURRENT_TIMESTAMP),
  ('EDO', 'Edo', CURRENT_TIMESTAMP),
  ('EKI', 'Ekiti', CURRENT_TIMESTAMP),
  ('ENU', 'Enugu', CURRENT_TIMESTAMP),
  ('FCT', 'Federal Capital Territory', CURRENT_TIMESTAMP),
  ('GOM', 'Gombe', CURRENT_TIMESTAMP),
  ('IMO', 'Imo', CURRENT_TIMESTAMP),
  ('JIG', 'Jigawa', CURRENT_TIMESTAMP),
  ('KAD', 'Kaduna', CURRENT_TIMESTAMP),
  ('KAN', 'Kano', CURRENT_TIMESTAMP),
  ('KAT', 'Katsina', CURRENT_TIMESTAMP),
  ('KEB', 'Kebbi', CURRENT_TIMESTAMP),
  ('KOG', 'Kogi', CURRENT_TIMESTAMP),
  ('KWA', 'Kwara', CURRENT_TIMESTAMP),
  ('LAG', 'Lagos', CURRENT_TIMESTAMP),
  ('NAS', 'Nasarawa', CURRENT_TIMESTAMP),
  ('NIG', 'Niger', CURRENT_TIMESTAMP),
  ('OGU', 'Ogun', CURRENT_TIMESTAMP),
  ('OND', 'Ondo', CURRENT_TIMESTAMP),
  ('OSU', 'Osun', CURRENT_TIMESTAMP),
  ('OYO', 'Oyo', CURRENT_TIMESTAMP),
  ('PLA', 'Plateau', CURRENT_TIMESTAMP),
  ('RIV', 'Rivers', CURRENT_TIMESTAMP),
  ('SOK', 'Sokoto', CURRENT_TIMESTAMP),
  ('TAR', 'Taraba', CURRENT_TIMESTAMP),
  ('YOB', 'Yobe', CURRENT_TIMESTAMP),
  ('ZAM', 'Zamfara', CURRENT_TIMESTAMP);

ALTER TABLE "draws" ADD COLUMN "state_code" VARCHAR(3);

ALTER TABLE "draws"
  ADD CONSTRAINT "draws_state_code_fkey" FOREIGN KEY ("state_code")
  REFERENCES "draw_states"("state_code") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "draws_state_code_status_idx" ON "draws"("state_code", "status");
