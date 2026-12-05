import React, { useEffect, useState } from "react";
import { api } from "../api";

export default function Changes() {
  const [list, setList] = useState([]);
  const [mods, setMods] = useState([]);
  const [path, setPath] = useState("src/core/a.c");
  const [digest, setDigest] = useState("dig-core-new");
  const [moduleId, setModuleId] = useState(1);
  const [msg, setMsg] = useState("");
  const [draft, setDraft] = useState(false); // 改过但未按「写入变更」确认
  const [confirmed, setConfirmed] = useState("");
  const load = async () => setList((await api.changes(1)).列表 || []);
  useEffect(() => {
    load().catch(console.error);
    api.modules(1).then((m) => {
      const ms = m.列表 || [];
      setMods(ms);
      if (ms.length && !ms.some((x) => x.id === moduleId)) setModuleId(ms[0].id);
    }).catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const submit = async () => {
    const m = mods.find((x) => x.id === moduleId);
    const r = await api.addChange({
      工程ID: 1,
      路径: path,
      摘要: digest,
      模块ID: moduleId,
      模块名: m?.name || "",
    });
    setMsg(JSON.stringify(r, null, 2));
    setDraft(false);
    setConfirmed(`已确认写入变更 #${r.id}：${r.path}:${r.digest}${r.module_name ? "（挂" + r.module_name + "）" : ""}`);
    await load();
  };
  const touch = (fn) => (e) => { fn(e.target.value); setDraft(true); setConfirmed(""); };

  return (
    <div>
      <h1>变更加</h1>
      <p className="lead">
        源文件变更入队，供编译队与命中判使用。双路径主袋在此连着登记：
        <code>twin-path-A</code> 挂<b>核心库</b>、<code>twin-path-B</code> 挂<b>工具层</b>，内容摘要都写 <code>dig-twin</code>。
      </p>
      <div className="row">
        <label>路径（抄路径字符串）<input value={path} onChange={touch(setPath)} data-testid="change-path" /></label>
        <label>内容摘要<input value={digest} onChange={touch(setDigest)} data-testid="change-digest" /></label>
        <label>挂模块
          <select value={moduleId} onChange={(e) => { setModuleId(+e.target.value); setDraft(true); setConfirmed(""); }} data-testid="change-module">
            {mods.map((m) => <option key={m.id} value={m.id}>{m.name}（{m.path}）</option>)}
          </select>
        </label>
        <button onClick={submit} data-testid="change-submit">写入变更（保存确认）</button>
        <button className="secondary" onClick={load}>刷新</button>
      </div>
      <div className={`draft-line ${draft ? "draft-unconfirmed" : confirmed ? "draft-confirmed" : ""}`} data-testid="draft-status">
        {draft
          ? "半键摘要未定：改摘要未确认 —— 未点「写入变更」就离开，路径、摘要与挂载一起退回，不登记、不落成员。"
          : confirmed || "表单为已确认前的初始值；任何修改都会进入「改摘要未确认」。"}
      </div>
      <div className="panel table-scroll">
        <table data-testid="changes-table">
          <thead><tr><th>ID</th><th>路径</th><th>摘要</th><th>挂模块</th><th>态</th><th>时间</th></tr></thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id} data-testid={`change-row-${x.id}`}>
                <td>{x.id}</td>
                <td className="mono-cell path-cell" data-testid={`change-path-text-${x.id}`}>{x.path}</td>
                <td className="mono-cell">{x.digest}</td>
                <td>{x.module_name || <span className="muted">—</span>}</td>
                <td>{x.state}</td>
                <td className="mono-cell">{x.at}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {msg && <div className="msg">{msg}</div>}
    </div>
  );
}
