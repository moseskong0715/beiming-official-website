-- V57：resource 收藏表（2026-12-23 定）
--
-- 资源库右抽屉的「收藏夹」段的数据源。此前只有云盘侧（beiming-drive）有收藏，
-- 官网 resource 没有任何用户侧标记接口，收藏按钮与列表都无从落地。
--
-- 表结构：一个用户对一个资源一条收藏（唯一键），created_at 记首次收藏时间
-- （重复收藏不刷新，见 api-reference「我的下载记录与收藏」）。
-- 写路径与其他 resource 业务表一样走 replaceRows（整表替换），所以 loadAll 必须读回全部行，
-- 否则下一次任何业务写都会把收藏整表清掉。

CREATE TABLE IF NOT EXISTS resource_favorites (
    id            uuid PRIMARY KEY,
    actor_user_id text        NOT NULL,
    resource_id   text        NOT NULL,
    created_at    timestamptz NOT NULL,
    UNIQUE (actor_user_id, resource_id)
);

CREATE INDEX IF NOT EXISTS idx_resource_favorites_actor ON resource_favorites(actor_user_id, created_at DESC);
