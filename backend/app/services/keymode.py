from __future__ import annotations

"""键空间的「路径摘要听法」。

策钉页拨杆只有两档：
- 绑路径（PATH）：路径成分参与拼键，异路径、同摘要各自成键、各自落格；
- 只认摘要（DIGEST）：键只由内容摘要决定，同摘要的异路径复用同一格。

拼接格式与索引形态不在本单内定死，这里只集中一处定义，
后端裁决与前端预览都必须与本模块的 compose 结果一致。
"""

MODE_PATH = "绑路径"
MODE_DIGEST = "只认摘要"

MODES = (MODE_PATH, MODE_DIGEST)

# 复合键里路径成分与摘要成分之间的可见分隔符，
# 保证缓存格旁读时一行之内能同时抄出路径串与摘要串。
SEP = "‖"

DESCRIPTION = {
    MODE_PATH: "路径绑进键：路径成分参与拼键，异路径同摘要各开一格、各自可核有效。",
    MODE_DIGEST: "只认内容摘要：键只由摘要决定，同摘要的异路径第二次裁决必命中已有格。",
}


def normalize_mode(value: str | None) -> str:
    """把策钉页传来的拨杆值归一到两档之一；无法识别时回落到只认摘要（旧行为）。"""
    if value is None:
        return MODE_DIGEST
    v = str(value).strip()
    if v in MODES:
        return v
    low = v.lower()
    if "路径" in v or "path" in low or "绑" in v:
        return MODE_PATH
    return MODE_DIGEST


def compose_key(mode: str, path: str | None, digest: str | None) -> str:
    """按听法拼出有效键。与前端 src/listen.js 的 composeKey 保持同一规则。"""
    p = (path or "").strip()
    d = (digest or "").strip()
    if normalize_mode(mode) == MODE_PATH and p and d:
        return f"{p}{SEP}{d}"
    # 只认摘要，或绑路径档但调用方没给路径成分（旧的裸键裁决）：摘要即键。
    return d or p


def resolve_key(
    policy_mode: str | None,
    path: str | None,
    digest: str | None,
    raw_key: str | None = None,
) -> dict:
    """裁决前解析本次使用的有效键与归因。

    返回：有效键、路径成分、内容摘要、实际听法标记。
    """
    p = (path or "").strip()
    d = (digest or "").strip()
    raw = (raw_key or "").strip()
    if p or d:
        mode = normalize_mode(policy_mode)
        if mode == MODE_PATH and p and d:
            return {
                "有效键": f"{p}{SEP}{d}",
                "路径成分": p,
                "内容摘要": d,
                "听法": MODE_PATH,
            }
        return {
            "有效键": d or p,
            "路径成分": p,
            "内容摘要": d or p,
            "听法": MODE_DIGEST,
        }
    # 旧契约 / 半编收口等只给裸键的调用：裸键本身就是完整键，
    # 不伪装成某一档听法，标记为「原始键」以便产物纹归因。
    return {
        "有效键": raw,
        "路径成分": "",
        "内容摘要": raw,
        "听法": "原始键",
    }
