from __future__ import annotations
from app.db import db
from app.services.common import now, row, rows
from app.services.keymode import (
    MODE_DIGEST,
    MODE_PATH,
    DESCRIPTION,
    normalize_mode,
    resolve_key,
)


def overview(project_id: int = 1) -> dict:
    with db() as conn:
        p = row(conn.execute("SELECT * FROM projects WHERE id=?", (project_id,)).fetchone())
        pol = row(conn.execute("SELECT * FROM policy WHERE id=1").fetchone())
        depth = conn.execute(
            "SELECT COUNT(*) AS c FROM cache_entries WHERE project_id=? AND state='有效'",
            (project_id,),
        ).fetchone()["c"]
        size = conn.execute(
            "SELECT COALESCE(SUM(size_kb),0) AS s FROM cache_entries WHERE project_id=? AND state='有效'",
            (project_id,),
        ).fetchone()["s"]
        return {"工程": p, "策钉": pol, "有效条数": depth, "占用KB": size}


def list_projects() -> list[dict]:
    with db() as conn:
        return rows(conn.execute("SELECT * FROM projects ORDER BY id").fetchall())


def list_modules(project_id: int) -> list[dict]:
    with db() as conn:
        return rows(
            conn.execute(
                "SELECT * FROM modules WHERE project_id=? ORDER BY id", (project_id,)
            ).fetchall()
        )


def list_changes(project_id: int) -> list[dict]:
    with db() as conn:
        return rows(
            conn.execute(
                "SELECT * FROM changes WHERE project_id=? ORDER BY id DESC LIMIT 40",
                (project_id,),
            ).fetchall()
        )


def add_change(
    project_id: int,
    path: str,
    digest: str,
    module_id: int | None = None,
    module_name: str = "",
) -> dict:
    path = (path or "").strip()
    digest = (digest or "").strip()
    with db() as conn:
        mname = (module_name or "").strip()
        mid = module_id
        if mid is not None:
            m = conn.execute(
                "SELECT * FROM modules WHERE id=? AND project_id=?", (mid, project_id)
            ).fetchone()
            if m:
                mname = m["name"]
                mid = m["id"]
            else:
                mid = None
        cur = conn.execute(
            "INSERT INTO changes(project_id, path, digest, module_id, module_name, state, at) "
            "VALUES (?,?,?,?,?,?,?)",
            (project_id, path, digest, mid, mname, "待编", now()),
        )
        cid = cur.lastrowid
        tag = f"（{mname}）" if mname else ""
        conn.execute(
            "INSERT INTO events(project_id, kind, detail, at) VALUES (?,?,?,?)",
            (project_id, "变更", f"{path}:{digest}{tag}", now()),
        )
        return row(conn.execute("SELECT * FROM changes WHERE id=?", (cid,)).fetchone())


def list_jobs(project_id: int) -> list[dict]:
    with db() as conn:
        return rows(
            conn.execute(
                "SELECT * FROM jobs WHERE project_id=? ORDER BY id DESC LIMIT 40",
                (project_id,),
            ).fetchall()
        )


def list_cache(project_id: int) -> list[dict]:
    with db() as conn:
        return rows(
            conn.execute(
                "SELECT * FROM cache_entries WHERE project_id=? ORDER BY id",
                (project_id,),
            ).fetchall()
        )


def list_artifacts(project_id: int) -> list[dict]:
    with db() as conn:
        return rows(
            conn.execute(
                "SELECT * FROM artifacts WHERE project_id=? ORDER BY id DESC LIMIT 40",
                (project_id,),
            ).fetchall()
        )


def get_policy() -> dict:
    with db() as conn:
        pol = row(conn.execute("SELECT * FROM policy WHERE id=1").fetchone())
        pol["听法说明"] = DESCRIPTION.get(pol.get("key_mode") or MODE_DIGEST, "")
        return pol


def set_policy(**kwargs) -> dict:
    allowed = {"max_entries", "ttl_min", "auto_invalidate", "freeze", "key_mode"}
    fields = {k: v for k, v in kwargs.items() if k in allowed and v is not None}
    if "key_mode" in fields:
        fields["key_mode"] = normalize_mode(fields["key_mode"])
    if not fields:
        return get_policy()
    with db() as conn:
        old = row(conn.execute("SELECT * FROM policy WHERE id=1").fetchone())
        sets = ", ".join(f"{k}=?" for k in fields)
        conn.execute(f"UPDATE policy SET {sets} WHERE id=1", tuple(fields.values()))
        new = row(conn.execute("SELECT * FROM policy WHERE id=1").fetchone())
        # 台账读事件序必须能看出拨杆是否真的换档、换成哪一档。
        parts: list[str] = []
        if "key_mode" in fields and old.get("key_mode") != fields["key_mode"]:
            parts.append(f"键听法拨杆 {old.get('key_mode') or MODE_DIGEST} → {fields['key_mode']}")
        label_map = {
            "max_entries": ("上限条数", old.get("max_entries")),
            "ttl_min": ("TTL分钟", old.get("ttl_min")),
            "auto_invalidate": ("自动作废", old.get("auto_invalidate")),
            "freeze": ("冻结", old.get("freeze")),
        }
        for k, (label, old_v) in label_map.items():
            if k in fields and str(old_v) != str(fields[k]):
                parts.append(f"{label} {old_v}→{fields[k]}")
        if not parts:
            parts.append("策钉保存（无值变化）")
        conn.execute(
            "INSERT INTO events(project_id, kind, detail, at) VALUES (1, '策钉', ?, ?)",
            ("；".join(parts), now()),
        )
        out = dict(new)
        out["听法说明"] = DESCRIPTION.get(new.get("key_mode") or MODE_DIGEST, "")
        return out


