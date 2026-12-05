import { useEffect, useState, useCallback } from "react";
import { InvoiceHub, GraftConfig } from "@graft/pypi-invoice-service";
import "./App.css";

GraftConfig.host = "ws://localhost/ws";

const ROLES = [
  ["manager", "Manager", "Up to ₹1,00,000"],
  ["finance_head", "Finance head", "Up to ₹5,00,000"],
  ["cfo", "CFO", "Above ₹5,00,000"],
];
const TABS = ["ALL", "PENDING", "APPROVED", "REJECTED"];
const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
const needed = (a) => (a <= 100000 ? "manager" : a <= 500000 ? "finance_head" : "cfo");
const rank = (r) => ROLES.findIndex((x) => x[0] === r);
const label = (r) => ROLES[rank(r)]?.[1] || r;

export default function App() {
  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState({ count: 0, total_amount: 0 });
  const [offline, setOffline] = useState(false);
  const [tab, setTab] = useState("ALL");
  const [sel, setSel] = useState("INV-001");
  const [role, setRole] = useState("manager");
  const [issues, setIssues] = useState({});
  const [toast, setToast] = useState(null);
  const [reason, setReason] = useState(null);
  const [form, setForm] = useState(null);

  const notify = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async () => {
    try {
      setInvoices(JSON.parse(await InvoiceHub.listInvoices("ALL")));
      setSummary(JSON.parse(await InvoiceHub.getPendingSummary()));
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn) => {
    try {
      const r = JSON.parse(await fn());
      if (r.error) { notify("err", r.error); return null; }
      await load();
      return r;
    } catch (e) {
      notify("err", String(e?.message || e));
      return null;
    }
  };

  const match = async (id) => {
    const r = await run(() => InvoiceHub.runMatching(id));
    if (!r) return;
    setIssues((p) => ({ ...p, [id]: r.issues }));
    notify(r.result === "PASS" ? "ok" : "err",
      r.result === "PASS" ? id + " passed all checks" : id + " failed matching");
  };
  const approve = async (id) => {
    if (await run(() => InvoiceHub.approveInvoice(id, role))) notify("ok", id + " approved by " + label(role));
  };
  const reject = async (id) => {
    if (await run(() => InvoiceHub.rejectInvoice(id, role, reason))) { notify("ok", id + " rejected"); setReason(null); }
  };
  const submit = async (e) => {
    e.preventDefault();
    const r = await run(() => InvoiceHub.submitInvoice(form.vendor, Number(form.amount), form.po));
    if (r) { notify("ok", r.id + " submitted"); setSel(r.id); setForm(null); }
  };

  const shown = invoices.filter((i) => tab === "ALL" || i.status === tab);
  const inv = invoices.find((i) => i.id === sel);
  const need = inv && needed(inv.amount);
  const count = (t) => invoices.filter((i) => t === "ALL" || i.status === t).length;

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Invoice approvals</h1>
          <p>Match each invoice to its purchase order, then release it to the right approver.</p>
        </div>
        <div className="stats">
          <div><b>{summary.count}</b> waiting</div>
          <div><b>{inr(summary.total_amount)}</b> to release</div>
        </div>
      </header>

      {offline && <div className="banner">Can’t reach the invoice service. Start the Docker container and refresh.</div>}

      <div className="bar">
        <div className="seg" role="group" aria-label="Acting as">
          <span>Acting as</span>
          {ROLES.map(([k, l]) => (
            <button key={k} className={role === k ? "on" : ""} onClick={() => setRole(k)}>{l}</button>
          ))}
        </div>
        <button className="primary" onClick={() => setForm({ vendor: "", amount: "", po: "" })}>New invoice</button>
      </div>

      <div className="grid">
        <section className="list">
          <nav className="tabs">
            {TABS.map((t) => (
              <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
                {t[0] + t.slice(1).toLowerCase()} <em>{count(t)}</em>
              </button>
            ))}
          </nav>
          {shown.length === 0 && <p className="empty">No invoices here yet. Create one with New invoice.</p>}
          {shown.map((i) => (
            <button key={i.id} className={"row " + (sel === i.id ? "on" : "")} onClick={() => { setSel(i.id); setReason(null); }}>
              <div>
                <strong>{i.vendor}</strong>
                <small>{i.id} · {i.po_number}</small>
              </div>
              <div className="r">
                <strong>{inr(i.amount)}</strong>
                <span className={"tag " + i.status}>{i.status[0] + i.status.slice(1).toLowerCase()}</span>
              </div>
            </button>
          ))}
        </section>

        <aside className="detail">
          {!inv ? <p className="empty">Select an invoice to review it.</p> : (
            <>
              <div className="dhead">
                <small>{inv.id} · submitted {inv.submitted_on}</small>
                <h2>{inv.vendor}</h2>
                <div className="amt">{inr(inv.amount)}</div>
                <small>Against {inv.po_number}</small>
              </div>

              <h3>Matching</h3>
              {!inv.match && <p className="muted">Not checked yet. Matching compares vendor, amount, receipt and duplicates.</p>}
              {inv.match === "PASS" && <p className="good">All checks passed.</p>}
              {(issues[inv.id] || []).map((x) => <p className="bad" key={x}>{x}</p>)}
              {inv.status === "PENDING" && <button onClick={() => match(inv.id)}>Run matching</button>}

              <h3>Approval chain</h3>
              <ol className="chain">
                {ROLES.map(([k, l, lim]) => (
                  <li key={k} className={(k === need ? "need " : "") + (k === role ? "me" : "")}>
                    <b>{l}</b><span>{lim}</span>
                    {k === need && <em>Required for this amount</em>}
                  </li>
                ))}
              </ol>
              {inv.status !== "PENDING" ? (
                <p className="muted">{inv.status === "APPROVED" ? "Approved" : "Rejected"} by {label(inv.decided_by)}{inv.note ? ": " + inv.note : ""}.</p>
              ) : reason === null ? (
                <div className="acts">
                  <button className="ok" onClick={() => approve(inv.id)}>Approve as {label(role)}</button>
                  <button className="ghost" onClick={() => setReason("")}>Reject</button>
                </div>
              ) : (
                <div className="acts col">
                  <input autoFocus placeholder="Why is this being rejected?" value={reason} onChange={(e) => setReason(e.target.value)} />
                  <div className="acts">
                    <button className="danger" disabled={!reason.trim()} onClick={() => reject(inv.id)}>Reject invoice</button>
                    <button className="ghost" onClick={() => setReason(null)}>Cancel</button>
                  </div>
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {form && (
        <div className="modal" onClick={() => setForm(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit}>
            <h2>New invoice</h2>
            <label>Vendor<input required value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} /></label>
            <label>Amount (₹)<input required type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
            <label>PO number<input required placeholder="PO-1001" value={form.po} onChange={(e) => setForm({ ...form, po: e.target.value })} /></label>
            <div className="acts"><button className="primary">Submit invoice</button><button type="button" className="ghost" onClick={() => setForm(null)}>Cancel</button></div>
          </form>
        </div>
      )}

      {toast && <div className={"toast " + toast.type} role="status">{toast.text}</div>}
    </div>
  );
}