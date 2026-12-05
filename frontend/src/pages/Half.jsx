import React, { useEffect, useState } from "react";
import { api } from "../api";
import { ModeTag, composeKey, modeOf } from "../listen";

export default function Half() {
  const [list, setList] = useState([]);
  const [target, setTarget] = useState("dig-half-01");
  const [hid, setHid] = useState(1);
  const [msg, setMsg] = useState("");
  const load = async () => setList((await api.half(1)).列表 || []);
  useEffect(() => { load().catch(console.error); }, []);
  const start = async () => {
    const r = await api.halfStart({ 工程ID: 1, 目标键: target });
    setMsg(JSON.stringify(r, null, 2));
    if (r.半编ID) setHid(r.半编ID);
    await load();
  };
  const finish = async (ok) => {
    const r = await api.halfFinish({ 半编ID: hid, 成功: ok });
    setMsg(JSON.stringify(r, null, 2));
    await load();
  };

  // —— 半键摘要草稿：纯前端未定稿状态，不进键空间、不写缓存格 ——
  const [policy, setPolicy] = useState(null);
  const [hkPath, setHkPath] = useState("");
  const [hkDigest, setHkDigest] = useState("");
  const [hkConfirmed, setHkConfirmed] = useState(false);
  useEffect(() => { api.policy().then(setPolicy).catch(console.error); }, []);
  const hkMode = modeOf(policy);
  const hkKey = composeKey(hkMode, hkPath, hkDigest);
  const editHk = (setter) => (e) => { setter(e.target.value); setHkConfirmed(false); };
  const confirmHk = () => {
    if (!hkPath.trim() || !hkDigest.trim()) {
      setHkConfirmed(false);
      return;
    }
    setHkConfirmed(true);
  };
  const discardHk = () => { setHkPath(""); setHkDigest(""); setHkConfirmed(false); };

  return (
    <div>
      <h1>半编途</h1>
      <p className="lead">半截编译在途：起半编、成功收口或失败回退。半编途与作废手不掺进路径摘要键空间。</p>

      <div className="panel halfkey-panel" data-testid="halfkey-panel">
        <h2 className="panel-title">半键摘要草稿（未定稿）</h2>
        <p className="hint">
          摘要改到一半、没按「确认半键」就离开本页（或整页关掉），路径、摘要与任何成员都一起退回：
          草稿只存在于当前页面，不调后端、不登记变更、不产生缓存格。
        </p>
        <div className="row">
          <label>半键路径<input value={hkPath} onChange={editHk(setHkPath)} placeholder="例如 twin-half-X" data-testid="halfkey-path" /></label>
          <label>半键摘要<input value={hkDigest} onChange={editHk(setHkDigest)} placeholder="例如 dig-half-zzz" data-testid="halfkey-digest" /></label>
          <button type="button" className="secondary" onClick={confirmHk} data-testid="halfkey-confirm">确认半键</button>
          <button type="button" className="secondary" onClick={discardHk} data-testid="halfkey-discard">放弃草稿</button>
        </div>
        <div className={`draft-line ${hkConfirmed ? "draft-confirmed" : "draft-unconfirmed"}`} data-testid="halfkey-status">
          状态：{hkConfirmed
            ? <>已确认（仅本地预览，未裁决、未落格）｜当前听法 <ModeTag mode={hkMode} size="sm" /> ｜ 拼键 <code>{hkKey}</code></>
            : <>改摘要未确认（半键摘要未定，停在此处；离开即退回）</>}
        </div>
      </div>

      <div className="panel">
        <div className="row">
          <label>目标键<input value={target} onChange={(e) => setTarget(e.target.value)} /></label>
          <button onClick={start}>起半编</button>
          <label>半编ID<input type="number" value={hid} onChange={(e) => setHid(+e.target.value || 1)} /></label>
          <button onClick={() => finish(true)}>收口成功</button>
          <button className="secondary" onClick={() => finish(false)}>收口失败</button>
        </div>
        <div className="panel">
          <table>
            <thead><tr><th>ID</th><th>目标</th><th>态</th><th>策钉快照</th></tr></thead>
            <tbody>
              {list.map((x) => (<tr key={x.id}><td>{x.id}</td><td className="mono-cell">{x.target}</td><td>{x.state}</td><td className="mono-cell">{x.policy_snap}</td></tr>))}
            </tbody>
          </table>
        </div>
      </div>
      {msg && <div className="msg">{msg}</div>}
    </div>
  );
}