def decide_hit(
    project_id: int,
    key_digest: str,
    force_miss: bool = False,
    path: str | None = None,
    digest: str | None = None,
) -> dict:
    """命中判：按策钉页当前听法解析有效键，再在本工程键空间内裁决。

    - 绑路径：有效键 = 路径 ‖ 摘要，异路径同摘要互不复用；
    - 只认摘要：有效键 = 摘要，同摘要异路径命中同一格；
    - 只有裸键（旧契约/半编收口）：裸键即键，归因「原始键」，不掺听法。
    """
    with db() as conn:
        pol = row(conn.execute("SELECT * FROM policy WHERE id=1").fetchone())
        mode_now = pol.get("key_mode") or MODE_DIGEST
        if pol.get("freeze") == "是":
            return {
                "结果": "冻结拒裁",
                "命中": "否",
                "说明": "策钉冻结中，未裁决也未落格",
                "听法": mode_now,
            }
        resolved = resolve_key(mode_now, path, digest, raw_key=key_digest)
        eff_key = resolved["有效键"]
        key_path = resolved["路径成分"]
        content_digest = resolved["内容摘要"]
        listen_tag = resolved["听法"]

        ent = row(
            conn.execute(
                "SELECT * FROM cache_entries WHERE project_id=? AND key_digest=? AND state='有效'",
                (project_id, eff_key),
            ).fetchone()
        )
        hit = bool(ent) and not force_miss
        cur = conn.execute(
            "INSERT INTO jobs(project_id, change_id, kind, state, cache_hit, listen_mode, key_detail, at) "
            "VALUES (?,?,?,?,?,?,?,?)",
            (project_id, None, "命中判", "完成", "是" if hit else "否",
             listen_tag, eff_key, now()),
        )
        jid = cur.lastrowid
        new_entry_id = None
        if hit:
            conn.execute(
                "UPDATE cache_entries SET hits=hits+1 WHERE id=?", (ent["id"],)
            )
            new_hits = ent["hits"] + 1
            detail = (
                f"命中 [{listen_tag}] {eff_key} → 缓存格#{ent['id']}，击次 {ent['hits']}→{new_hits}"
            )
        else:
            fp = f"fp-{eff_key[-4:]}-{jid}"
            size = 100 + (jid % 50)
            depth = conn.execute(
                "SELECT COUNT(*) AS c FROM cache_entries WHERE project_id=? AND state='有效'",
                (project_id,),
            ).fetchone()["c"]
            if depth >= int(pol["max_entries"]):
                oldest = conn.execute(
                    "SELECT id FROM cache_entries WHERE project_id=? AND state='有效' ORDER BY id LIMIT 1",
                    (project_id,),
                ).fetchone()
                if oldest:
                    conn.execute(
                        "UPDATE cache_entries SET state='驱逐' WHERE id=?", (oldest["id"],)
                    )
            ecur = conn.execute(
                "INSERT INTO cache_entries("
                "project_id, key_digest, key_path, content_digest, listen_mode, "
                "artifact_fp, size_kb, hits, state, at) "
                "VALUES (?,?,?,?,?,?,?,?,?,?)",
                (project_id, eff_key, key_path, content_digest, listen_tag,
                 fp, size, 0, "有效", now()),
            )
            new_entry_id = ecur.lastrowid
            conn.execute(
                "INSERT INTO artifacts(project_id, job_id, name, fingerprint, listen_mode, size_kb, at) "
                "VALUES (?,?,?,?,?,?,?)",
                (project_id, jid, f"out-{jid}.o", fp, listen_tag, size, now()),
            )
            detail = (
                f"未命中落格 [{listen_tag}] {eff_key} → 新缓存格#{new_entry_id}，"
                f"成员指纹 {fp}"
            )
        conn.execute(
            "INSERT INTO events(project_id, kind, detail, at) VALUES (?,?,?,?)",
            (project_id, "命中判", detail, now()),
        )
        depth_after = conn.execute(
            "SELECT COUNT(*) AS c FROM cache_entries WHERE project_id=? AND state='有效'",
            (project_id,),
        ).fetchone()["c"]
        return {
            "结果": "完成",
            "命中": "是" if hit else "否",
            "任务ID": jid,
            "说明": detail,
            "听法": listen_tag,
            "当前拨杆": mode_now,
            "有效键": eff_key,
            "路径成分": key_path,
            "内容摘要": content_digest,
            "格ID": ent["id"] if hit else new_entry_id,
            "新格": not hit,
            "有效条数": depth_after,
        }


