import React, { useEffect, useState } from "react";
import { api } from "../api";
import { ModeTag } from "../listen";

export default function Arts() {
  const [list, setList] = useState([]);
  const load = async () => setList((await api.arts(1)).列表 || []);
  useEffect(() => { load().catch(console.error); }, []);
  return (
    <div>
      <h1>产物纹</h1>
      <p className="lead">
        编译产物名称与指纹。每冒出一行，旁边的听法标记都能说明它落在哪一套听法上
        （未命中落格才会产出新产物纹；命中复用不新增产物行）。
      </p>
      <div className="row"><button className="secondary" onClick={load} data-testid="arts-refresh">刷新</button></div>
      <div className="panel table-scroll">
        <table data-testid="arts-table">
          <thead><tr><th>ID</th><th>名称</th><th>指纹</th><th>听法</th><th>KB</th><th>任务</th></tr></thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id} data-testid={`art-row-${x.id}`}>
                <td>{x.id}</td>
                <td>{x.name}</td>
                <td className="mono-cell fp-cell">{x.fingerprint}</td>
                <td><ModeTag mode={x.listen_mode || "只认摘要"} size="sm" /></td>
                <td>{x.size_kb}</td>
                <td>{x.job_id || "-"}</td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={6} className="empty-row">暂无产物纹</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
