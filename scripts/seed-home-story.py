#!/usr/bin/env python3
"""
把 docs/rules/home-story-v2.seed.json 灌进北冥官网内容库的首页绘卷（HERO.story）。

为什么用 HTTP 接口而不是直接写库：首页配置的保存/发布有 schema 校验、审计和幂等记录，
直插 content_home_configs 会绕过它们，后端内存里的 publishedHome 也认不到。

用法（在仓库根目录）：
  python scripts/seed-home-story.py --token <OWNER/ADMIN 令牌> [--base http://127.0.0.1:18135] [--dry-run]

要点：
  - 真源是内容库。改文案先改 seed 文件，再跑本脚本：PUT /api/v1/content/admin/home 存草稿 →
    PATCH .../home/publish 发布。公开首页读的就是已发布版本。
  - sections 是整份覆盖：脚本先读现有草稿（没有草稿才退到已发布版本）的 sections，
    只替换 HERO 区块里的 story，其余区块和 seo 原样带回。
    ⚠ 已发布版本返回的 sections 里 items 可能是展开后的内容，所以优先用草稿；
      只有完全没有草稿时才从已发布版本取，跑完请人工核对非 HERO 区块。
  - idempotencyKey 按 seed 文件内容做哈希：同样的内容重复跑不会产生新版本。
  - entries 里的 S01–S05 是补桥彩蛋（scene=S, kind=S），必须与 scene 同步；普通幕带 kind=S
    会被后端 400/40001 拒绝。
"""
import argparse
import hashlib
import json
import re
import sys
import urllib.error
import urllib.request

HISTORY_REASON = "同步首页绘卷字幕池 V2（巷陌与人家）"


def call(base, path, token, body=None, method="POST"):
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(base.rstrip("/") + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + token)
    if data:
        req.add_header("Content-Type", "application/json; charset=utf-8")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", errors="replace")
        try:
            return exc.code, json.loads(raw)
        except json.JSONDecodeError:
            return exc.code, {"raw": raw}


def story_payload(seed):
    """去掉 _ 开头的说明字段，只留后端契约认识的字段。"""
    return {k: v for k, v in seed.items() if not k.startswith("_")}


UNSAFE = re.compile(r"<[^>]*>|(?:javascript|data|vbscript):|https?://", re.I)
SCENES = ("B", "C", "D", "E", "F", "S")
KINDS = ("M", "N", "T", "L", "S")
TITLES = ("A", "B", "C", "D", "E", "F", "S")


