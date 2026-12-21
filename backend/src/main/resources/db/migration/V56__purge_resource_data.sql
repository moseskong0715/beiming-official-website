-- V56：清空存量资源数据（2026-12-21 花蝉定）
--
-- 背景：resource 从「Cloudreve 分享链接」全面转向「北冥云盘文件后端」。
-- 旧库里的资源条目、版本、下载入口、下载记录都是按老模型建的，混进来会让
-- provider 迁移不干净（老 entry 没有 drive_node_path，一发布就带不出票）。
-- 花蝉拍板：存量资源一次性清掉，重新录。
--
-- 清哪些：
--   resource_download_records、resource_download_entries、resource_versions、resource_items
--   —— 资源主体与它的从属数据；
--   app_idempotency_records 里 scope 以 resource. 开头的记录（老幂等键重放会拿到脏响应）；
--   app_audit_logs 里 target_type='RESOURCE' 的历史审计（审计指向的资源对象已不存在）。
--
-- 保哪些（不删）：
--   resource_categories —— 分类是可复用的字典，删了前台分类栏全空；
--   resource_drive_bindings —— 绑定是配置，不是数据。
--
-- 用 DELETE 子查询而不是 TRUNCATE，避免 CASCADE 误伤、也避开 TRUNCATE 需要表锁的开销。

DELETE FROM resource_download_records;
DELETE FROM resource_download_entries;
DELETE FROM resource_versions;
DELETE FROM resource_items;
DELETE FROM app_idempotency_records WHERE scope LIKE 'resource.%';
DELETE FROM app_audit_logs WHERE target_type = 'RESOURCE';
