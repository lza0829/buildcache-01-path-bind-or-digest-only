import React, { useEffect, useState } from "react";
import { api } from "../api";
import { ModeTag } from "../listen";

export default function Jobs() {
  const [list, setList] = useState([]);
  const load = async () => setList((await api.jobs(1)).列表 || []);
  useEffect(() => { load().catch(console.error); }, []);
  return (
    <div>
      <h1>编译队</h1>
      <p className="lead">
        命中判与半编收口产生的任务行。双路径走查时，重点看 twin-path-A、twin-path-B 对应的两行
        <b>缓存命中</b>标记：绑路径档两行都是「否」（各开一格）；只认摘要档第二行必须是「是」（命中已有格）。
      </p>
      <div className="row"><button className="secondary" onClick={load} data-testid="jobs-refresh">刷新</button></div>
      <div className="panel table-scroll">
        <table data-testid="jobs-table">
          <thead><tr><th>ID</th><th>种类</th><th>听法</th><th>裁决键</th><th>态</th><th>缓存命中</th><th>时间</th></tr></thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id} data-testid={`job-row-${x.id}`}>
                <td>{x.id}</td>
                <td>{x.kind}</td>
                <td><ModeTag mode={x.listen_mode || "原始键"} size="sm" /></td>
                <td className="mono-cell key-cell" title={x.key_detail}>{x.key_detail || "—"}</td>
                <td>{x.state}</td>
                <td>
                  <span className={`hit-mark ${x.cache_hit === "是" ? "hit-yes" : "hit-no"}`} data-testid={`job-hit-${x.id}`}>
                    {x.cache_hit}
                  </span>
                </td>
                <td className="mono-cell">{x.at}</td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={7} className="empty-row">暂无任务行</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
