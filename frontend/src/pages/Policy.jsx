import React, { useEffect, useState } from "react";
import { api } from "../api";
import { MODE_OPTIONS, MODE_PATH, ModeTag } from "../listen";

export default function Policy() {
  const [p, setP] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => setP(await api.policy());
  useEffect(() => { load().catch(console.error); }, []);

  // 拨杆即时落库：键空间（后端裁决）只认策钉页这枚拨杆的当前档。
  const flip = async (mode) => {
    if (!p || mode === p.key_mode || busy) return;
    setBusy(true);
    const prev = p.key_mode;
    setP({ ...p, key_mode: mode }); // 乐观换位
    try {
      const r = await api.setPolicy({ 键听法: mode });
      setP(r);
      setNote(`拨杆已换档：${prev || "只认摘要"} → ${r.key_mode}。键空间此后按「${r.key_mode}」裁决，刷新/重进浏览器都保持。`);
    } catch (e) {
      setP({ ...p, key_mode: prev });
      setNote("换档失败：" + e.message);
    } finally {
      setBusy(false);
    }
  };

  // 其余策钉项仍走「保存」确认；保存时把拨杆当前档一并带上，不会把听法冲掉。
  const save = async () => {
    setBusy(true);
    try {
      const r = await api.setPolicy({
        上限条数: +p.max_entries,
        TTL分钟: +p.ttl_min,
        自动作废: p.auto_invalidate,
        冻结: p.freeze,
        键听法: p.key_mode,
      });
      setP(r);
      setNote("策钉已保存：上限/TTL/自动作废/冻结与键听法均已落库。");
    } catch (e) {
      setNote("保存失败：" + e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!p) return <div>加载中…</div>;

  return (
    <div>
      <h1>策钉页</h1>
      <p className="lead">
        缓存上限、TTL、自动作废与冻结之外，新长出的<b>「路径摘要听法」拨杆</b>决定键空间怎么拼键。
        上限条数、TTL 分钟、冻结都替代不了这枚拨杆。
      </p>

      <div className="panel lever-panel" data-testid="lever-panel">
        <div className="lever-head">
          <span className="lever-title">键听法拨杆</span>
          <span className="lever-current">当前档：<ModeTag mode={p.key_mode} /></span>
        </div>
        <div className="lever" role="radiogroup" aria-label="路径摘要听法">
          {MODE_OPTIONS.map((opt) => {
            const on = p.key_mode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={on}
                data-testid={`lever-${opt.value === MODE_PATH ? "path" : "digest"}`}
                className={`lever-option ${on ? "on" : ""} ${opt.value === MODE_PATH ? "lv-path" : "lv-digest"}`}
                disabled={busy}
                onClick={() => flip(opt.value)}
              >
                <span className="lever-dot" />
                <span className="lever-body">
                  <span className="lever-short">{opt.short}</span>
                  <span className="lever-sub">{opt.title}</span>
                  <span className="lever-desc">{opt.desc}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="lever-example">
          同一对 <code>twin-path-A</code>、<code>twin-path-B</code>（摘要都写 <code>dig-twin</code>）：
          绑路径档 → 有效键 <code>twin-path-A‖dig-twin</code> 与 <code>twin-path-B‖dig-twin</code>，两格；
          只认摘要档 → 有效键都为 <code>dig-twin</code>，第二次裁命中同一格。
        </div>
        {note && <div className="msg" data-testid="policy-note">{note}</div>}
      </div>

      <div className="panel">
        <div className="row">
          <label>上限条数<input type="number" value={p.max_entries} onChange={(e) => setP({ ...p, max_entries: e.target.value })} /></label>
          <label>TTL分钟<input type="number" value={p.ttl_min} onChange={(e) => setP({ ...p, ttl_min: e.target.value })} /></label>
          <label>自动作废
            <select value={p.auto_invalidate} onChange={(e) => setP({ ...p, auto_invalidate: e.target.value })}>
              <option>是</option><option>否</option>
            </select>
          </label>
          <label>冻结
            <select value={p.freeze} onChange={(e) => setP({ ...p, freeze: e.target.value })}>
              <option>否</option><option>是</option>
            </select>
          </label>
          <button onClick={save} disabled={busy}>保存策钉</button>
          <button className="secondary" onClick={load} disabled={busy}>重新读取</button>
        </div>
        <p className="hint">走查期间冻结保持「否」，避免未命中落格被冻结拒裁、假做出分键。</p>
      </div>
    </div>
  );
}
