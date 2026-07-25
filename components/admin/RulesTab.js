"use client";

import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DEFAULT_RULES } from "@/lib/pointsRules";

export default function RulesTab({ servers }) {
  const [serverId, setServerId] = useState("");
  const [docId, setDocId] = useState(null);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (servers.length && !serverId) setServerId(servers[0].id);
  }, [servers, serverId]);

  useEffect(() => {
    if (!serverId) return;
    const unsub = onSnapshot(
      query(collection(db, "pointsRules"), where("serverId", "==", serverId)),
      (snap) => {
        if (!snap.empty) {
          setDocId(snap.docs[0].id);
          setRules(snap.docs[0].data().rules || DEFAULT_RULES);
        } else {
          setDocId(null);
          setRules(DEFAULT_RULES);
        }
      },
      (e) => {
        console.error("RulesTab pointsRules onSnapshot error:", e);
        const m = String(e.message || e.code || "");
        if (m.toLowerCase().includes("index")) {
          setMsg("⚠️ يلزم إنشاء فهرس Firestore مركب — انظر الكونسول.");
        } else {
          setMsg("خطأ في جلب قواعد النقاط: " + m);
        }
      }
    );
    return () => unsub();
  }, [serverId]);

  const updateRule = (idx, field, value) => {
    setRules((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r))
    );
  };

  const addRule = () => {
    setRules((prev) => [
      ...prev,
      { id: `rule_${Date.now()}`, label: "قاعدة جديدة", points: 0, color: "#777777" },
    ]);
  };

  const removeRule = (idx) => {
    setRules((prev) => prev.filter((_, i) => i !== idx));
  };

  const save = async () => {
    if (!serverId) return;
    setBusy(true);
    setMsg("");
    try {
      if (docId) {
        await setDoc(doc(db, "pointsRules", docId), { serverId, rules });
      } else {
        await addDoc(collection(db, "pointsRules"), { serverId, rules });
      }
      setMsg("تم حفظ نظام النقاط بنجاح ✅");
    } catch (e) {
      setMsg("خطأ أثناء الحفظ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <label className="mb-1 block text-sm text-slate-400">السيرفر</label>
        <select
          className="input max-w-xs"
          value={serverId}
          onChange={(e) => setServerId(e.target.value)}
        >
          {servers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card space-y-2 p-4">
        <div className="grid grid-cols-[1fr_90px_70px_40px] gap-2 text-xs text-slate-400">
          <span>الوصف</span>
          <span>النقاط</span>
          <span>اللون</span>
          <span></span>
        </div>
        {rules.map((r, idx) => (
          <div
            key={r.id}
            className="grid grid-cols-[1fr_90px_70px_40px] items-center gap-2"
          >
            <input
              className="input"
              value={r.label}
              onChange={(e) => updateRule(idx, "label", e.target.value)}
            />
            <input
              type="number"
              className="input"
              value={r.points}
              onChange={(e) =>
                updateRule(idx, "points", Number(e.target.value))
              }
            />
            <input
              type="color"
              className="h-9 w-full rounded border border-slate-700 bg-transparent"
              value={r.color}
              onChange={(e) => updateRule(idx, "color", e.target.value)}
            />
            <button
              onClick={() => removeRule(idx)}
              className="text-red-400 hover:underline"
            >
              حذف
            </button>
          </div>
        ))}

        <div className="flex items-center gap-2 pt-2">
          <button onClick={addRule} className="btn-outline">
            + إضافة قاعدة
          </button>
          <button onClick={save} disabled={busy} className="btn-gold">
            {busy ? "جاري الحفظ..." : "حفظ نظام النقاط"}
          </button>
          {msg && <span className="text-sm">{msg}</span>}
        </div>
      </div>
    </div>
  );
}
