import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { ListenBanner, ModeTag } from "../listen";

export default function Cache() {
  const [list, setList] = useState([]);
  const [policy, setPolicy] = useState(null);
  const [filter, setFilter] = useState("全部");
  const [frame, setFrame] = useState(0);
  const load = async () => {
    const [c, p] = await Promise.all([api.cache(1), api.policy()]);
    setList(c.列表 || []);
    setPolicy(p);
    setFrame((f) => f + 1);
  };
  useEffect(() => { load().catch(console.error); }, []);

  const validCount = useMemo(() => list.filter((x) => x.state === "有效").length, [list]);
  const shown = useMemo(() => {
    if (filter === "全部") return list;
    if (filter === "绑路径") return list.filter((x) => (x.listen_mode || "") === "绑路径");
    if (filter === "只认摘要") return list.filter((x) => (x.listen_mode || "只认摘要") === "只认摘要");
    return list.filter((x) => x.listen_mode === filter);
  }, [list, filter]);

  return (
    <div>
      <h1>缓存格</h1>
      <p className="lead">
        每个缓存格抄得到条数、成员指纹与击次；成员旁的听法标记说明这一格是按哪套听法落下的。
        连刷两帧成员集合不变（不自行合并或拆开）。
      </p>

      {policy && <ListenBanner policy={policy} />}

      <div className="row cache-toolbar">
        <button className="secondary" onClick={load} data-testid="cache-refresh">刷新（第 {frame} 帧）</button>
        <label className="inline-label">成员听法筛选
          <select value={filter} onChange={(e) => setFilter(e.target.value)} data-testid="cache-filter">
            <option>全部</option>
            <option>绑路径</option>
            <option>只认摘要</option>
            <option>原始键</option>
          </select>
        </label>
        <span className="count-line" data-testid="cache-count">
          共 <b>{list.length}</b> 行 ｜ 有效 <b>{validCount}</b> 格 ｜ 当前筛选 <b>{shown.length}</b> 行
        </span>
      </div>

      <div className="panel table-scroll">
        <table data-testid="cache-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>听法</th>
              <th>路径成分</th>
              <th>内容摘要</th>
              <th>有效键（拼接）</th>
              <th>成员指纹</th>
              <th>KB</th>
              <th>击次</th>
              <th>态</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((x) => (
              <tr key={x.id} data-testid={`cache-row-${x.id}`} className={x.state !== "有效" ? "row-dead" : ""}>
                <td>{x.id}</td>
                <td><ModeTag mode={x.listen_mode || "只认摘要"} size="sm" /></td>
                <td className="mono-cell">{x.key_path || <span className="muted">—</span>}</td>
                <td className="mono-cell">{x.content_digest || x.key_digest}</td>
                <td className="mono-cell key-cell" title={x.key_digest}>{x.key_digest}</td>
                <td className="mono-cell fp-cell" data-testid={`cache-fp-${x.id}`}>{x.artifact_fp}</td>
                <td>{x.size_kb}</td>
                <td className="hits-cell" data-testid={`cache-hits-${x.id}`}>{x.hits}</td>
                <td><span className={`state-pill state-${x.state}`}>{x.state}</span></td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={9} className="empty-row">当前筛选下没有缓存格</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