def check(story):
    """按 docs/api-reference.md 的 story 契约本地校验，和后端 validateHomeStories 同口径。

    后端拒绝的配置在本地先拦住，避免「跑一次脚本才发现 400」。
    """
    problems = []
    if story.get("schemaVersion") != 1:
        problems.append("schemaVersion 必须是 1")
    if not isinstance(story.get("edition"), str) or not story["edition"].strip():
        problems.append("edition 不能为空")
    titles = story.get("titles") or {}
    for key in TITLES:
        value = titles.get(key)
        if not isinstance(value, str) or not value.strip() or UNSAFE.search(value):
            problems.append(f"titles.{key} 缺失、为空或含标签/外链")
    entries = story.get("entries") or []
    if not isinstance(entries, list):
        return problems + ["entries 必须是数组"]
    if len(entries) > 168:
        problems.append(f"entries {len(entries)} 条，超过 168")
    seen = set()
    for item in entries:
        eid = item.get("id")
        if not isinstance(eid, str) or not eid.strip():
            problems.append("存在空 id")
            continue
        if eid in seen:
            problems.append(f"{eid} id 重复")
        seen.add(eid)
        scene, kind = item.get("scene"), item.get("kind")
        if scene not in SCENES:
            problems.append(f"{eid} scene 非法：{scene}")
        if kind not in KINDS:
            problems.append(f"{eid} kind 非法：{kind}")
        if (scene == "S") != (kind == "S"):
            problems.append(f"{eid} scene/kind 的 S 必须同真同假（现状 scene={scene} kind={kind}）")
        for field in ("topic", "text"):
            value = item.get(field)
            if not isinstance(value, str) or not value.strip():
                problems.append(f"{eid} {field} 为空")
            elif UNSAFE.search(value):
                problems.append(f"{eid} {field} 含标签或外链：{value[:24]}")
        text = item.get("text") or ""
        if len(text) > 80:
            problems.append(f"{eid} 正文 {len(text)} 字，超过 80")
        if not isinstance(item.get("numbered"), bool):
            problems.append(f"{eid} numbered 必须是布尔")
        elif item["numbered"] != bool(re.search(r"\d", text)):
            problems.append(f"{eid} numbered 与正文数字不一致")
    return problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--token", required=True, help="OWNER 或 ADMIN 的访问令牌")
    ap.add_argument("--base", default="http://127.0.0.1:18135")
    ap.add_argument("--seed", default="scripts/home-story-v2.seed.json")
    ap.add_argument("--dry-run", action="store_true", help="只打印将要替换的 story，不真发")
    args = ap.parse_args()

    with open(args.seed, encoding="utf-8") as f:
        seed = json.load(f)
    story = story_payload(seed)
    if len(story.get("entries", [])) == 0:
        print("seed 里没有 entries，停止")
        return 1
    problems = check(story)
    if problems:
        print("seed 不符合首页绘卷契约，未发送：")
        for item in problems:
            print("  - " + item)
        return 1

    status, current = call(args.base, "/api/v1/content/admin/home", args.token, method="GET")
    if status != 200 or current.get("code") != 0:
        print(f"读后台首页失败 {status} {current.get('code')} {current.get('message')}")
        return 1
    data = current["data"]
    draft = data.get("draft")
    published = data.get("published")
    source = draft or published
    if not source:
        print("后台既没有草稿也没有已发布首页，停止（先人工建一份首页配置）")
        return 1
    if not draft:
        print("注意：没有草稿，使用已发布版本的 sections；非 HERO 区块的 items 可能是展开后的内容，请跑完核对")
    sections = source.get("sections") or []
    hero = next((s for s in sections if s.get("type") == "HERO"), None)
    if hero is None:
        print("现有首页没有 HERO 区块，停止（本脚本不会新建 HERO）")
        return 1
    hero["story"] = story
    seo = source.get("seo")

    if args.dry_run:
        print(f"[dry] 现有 sections {len(sections)} 个，HERO.story 将替换为 "
              f"{len(story['entries'])} 条字幕、{len(story.get('encounters', []))} 个互动")
        print(f"[dry] 当前发布版本：{published.get('version') if published else None}")
        return 0

    fingerprint = hashlib.sha256(json.dumps(story, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]
    save_key = f"home-story-v2-{fingerprint}"
    status, saved = call(args.base, "/api/v1/content/admin/home", args.token,
                         {"sections": sections, "seo": seo, "reason": HISTORY_REASON, "idempotencyKey": save_key},
                         method="PUT")
    if status not in (200, 201) or saved.get("code") != 0:
        print(f"保存草稿失败 {status} {saved.get('code')} {saved.get('message')}")
        return 1
    draft_story = saved["data"]["draft"]["sections"]
    saved_entries = next((s.get("story", {}).get("entries") for s in draft_story if s.get("type") == "HERO"), None) or []
    print(f"草稿已保存：{len(saved_entries)} 条字幕")

    status, pub = call(args.base, "/api/v1/content/admin/home/publish", args.token,
                       {"reason": HISTORY_REASON, "idempotencyKey": save_key + "-publish"}, method="PATCH")
    if status not in (200, 201) or pub.get("code") != 0:
        print(f"发布失败 {status} {pub.get('code')} {pub.get('message')}")
        return 1
    version = pub["data"]["published"]["version"]
    print(f"已发布版本 {version}")

    # 公开回读核对条数（公开响应按白名单清洗，只对比数量与 id）
    status, public = call(args.base, "/api/v1/content/home", None, method="GET")
    if status != 200 or public.get("code") != 0:
        print(f"公开回读失败 {status} {public.get('code')}")
        return 1
    got = [s.get("story", {}).get("entries") for s in public["data"]["sections"] if s.get("type") == "HERO"]
    public_entries = got[0] if got and got[0] else []
    print(f"公开回读：{len(public_entries)} 条字幕，{len(public_entries) == len(story['entries']) and '一致' or '数量不一致，请检查'}")
    return 0 if len(public_entries) == len(story["entries"]) else 1


if __name__ == "__main__":
    sys.exit(main())
