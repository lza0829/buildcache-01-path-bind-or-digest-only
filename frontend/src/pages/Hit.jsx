import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { ListenBanner, ModeTag, composeKey, modeOf } from "../listen";

export default function Hit() {
  const [policy, setPolicy] = useState(null);
  const [changes, setChanges] = useState([]);
  const [path, setPath] = useState("");
  const [digest, setDigest] = useState("dig-core-01");
  const [rawKey, setRawKey] = useState("");
  const [useRaw, setUseRaw] = useState(false);
  const [force, setForce] = useState(false);
  const [r, setR] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = async () => {
    const [pol, ch] = await Promise.all([api.policy(), api.changes(1)]);
    setPolicy(pol);
    setChanges((ch.列表 || []).slice(0, 8));
  };
  useEffect(() => { load().catch(console.error); }, []);

  const mode = modeOf(policy);
  const previewKey = useMemo(() => composeKey(mode, path, digest), [mode, path, digest]);

  const fillFromChange = (c) => {
    setUseRaw(false);
    setPath(c.path || "");
    setDigest(c.digest || "");
    setR(null);
  };

  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const body = useRaw
        ? { 工程ID: 1, 键摘要: rawKey, 强制未命中: force }
        : { 工程ID: 1, 路径: path, 摘要: digest, 强制未命中: force };
      const res = await api.hit(body);
      setR(res);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const verdictKind = r?.结果 === "冻结拒裁" ? "freeze" : r?.命中 === "是" ? "hit" : "miss";

  return (
    <div>
      <h1>命中判</h1>
      <p className="lead">
        把变更行的<b>路径字符串</b>与<b>内容摘要</b>抄到这里裁决；键怎么拼由策钉页当前听法决定，
        裁决结果同时写编译队标记、缓存格成员与台账事件。
      </p>

      {policy && <ListenBanner policy={policy} />}

      <div className="panel">
        {changes.length > 0 && (
          <div className="chips">
            <span className="chips-label">最近变更（点击带入路径+摘要）：</span>
            {changes.map((c) => (
              <button
                key={c.id}
                type="button"
                className="chip"
                data-testid={`change-chip-${c.id}`}
                onClick={() => fillFromChange(c)}
                title={`模块：${c.module_name || "未挂模块"}`}
              >
                <code>{c.path}</code>
                <span className="chip-digest">{c.digest}</span>
                {c.module_name && <span className="chip-mod">{c.module_name}</span>}
              </button>
            ))}
          </div>
        )}

        <div className="row">
          <label>路径成分（抄变更行路径字符串）
            <input
              value={path}
              onChange={(e) => { setPath(e.target.value); setUseRaw(false); }}
              placeholder="例如 twin-path-A"
              data-testid="hit-path"
            />
          </label>
          <label>内容摘要（抄 dig-twin）
            <input
              value={digest}
              onChange={(e) => { setDigest(e.target.value); setUseRaw(false); }}
              placeholder="例如 dig-twin"
              data-testid="hit-digest"
            />
          </label>
          <label>强制未命中
            <select value={force ? "是" : "否"} onChange={(e) => setForce(e.target.value === "是")} data-testid="hit-force">
              <option>否</option><option>是</option>
            </select>
          </label>
          <button onClick={go} disabled={busy} data-testid="hit-go">裁决</button>
        </div>
        <div className="key-preview" data-testid="key-preview">
          当前档 <ModeTag mode={mode} /> ｜ 本次有效键：<code>{useRaw ? (rawKey || "（空）") : (previewKey || "（空）")}</code>
        </div>

        <details className="raw-box">
          <summary>旧契约裸键裁决（只给键摘要，不参与路径拼键）</summary>
          <div className="row" style={{ marginTop: 10 }}>
            <label>键摘要<input value={rawKey} onChange={(e) => { setRawKey(e.target.value); setUseRaw(true); }} placeholder="例如 dig-core-01" data-testid="hit-raw" /></label>
            <button className="secondary" onClick={go} disabled={busy}>按裸键裁决</button>
          </div>
        </details>
        {err && <div className="msg msg-err">{err}</div>}
      </div>

      {r && (
        <div className={`verdict verdict-${verdictKind}`} data-testid="verdict">
          <div className="verdict-head">
            <span className="verdict-big" data-testid="verdict-marker">
              {verdictKind === "freeze" ? "冻结拒裁" : r.命中 === "是" ? "命中" : "未命中"}
            </span>
            <ModeTag mode={r.听法} />
            <span className="verdict-detail">{r.说明}</span>
          </div>
          <div className="kpi">
            <div className="cell"><div className="n">{r.任务ID ?? "-"}</div><div className="l">编译队任务 ID</div></div>
            <div className="cell"><div className="n">{r.格ID ?? "-"}</div><div className="l">{r.新格 ? "新落下的缓存格" : "命中的缓存格"}</div></div>
            <div className="cell"><div className="n">{r.有效条数 ?? "-"}</div><div className="l">本工程有效格数</div></div>
            <div className="cell"><div className="n" style={{ fontSize: 15 }}><code>{r.有效键 ?? "-"}</code></div><div className="l">有效键</div></div>
          </div>
          <div className="verdict-links">
            <Link to="/jobs">去编译队看命中标记 →</Link>
            <Link to="/cache">去缓存格看成员与击次 →</Link>
            <Link to="/ledger">去台账读事件序 →</Link>
          </div>
          <details>
            <summary>原始响应 JSON</summary>
            <pre className="msg">{JSON.stringify(r, null, 2)}</pre>
          </details>
        </div>
      )}
    </div>
  );
}
