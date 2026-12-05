import React, { useEffect, useState } from "react";
import { api } from "../api";
import { ModeTag } from "../listen";

function tagFromDetail(detail = "") {
  if (detail.includes("[绑路径]")) return "绑路径";
  if (detail.includes("[只认摘要]")) return "只认摘要";
  if (detail.includes("[原始键]")) return "原始键";
  return "";
}

export default function Ledger() {
  const [list, setList] = useState([]);
  const [order, setOrder] = useState("desc");
  const load = async (o = order) => setList((await api.events(1, o)).列表 || []);
  useEffect(() => { load(order).catch(console.error); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);
  return (
    <div>
      <h1>台账读</h1>
      <p className="lead">
        变更、策钉换档、命中判、作废、半编事件按 ID 成序。命中判详情带听法前缀，
        事件序与拨杆听法必须对得上：换档事件之后的裁决行才按新档记账。
      </p>
      <div className="row">
        <button className="secondary" onClick={() => load()} data-testid="ledger-refresh">刷新</button>
        <label className="inline-label">事件顺序
          <select value={order} onChange={(e) => setOrder(e.target.value)} data-testid="ledger-order">
            <option value="desc">最新在前（ID 倒序）</option>
            <option value="asc">最早在前（ID 正序，走查顺序）</option>
          </select>
        </label>
      </div>
      <div className="panel table-scroll">
        <table data-testid="ledger-table">
          <thead><tr><th>ID</th><th>种类</th><th>听法</th><th>详情</th><th>时间</th></tr></thead>
          <tbody>
            {list.map((x) => {
              const tag = tagFromDetail(x.detail);
              return (
                <tr key={x.id} data-testid={`event-row-${x.id}`}>
                  <td>{x.id}</td>
                  <td><span className={`kind-pill kind-${x.kind}`}>{x.kind}</span></td>
                  <td>{tag ? <ModeTag mode={tag} size="sm" /> : <span className="muted">—</span>}</td>
                  <td className="detail-cell">{x.detail}</td>
                  <td className="mono-cell">{x.at}</td>
                </tr>
              );
            })}
            {list.length === 0 && <tr><td colSpan={5} className="empty-row">暂无台账事件</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