def invalidate(project_id: int, entry_id: int | None = None, key_digest: str | None = None) -> dict:
    with db() as conn:
        if entry_id:
            conn.execute(
                "UPDATE cache_entries SET state='作废' WHERE id=? AND project_id=?",
                (entry_id, project_id),
            )
            target = f"id={entry_id}"
        elif key_digest:
            conn.execute(
                "UPDATE cache_entries SET state='作废' WHERE key_digest=? AND project_id=? AND state='有效'",
                (key_digest, project_id),
            )
            target = key_digest
        else:
            return {"结果": "失败", "说明": "缺目标"}
        conn.execute(
            "INSERT INTO events(project_id, kind, detail, at) VALUES (?,?,?,?)",
            (project_id, "作废", target, now()),
        )
        return {"结果": "完成", "目标": target}


def start_half(project_id: int, target: str) -> dict:
    with db() as conn:
        pol = row(conn.execute("SELECT * FROM policy WHERE id=1").fetchone())
        snap = f"max={pol['max_entries']};ttl={pol['ttl_min']};key_mode={pol.get('key_mode') or MODE_DIGEST}"
        cur = conn.execute(
            "INSERT INTO inflight(project_id, kind, target, state, policy_snap, at) VALUES (?,?,?,?,?,?)",
            (project_id, "半编", target, "进行中", snap, now()),
        )
        return {"结果": "已起", "半编ID": cur.lastrowid, "策钉快照": snap}


def finish_half(half_id: int, success: bool = True) -> dict:
    with db() as conn:
        h = row(conn.execute("SELECT * FROM inflight WHERE id=?", (half_id,)).fetchone())
        if not h or h["state"] != "进行中":
            return {"结果": "失败", "说明": "无进行中半编"}
        state = "成功" if success else "失败"
        conn.execute("UPDATE inflight SET state=? WHERE id=?", (state, half_id))
        if not success:
            conn.execute(
                "INSERT INTO events(project_id, kind, detail, at) VALUES (?,?,?,?)",
                (h["project_id"], "半编失败", h["target"], now()),
            )
            return {"结果": "完成", "半编态": state}
        project_id = h["project_id"]
        target = h["target"]
    decide = decide_hit(project_id, target, force_miss=True)
    return {"结果": "完成", "半编态": state, "收口": decide}


def list_inflight(project_id: int) -> list[dict]:
    with db() as conn:
        return rows(
            conn.execute(
                "SELECT * FROM inflight WHERE project_id=? ORDER BY id DESC LIMIT 20",
                (project_id,),
            ).fetchall()
        )


def list_events(project_id: int, order: str = "desc") -> list[dict]:
    direction = "ASC" if str(order).lower() == "asc" else "DESC"
    with db() as conn:
        return rows(
            conn.execute(
                f"SELECT * FROM events WHERE project_id=? ORDER BY id {direction} LIMIT 200",
                (project_id,),
            ).fetchall()
        )


def get_verify(project_id: int) -> dict:
    with db() as conn:
        proj = row(
            conn.execute(
                "SELECT * FROM verify_proj WHERE project_id=? ORDER BY id DESC LIMIT 1",
                (project_id,),
            ).fetchone()
        )
        depth = conn.execute(
            "SELECT COUNT(*) AS c FROM cache_entries WHERE project_id=? AND state='有效'",
            (project_id,),
        ).fetchone()["c"]
        pol = row(conn.execute("SELECT * FROM policy WHERE id=1").fetchone())
        measured = f"有效{depth}条/上限{pol['max_entries']}"
        return {"投影": proj, "实测": measured, "深度": depth, "上限": pol["max_entries"]}


def set_verify(project_id: int, projection: str) -> dict:
    with db() as conn:
        conn.execute(
            "INSERT INTO verify_proj(project_id, kind, projection, at) VALUES (?,?,?,?)",
            (project_id, "缓存深度", projection, now()),
        )
        return get_verify(project_id)


def fingerprint_check(project_id: int, fingerprint: str) -> dict:
    with db() as conn:
        art = row(
            conn.execute(
                "SELECT * FROM artifacts WHERE project_id=? AND fingerprint=?",
                (project_id, fingerprint),
            ).fetchone()
        )
        cache = row(
            conn.execute(
                "SELECT * FROM cache_entries WHERE project_id=? AND artifact_fp=?",
                (project_id, fingerprint),
            ).fetchone()
        )
        ok = bool(art) and bool(cache) and cache.get("state") == "有效"
        return {
            "结果": "一致" if ok else "不一致",
            "产物": art,
            "缓存格": cache,
        }
