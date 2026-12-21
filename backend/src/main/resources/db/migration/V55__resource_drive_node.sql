-- V55：resource 接入北冥云盘文件后端（DRIVE_NODE，2026-12-21 定）
--
-- 变化三件事：
--   1. 下载入口 provider 白名单加 DRIVE_NODE（文件实体在云盘共享树里）；
--   2. 入口多存两列 drive_node_path / drive_node_id（云盘全站路径 + 节点 id）；
--   3. 新增 resource_drive_bindings 单行表，存「用哪个云盘账号、哪个库根」的绑定。
--
-- 为什么单独建绑定表而不是塞进 resource_items / 配置表：
--   绑定的语义是「整站唯一一条」，与资源条目无关；放 admin_settings 之类又要跨模块读，
--   而 resource 不该去读别的模块的表。自建一张单行表最省事，也方便 loadAll 一并读回。

-- ---------- 1. provider 白名单加 DRIVE_NODE ----------
-- V6 建表时用的是内联 CHECK，Postgres 自动命名为 <表名>_provider_check。
-- 两种可能的命名都 DROP 一次，幂等可重跑。
ALTER TABLE resource_download_entries DROP CONSTRAINT IF EXISTS resource_download_entries_provider_check;
ALTER TABLE resource_download_entries
    ADD CONSTRAINT resource_download_entries_provider_check
    CHECK (provider IN ('CLOUDREVE_SHARE', 'EXTERNAL_URL', 'DRIVE_NODE'));

-- ---------- 2. 入口补两列 ----------
-- drive_node_path：云盘全站绝对路径，/ 开头，DRIVE_NODE 必填，其它 provider 为 null。
-- drive_node_id：云盘返回的节点 id（bigint），写入时由 /verify 解析后落库，客户端可传可不传。
ALTER TABLE resource_download_entries ADD COLUMN IF NOT EXISTS drive_node_path text;
ALTER TABLE resource_download_entries ADD COLUMN IF NOT EXISTS drive_node_id   bigint;

COMMENT ON COLUMN resource_download_entries.drive_node_path IS 'DRIVE_NODE：云盘全站绝对路径；其它 provider 为 null';
COMMENT ON COLUMN resource_download_entries.drive_node_id   IS 'DRIVE_NODE：云盘节点 id（/verify 解析结果）';

-- ---------- 3. 库根绑定（单行） ----------
-- singleton 恒为 true 且主键固定，保证只有一行；想换绑定就是 UPDATE 那一行。
CREATE TABLE IF NOT EXISTS resource_drive_bindings (
    id              integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    owner_email     text        NOT NULL,
    root_path       text        NOT NULL,
    root_node_id    bigint,
    status          text        NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INVALID')),
    last_verified_at timestamptz,
    updated_by      text        NOT NULL,
    updated_at      timestamptz NOT NULL
);

COMMENT ON TABLE resource_drive_bindings IS 'resource 使用北冥云盘的库根绑定，恒为单行（id=1）；未绑定 = 无行';
COMMENT ON COLUMN resource_drive_bindings.owner_email IS '云盘里那个普通 USER 账号的邮箱，按它的 ACL 判定下载权';
COMMENT ON COLUMN resource_drive_bindings.status IS 'ACTIVE=最近一次验证通过；INVALID=最近一次验证失败（旧值保留）';
