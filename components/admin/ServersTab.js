"use client";

import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function ServersTab() {
  const [servers, setServers] = useState([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "servers"),
      (snap) => {
        setServers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        if (msg && msg.includes("خطأ")) setMsg("");
      },
      (e) => {
        console.error("ServersTab servers onSnapshot error:", e);
        setMsg("خطأ في جلب السيرفرات: " + (e.message || e.code));
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addServer = async (e) => {
    e.preventDefault();
    setMsg("");
    if (!name.trim()) {
      setMsg("يرجى إدخال اسم السيرفر");
      return;
    }
    setBusy(true);
    try {
      await addDoc(collection(db, "servers"), {
        name: name.trim(),
        createdAt: new Date().toISOString(),
      });
      setMsg("تم إضافة السيرفر بنجاح ✅");
      setName("");
    } catch (err) {
      console.error("addServer error:", err);
      setMsg("خطأ أثناء الإضافة: " + (err.message || err.code || "خطأ غير معروف"));
    } finally {
      setBusy(false);
    }
  };

  const removeServer = async (id) => {
    if (!confirm("حذف السيرفر؟ (لن يحذف المماليك أو الجولات المرتبطة تلقائيًا)"))
      return;
    setMsg("");
    try {
      await deleteDoc(doc(db, "servers", id));
      setMsg("تم حذف السيرفر بنجاح ✅");
    } catch (err) {
      console.error("removeServer error:", err);
      setMsg("خطأ أثناء الحذف");
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      <form onSubmit={addServer} className="card flex flex-col sm:flex-row flex-wrap gap-2 p-3 sm:p-4 items-stretch sm:items-center">
        <input
          className="input flex-1"
          placeholder="اسم السيرفر / الإقليم مثلا: إقليم 401-600"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button disabled={busy} className="btn-gold whitespace-nowrap w-full sm:w-auto">
          {busy ? "جاري الإضافة..." : "إضافة سيرفر"}
        </button>
        {msg && <p className={`text-sm w-full ${msg.includes("خطأ") ? "text-red-400" : "text-green-400"}`}>{msg}</p>}
      </form>

      <div className="card divide-y divide-slate-800">
        {servers.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-2 p-3">
            <span className="break-words">{s.name}</span>
            <button
              onClick={() => removeServer(s.id)}
              className="text-sm text-red-400 hover:underline min-h-[40px] min-w-0 !px-3 flex-shrink-0"
            >
              حذف
            </button>
          </div>
        ))}
        {servers.length === 0 && (
          <p className="p-4 text-slate-500 text-center">لا توجد سيرفرات بعد</p>
        )}
      </div>
    </div>
  );
}
