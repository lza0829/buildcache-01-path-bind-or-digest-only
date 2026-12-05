import React, { useEffect, useState } from "react";
import { api } from "../api";
import { ModeTag } from "../listen";

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [ov, setOv] = useState(null);
  const [mods, setMods] = useState([]);
  const [members, setMembers] = useState([]);
  const [pid, setPid] = useState(1);

  const load = async (id = pid) => {
    const [o, m, c, ps] = await Promise.all([
      api.overview(id),
      api.modules(id),
      api.cache(id),
      api.projects(),
    ]);
    setOv(o);
    setMods(m.列表 || []);
    setMembers(c.列表 || []);
    setProjects(ps.列表 || []);
  };
  useEffect(() => { load(pid).catch(console.error); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid]);

  const current = projects.find((p) => p.id === pid);

  return (
    <div>
      <h1>工程册</h1>
      <p className="lead">
        登记工程与模块路径。可先点开<b>构工乙</b>核对它自己的缓存格击次与成员指纹（原样不动），
        再点回<b>构工甲</b>继续双路径裁决——各工程按 工程ID 隔离，甲的裁定不会改乙的击次或成员。
      </p>

      <div className="project-switch" data-testid="project-switch">
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`project-card ${pid === p.id ? "on" : ""}`}
            aria-pressed={pid === p.id}
            data-testid={`project-card-${p.id}`}
            onClick={() => setPid(p.id)}
          >
            <span className="pc-name">{p.name}</span>
            <span className="pc-id">工程ID {p.id} ｜ {p.active}</span>
          </button>
        ))}
        <label className="pid-input">工程ID
          <input
            type="number"
            value={pid}
            onChange={(e) => setPid(+e.target.value || 1)}
            data-testid="project-id-input"
          />
        </label>
        <button className="secondary" onClick={() => load(pid)}>刷新</button>
      </div>

      {ov && (
        <div className="kpi">
          <div className="cell"><div className="n">{ov.有效条数}</div><div className="l">{ov.工程?.name} 有效缓存</div></div>
          <div className="cell"><div className="n">{ov.占用KB}</div><div className="l">占用 KB</div></div>
          <div className="cell"><div className="n" style={{ fontSize: 18 }}>{ov.策钉?.key_mode || "只认摘要"}</div><div className="l">全局键听法（策钉页）</div></div>
          <div className="cell"><div className="n">{ov.策钉?.max_entries}</div><div className="l">上限条数</div></div>
        </div>
      )}

      <div className="panel">
        <h2 className="panel-title">模块路径（{current?.name || `工程 ${pid}`}）</h2>
        <table data-testid="modules-table">
          <thead><tr><th>ID</th><th>模块</th><th>路径</th></tr></thead>
          <tbody>{mods.map((m) => (<tr key={m.id}><td>{m.id}</td><td>{m.name}</td><td className="mono-cell">{m.path}</td></tr>))}</tbody>
        </table>
      </div>

      <div className="panel">
        <h2 className="panel-title">
          缓存格成员（{current?.name || `工程 ${pid}`}）
          <span className="panel-sub">抄成员指纹与击次；切换工程只换旁读，不触发任何裁决</span>
        </h2>
        <div className="table-scroll">
          <table data-testid="project-cache-table">
            <thead><tr><th>格ID</th><th>听法</th><th>路径成分</th><th>内容摘要</th><th>成员指纹</th><th>击次</th><th>态</th></tr></thead>
            <tbody>
              {members.map((x) => (
                <tr key={x.id} data-testid={`project-cache-row-${x.id}`}>
                  <td>{x.id}</td>
                  <td><ModeTag mode={x.listen_mode || "只认摘要"} size="sm" /></td>
                  <td className="mono-cell">{x.key_path || <span className="muted">—</span>}</td>
                  <td className="mono-cell">{x.content_digest || x.key_digest}</td>
                  <td className="mono-cell fp-cell" data-testid={`project-fp-${x.id}`}>{x.artifact_fp}</td>
                  <td className="hits-cell" data-testid={`project-hits-${x.id}`}>{x.hits}</td>
                  <td><span className={`state-pill state-${x.state}`}>{x.state}</span></td>
                </tr>
              ))}
              {members.length === 0 && <tr><td colSpan={7} className="empty-row">该工程暂无缓存格</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
