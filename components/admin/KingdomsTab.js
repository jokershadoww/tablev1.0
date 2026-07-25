"use client";

import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function KingdomsTab({ servers }) {
  const [serverId, setServerId] = useState("");
  const [kingdoms, setKingdoms] = useState([]);
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (servers.length && !serverId) setServerId(servers[0].id);
  }, [servers, serverId]);

  useEffect(() => {
    if (!serverId) return;
    const unsub = onSnapshot(
      query(collection(db, "kingdoms"), where("serverId", "==", serverId)),
      (snap) => setKingdoms(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => {
        console.error("KingdomsTab kingdoms onSnapshot error:", e);
        setMsg("خطأ في جلب الممالك: " + (e.message || e.code));
      }
    );
    return () => unsub();
  }, [serverId]);

  const addKingdom = async (e) => {
    e.preventDefault();
    setMsg("");
    if (!number.trim()) {
      setMsg("يرجى إدخال رقم المملكة");
      return;
    }
    if (!serverId) {
      setMsg("يرجى إضافة سيرفر أولًا من تبويب السيرفرات");
      return;
    }
    setBusy(true);
    try {
      await addDoc(collection(db, "kingdoms"), {
        serverId,
        number: number.trim(),
        name: name.trim(),
        createdAt: new Date().toISOString(),
      });
      setMsg("تم إضافة المملكة بنجاح ✅");
      setNumber("");
      setName("");
    } catch (err) {
      console.error("addKingdom error:", err);
      setMsg("خطأ أثناء الإضافة: " + (err.message || err.code || "خطأ غير معروف"));
    } finally {
      setBusy(false);
    }
  };

  const removeKingdom = async (id) => {
    if (!confirm("حذف المملكة؟")) return;
    setMsg("");
    try {
      await deleteDoc(doc(db, "kingdoms", id));
      setMsg("تم حذف المملكة بنجاح ✅");
    } catch (err) {
      console.error("removeKingdom error:", err);
      setMsg("خطأ أثناء الحذف");
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {servers.length === 0 && (
        <div className="card border-amber-600/40 bg-amber-600/5 p-3 sm:p-4 text-amber-300 text-sm sm:text-base">
          ⚠️ لا توجد سيرفرات بعد. أضف سيرفرًا أولًا من تبويب <b>السيرفرات</b> قبل إضافة الممالك.
        </div>
      )}

      <div className="card p-3 sm:p-4">
        <label className="mb-1 block text-sm text-slate-400">السيرفر</label>
        <select
          className="input w-full sm:max-w-xs"
          value={serverId}
          onChange={(e) => setServerId(e.target.value)}
        >
          {servers.length === 0 && <option value="">لا توجد سيرفرات</option>}
          {servers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <form onSubmit={addKingdom} className="card flex flex-col sm:flex-row flex-wrap gap-2 p-3 sm:p-4 items-stretch sm:items-center">
        <input
          className="input w-full sm:max-w-[140px]"
          placeholder="رقم المملكة"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
        />
        <input
          className="input flex-1 sm:max-w-xs"
          placeholder="اسم المملكة (اختياري)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button disabled={busy || servers.length === 0} className="btn-gold w-full sm:w-auto">
          {busy ? "جاري الإضافة..." : "إضافة مملكة"}
        </button>
        {msg && <p className={`text-sm w-full ${msg.includes("خطأ") ? "text-red-400" : "text-green-400"}`}>{msg}</p>}
      </form>

      <div className="card divide-y divide-slate-800">
        {kingdoms.map((k) => (
          <div key={k.id} className="flex items-center justify-between gap-2 p-3">
            <span className="break-words text-sm sm:text-base">
              <b>{k.number}</b> {k.name ? `- ${k.name}` : ""}
            </span>
            <button
              onClick={() => removeKingdom(k.id)}
              className="text-sm text-red-400 hover:underline min-h-[40px] min-w-0 !px-3 flex-shrink-0"
            >
              حذف
            </button>
          </div>
        ))}
        {kingdoms.length === 0 && (
          <p className="p-4 text-slate-500 text-center">لا توجد ممالك في هذا السيرفر بعد</p>
        )}
      </div>
    </div>
  );
}
