"use client";

import { useCallback, useEffect, useState } from "react";
import { UserPlus, X } from "lucide-react";

type Inspector = { id: string; createdAt: string; user: { id: string; name: string; email: string } };

export function SoilInspectorAssignments({ fieldId }: { fieldId: string }) {
  const [inspectors, setInspectors] = useState<Inspector[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/fields/${fieldId}/soil-inspectors`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load assigned inspectors.");
      setInspectors(data.inspectors ?? []);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not load inspectors."); }
    finally { setLoading(false); }
  }, [fieldId]);
  useEffect(() => { void load(); }, [load]);
  const assign = async () => {
    if (!email.trim()) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/fields/${fieldId}/soil-inspectors`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not assign inspector.");
      setEmail(""); await load(); setMessage("Soil inspector assigned to this field.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not assign inspector."); }
    finally { setSaving(false); }
  };
  const remove = async (userId: string) => {
    setMessage("");
    try {
      const response = await fetch(`/api/fields/${fieldId}/soil-inspectors`, {
        method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not remove inspector.");
      await load(); setMessage("Inspector access removed.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not remove inspector."); }
  };
  return <details className="soil-sensor-connect">
    <summary><UserPlus size={13}/> Assign soil inspector · {loading ? "…" : inspectors.length}</summary>
    <p className="soil-intelligence-note">Enter the email of an existing AKEBO account. The user can inspect this field and record soil tests; farm ownership and other fields remain private.</p>
    <div className="soil-form-grid"><label>Registered user email<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="inspector@example.com"/></label></div>
    <button className="soil-save" type="button" disabled={saving || !email.trim()} onClick={() => void assign()}>{saving ? "Assigning…" : "Assign to this field"}</button>
    {inspectors.map(item => <div className="soil-field-title" key={item.id}><span><strong>{item.user.name}</strong><small>{item.user.email}</small></span><button type="button" aria-label={`Remove ${item.user.name} from field`} onClick={() => void remove(item.user.id)}><X size={14}/></button></div>)}
    {message && <p className="soil-message" role="status">{message}</p>}
  </details>;
}
