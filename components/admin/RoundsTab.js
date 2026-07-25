"use client";

import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

const STATUS_LABEL = {
  scheduled: "مجدولة",
  open: "مفتوحة الآن",
  closed: "مغلقة",
};

export default function RoundsTab({ servers }) {
  const [serverId, setServerId] = useState("");
  const [rounds, setRounds] = useState([]);
  const [roundNumber, setRoundNumber] = useState("");
  const [name, setName] = useState("");
  const [openAt, setOpenAt] = useState("");
  const [closeAt, setCloseAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (servers.length && !serverId) setServerId(servers[0].id);
  }, [servers, serverId]);

  const handleErr = (prefix, err) => {
    console.error(prefix, err);
    const m = String(err.message || err.code || "");
    if (m.toLowerCase().includes("index")) {
      const urlMatch = m.match(/(https?:\/\/[^\s]+)/);
      setMsg(
        urlMatch
          ? "⚠️ يلزم إنشاء فهرس Firestore مركب — افتح الكونسول أو انظر الصفحة الرئيسية لرابط الإنشاء."
          : "⚠️ يلزم إنشاء فهرس Firestore مركب — انظر الكونسول."
      );
    } else {
      setMsg(prefix + ": " + m);
    }
  };

  useEffect(() => {
    if (!serverId) return;
    const unsub = onSnapshot(
      query(
        collection(db, "rounds"),
        where("serverId", "==", serverId),
        orderBy("roundNumber", "asc")
      ),
      (snap) => setRounds(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => handleErr("خطأ في جلب الجولات", err)
    );
    return () => unsub();
  }, [serverId]);

  const addRound = async (e) => {
    e.preventDefault();
    setMsg("");
    if (!roundNumber) {
      setMsg("يرجى إدخال رقم الجولة");
      return;
    }
    if (!serverId) {
      setMsg("يرجى إضافة سيرفر أولًا من تبويب السيرفرات");
      return;
    }
    setBusy(true);
    try {
      await addDoc(collection(db, "rounds"), {
        serverId,
        roundNumber: Number(roundNumber),
        name: name.trim(),
        openAt: openAt || null,
        closeAt: closeAt || null,
        status: "scheduled",
        createdAt: new Date().toISOString(),
      });
      setMsg("تم إنشاء الجولة بنجاح ✅");
      setRoundNumber("");
      setName("");
      setOpenAt("");
      setCloseAt("");
    } catch (err) {
      console.error("addRound error:", err);
      setMsg("خطأ أثناء إنشاء الجولة: " + (err.message || err.code || "خطأ غير معروف"));
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (id, status) => {
    setMsg("");
    try {
      await updateDoc(doc(db, "rounds", id), { status });
      setMsg("تم تحديث الحالة بنجاح ✅");
    } catch (err) {
      console.error("setStatus error:", err);
      setMsg("خطأ أثناء تحديث الحالة");
    }
  };

  const removeRound = async (id) => {
    if (!confirm("حذف الجولة؟ لن يحذف هذا نتائج المباريات المرتبطة بها تلقائيًا")) return;
    setMsg("");
    try {
      await deleteDoc(doc(db, "rounds", id));
      setMsg("تم حذف الجولة بنجاح ✅");
    } catch (err) {
      console.error("removeRound error:", err);
      setMsg("خطأ أثناء الحذف");
    }
  };

  return (
    <div className="space-y-4">
      {servers.length === 0 && (
        <div className="card border-amber-600/40 bg-amber-600/5 p-4 text-amber-300">
          ⚠️ لا توجد سيرفرات بعد. أضف سيرفرًا أولًا من تبويب <b>السيرفرات</b> قبل إنشاء الجولات.
        </div>
      )}

      <div className="card p-4">
        <label className="mb-1 block text-sm text-slate-400">السيرفر</label>
        <select
          className="input max-w-xs"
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

      <form onSubmit={addRound} className="card grid gap-2 p-4 sm:grid-cols-2">
        <input
          type="number"
          required
          className="input"
          placeholder="رقم الجولة"
          value={roundNumber}
          onChange={(e) => setRoundNumber(e.target.value)}
        />
        <input
          className="input"
          placeholder="اسم الجولة (اختياري)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div>
          <label className="mb-1 block text-xs text-slate-400">
            وقت فتح الجولة
          </label>
          <input
            type="datetime-local"
            className="input"
            value={openAt}
            onChange={(e) => setOpenAt(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">
            وقت غلق الجولة
          </label>
          <input
            type="datetime-local"
            className="input"
            value={closeAt}
            onChange={(e) => setCloseAt(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
          <button disabled={busy || servers.length === 0} className="btn-gold">
            {busy ? "جاري الإنشاء..." : "إنشاء الجولة"}
          </button>
          {msg && <p className={`text-sm ${msg.includes("خطأ") ? "text-red-400" : "text-green-400"}`}>{msg}</p>}
        </div>
      </form>

      <div className="card divide-y divide-slate-800">
        {rounds.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-2 p-3"
          >
            <div>
              <p className="font-bold">
                الجولة {r.roundNumber} {r.name ? `- ${r.name}` : ""}
              </p>
              <p className="text-xs text-slate-500">
                فتح: {r.openAt ? new Date(r.openAt).toLocaleString("ar-EG") : "—"}{" "}
                | غلق:{" "}
                {r.closeAt ? new Date(r.closeAt).toLocaleString("ar-EG") : "—"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  r.status === "open"
                    ? "bg-green-600"
                    : r.status === "closed"
                    ? "bg-slate-600"
                    : "bg-amber-600"
                }`}
              >
                {STATUS_LABEL[r.status] || r.status}
              </span>
              <button
                onClick={() => setStatus(r.id, "open")}
                className="btn-outline !px-2 !py-1 text-xs"
              >
                فتح
              </button>
              <button
                onClick={() => setStatus(r.id, "closed")}
                className="btn-outline !px-2 !py-1 text-xs"
              >
                غلق
              </button>
              <button
                onClick={() => removeRound(r.id)}
                className="text-xs text-red-400 hover:underline"
              >
                حذف
              </button>
            </div>
          </div>
        ))}
        {rounds.length === 0 && (
          <p className="p-4 text-slate-500">لا توجد جولات لهذا السيرفر بعد</p>
        )}
      </div>
    </div>
  );
}
