export const POSTGRES_DDL_SCHEMA = `-- Jules × Manus 2.0 — Core Control & Billing PostgreSQL Schema
-- Complete DDL for Tasks (status & mode), Steps (linked to tasks), Artifacts,
-- Workspaces, Idempotency Keys, Encrypted Browser Profiles, MCP Hub, and Billing Ledger.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE workspaces (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                TEXT NOT NULL UNIQUE,
  name                TEXT NOT NULL,
  credit_balance_usd  NUMERIC(12, 6) NOT NULL DEFAULT 100.000000,
  credit_reserved_usd NUMERIC(12, 6) NOT NULL DEFAULT 0.000000,
  egress_allowlist    TEXT[] NOT NULL DEFAULT ARRAY['api.github.com', 'registry.npmjs.org', 'pypi.org'],
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tasks (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id        UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  workflow_run_id     TEXT NOT NULL UNIQUE,
  trigger_source      TEXT NOT NULL,
  external_ref_id     TEXT,
  repository          TEXT,
  branch              TEXT,
  title               TEXT NOT NULL,
  prompt              TEXT NOT NULL,
  status              TEXT NOT NULL CHECK (status IN (
    'QUEUED','PLANNING','AWAITING_HITL','EXECUTING',
    'WIDE_RESEARCH','VERIFYING','HIBERNATED','COMPLETED','FAILED'
  )),
  mode                TEXT NOT NULL CHECK (mode IN ('lite', 'standard', 'max')),
  compute_mode        TEXT NOT NULL CHECK (compute_mode IN ('ephemeral', 'persistent')),
  budget_cap_usd      NUMERIC(10, 4) NOT NULL DEFAULT 25.0000,
  total_cost_usd      NUMERIC(12, 6) NOT NULL DEFAULT 0.000000,
  loop_strike_count   INT NOT NULL DEFAULT 0,
  pr_url              TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tasks_workspace_status ON tasks(workspace_id, status, created_at DESC);

CREATE TABLE steps (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id             UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  step_order          INT NOT NULL,
  category            TEXT NOT NULL CHECK (category IN (
    'planning','thinking','bash','browser','sub_agents','critic','media'
  )),
  title               TEXT NOT NULL,
  status              TEXT NOT NULL CHECK (status IN (
    'pending','running','awaiting_approval','completed','failed','circuit_broken'
  )),
  model_used          TEXT NOT NULL,
  tier                TEXT NOT NULL CHECK (tier IN ('lite', 'standard', 'max')),
  duration_ms         INT NOT NULL DEFAULT 0,
  prompt_tokens       INT NOT NULL DEFAULT 0,
  completion_tokens   INT NOT NULL DEFAULT 0,
  cached_tokens       INT NOT NULL DEFAULT 0,
  cost_usd            NUMERIC(12, 6) NOT NULL DEFAULT 0,
  log_object_key      TEXT,
  error_signature     TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_steps_task_order ON steps(task_id, step_order ASC);

CREATE TABLE artifacts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id             UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  step_id             UUID REFERENCES steps(id) ON DELETE SET NULL,
  kind                TEXT NOT NULL CHECK (kind IN (
    'code_diff','video','pdf','slides','image','web_preview','vm_snapshot'
  )),
  title               TEXT NOT NULL,
  tooling             TEXT NOT NULL,
  object_uri          TEXT NOT NULL, -- s3://artifacts-bucket/{workspace_id}/{task_id}/{id}
  checksum_sha256     TEXT,
  size_bytes          BIGINT NOT NULL DEFAULT 0,
  metadata_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_artifacts_task ON artifacts(task_id, created_at DESC);

CREATE TABLE billing_ledger (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id        UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  task_id             UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  charge_type         TEXT NOT NULL CHECK (charge_type IN (
    'llm_tokens', 'vm_ephemeral', 'vm_persistent', 'media_gateway'
  )),
  model_or_resource   TEXT NOT NULL,
  prompt_tokens       INT NOT NULL DEFAULT 0,
  completion_tokens   INT NOT NULL DEFAULT 0,
  cached_tokens       INT NOT NULL DEFAULT 0,
  compute_seconds     NUMERIC(10, 2) NOT NULL DEFAULT 0,
  amount_usd          NUMERIC(12, 6) NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_billing_task ON billing_ledger(task_id, created_at DESC);

CREATE TABLE idempotency_keys (
  idempotency_key     TEXT PRIMARY KEY,
  workspace_id        UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  source              TEXT NOT NULL,
  task_id             UUID REFERENCES tasks(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at          TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '24 hours')
);

CREATE TABLE browser_profiles (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id        UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  profile_name        TEXT NOT NULL,
  kms_key_id          TEXT NOT NULL,
  encrypted_blob      BYTEA NOT NULL, -- AES-256-GCM envelope-encrypted cookies + storageState
  auth_tag            BYTEA NOT NULL,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, profile_name)
);

CREATE TABLE mcp_connections (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id        UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  server_name         TEXT NOT NULL,
  transport           TEXT NOT NULL,
  endpoint            TEXT NOT NULL,
  read_enabled        BOOLEAN NOT NULL DEFAULT true,
  write_enabled       BOOLEAN NOT NULL DEFAULT false,
  write_requires_hitl BOOLEAN NOT NULL DEFAULT true,
  encrypted_secret    BYTEA,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
