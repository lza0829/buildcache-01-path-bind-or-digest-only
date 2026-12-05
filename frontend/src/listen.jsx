import React from "react";

// 与后端 app/services/keymode.py 保持同一套词汇与拼接规则。
export const MODE_PATH = "绑路径";
export const MODE_DIGEST = "只认摘要";
export const MODE_SEP = "‖";

export const MODE_OPTIONS = [
  {
    value: MODE_PATH,
    short: "绑路径",
    title: "路径绑进键",
    desc: "路径成分参与拼键：twin-path-A 与 twin-path-B 摘要同为 dig-twin 也各开一格，第二次裁决是未命中。",
  },
  {
    value: MODE_DIGEST,
    short: "只认摘要",
    title: "只认内容摘要",
    desc: "键只由内容摘要决定：两条路径同写 dig-twin 时共用同一格，第二次裁决必命中已有格。",
  },
];

export const MODE_DESC = {
  [MODE_PATH]: MODE_OPTIONS[0].desc,
  [MODE_DIGEST]: MODE_OPTIONS[1].desc,
};

// 与后端 compose_key 同规则：绑路径且路径、摘要都齐 -> 路径‖摘要；否则摘要即键。
export function composeKey(mode, path, digest) {
  const p = (path || "").trim();
  const d = (digest || "").trim();
  if (mode === MODE_PATH && p && d) return `${p}${MODE_SEP}${d}`;
  return d || p;
}

export function modeOf(policy) {
  const m = policy?.key_mode;
  return m === MODE_PATH ? MODE_PATH : MODE_DIGEST;
}

// 缓存格 / 编译队 / 产物纹里每一行旁边的听法归因标记。
export function ModeTag({ mode, size = "md" }) {
  let cls = "mode-tag mode-other";
  let text = mode || "未归因";
  if (mode === MODE_PATH) {
    cls = "mode-tag mode-path";
    text = "绑路径";
  } else if (mode === MODE_DIGEST) {
    cls = "mode-tag mode-digest";
    text = "只认摘要";
  } else if (mode === "原始键") {
    cls = "mode-tag mode-raw";
    text = "原始键";
  }
  return (
    <span className={`${cls} ${size === "sm" ? "mode-tag-sm" : ""}`} data-testid="mode-tag">
      {text}
    </span>
  );
}

// 缓存格顶部的当前拨杆横幅。
export function ListenBanner({ policy }) {
  const mode = modeOf(policy);
  return (
    <div className={`listen-banner ${mode === MODE_PATH ? "is-path" : "is-digest"}`} data-testid="listen-banner">
      <span className="lb-label">眼下键听法</span>
      <ModeTag mode={mode} />
      <span className="lb-text">{MODE_DESC[mode]}</span>
      <span className="lb-key">
        拼键预览：<code>{mode === MODE_PATH ? "路径 + " + MODE_SEP + " + 摘要" : "摘要"}</code>
      </span>
    </div>
  );
}
