"use client";

import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const SUPER_TAB = { id: "kingdom", label: "حسابات المماليك" };
const SUPERVISOR_TAB = { id: "supervisor", label: "حسابات المشرفين" };

export default function UsersTab({ servers }) {
  const [subTab, setSubTab] = useState("kingdom");
  const [serverId, setServerId] = useState("");
  const [kingdoms, setKingdoms] = useState([]);
  const [kingdomId, setKingdomId] = useState("");
  const [kingdomNumber, setKingdomNumber] = useState("");
  const [kingdomName, setKingdomName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [supervisorName, setSupervisorName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [usersList, setUsersList] = useState([]);
  const [editingUser, setEditingUser] = useState(null);
  const [editOpen, setEditOpen] = useState(false);

  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editServerId, setEditServerId] = useState("");
  const [editKingdomId, setEditKingdomId] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editDisabled, setEditDisabled] = useState(false);
  const [editBusy, setEditBusy] = useState(false);
  const [editMsg, setEditMsg] = useState("");

  useEffect(() => {
    if (servers.length && !serverId) setServerId(servers[0].id);
  }, [servers, serverId]);

  useEffect(() => {
    if (!serverId) return;
    const unsub = onSnapshot(
      query(collection(db, "kingdoms"), where("serverId", "==", serverId)),
      (snap) => setKingdoms(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => {
        console.error("UsersTab kingdoms onSnapshot error:", e);
      }
    );
    return () => unsub();
  }, [serverId]);

  useEffect(() => {
    if (!serverId) return;
    const roleFilter = subTab;
    const unsub = onSnapshot(
      query(
        collection(db, "users"),
        where("role", "==", roleFilter),
        where("serverId", "==", serverId)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
        setUsersList(list);
      },
      (e) => {
        console.error("UsersTab users list error:", e);
        setUsersList([]);
      }
    );
    return () => unsub();
  }, [serverId, subTab]);

  const submitKingdom = async (e) => {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const selected = kingdoms.find((k) => k.id === kingdomId);
      const res = await fetch("/api/admin/create-kingdom", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email,
          password,
          serverId,
          kingdomId: kingdomId || null,
          kingdomNumber: selected ? selected.number : kingdomNumber,
          kingdomName: selected ? selected.name : kingdomName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل الإنشاء");
      setMsg("تم إنشاء حساب المملكة بنجاح ✅");
      setEmail("");
      setPassword("");
      setKingdomNumber("");
      setKingdomName("");
    } catch (err) {
      setMsg("خطأ: " + err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitSupervisor = async (e) => {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch("/api/admin/create-supervisor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email,
          password,
          serverId,
          displayName: supervisorName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل الإنشاء");
      setMsg("تم إنشاء حساب المشرف بنجاح ✅ — يستطيع الآن الدخول وإدارة الجولة الحالية فقط");
      setEmail("");
      setPassword("");
      setSupervisorName("");
    } catch (err) {
      setMsg("خطأ: " + err.message);
    } finally {
      setBusy(false);
    }
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setEditEmail(user.email || "");
    setEditPassword("");
    setEditServerId(user.serverId || "");
    setEditKingdomId(user.kingdomId || "");
    setEditDisplayName(user.displayName || "");
    setEditDisabled(!!user.disabled);
    setEditMsg("");
    setEditOpen(true);
  };

  const closeEditModal = () => {
    setEditOpen(false);
    setEditingUser(null);
  };

  const saveEdit = async () => {
    if (!editingUser) return;
    setEditBusy(true);
    setEditMsg("");
    try {
      const token = await auth.currentUser.getIdToken();
      const body = { uid: editingUser.uid };
      if (editEmail.trim()) body.email = editEmail.trim();
      if (editPassword.trim() && editPassword.length >= 6) {
        body.password = editPassword.trim();
      }
      if (editServerId) body.serverId = editServerId;
      if (subTab === "kingdom" && editKingdomId) body.kingdomId = editKingdomId;
      if (subTab === "supervisor" && editDisplayName.trim()) {
        body.displayName = editDisplayName.trim();
      }
      body.disabled = editDisabled;

      const res = await fetch("/api/admin/update-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل التحديث");

      setEditMsg("✅ تم حفظ التعديلات بنجاح");
      setTimeout(() => {
        closeEditModal();
      }, 700);
    } catch (err) {
      setEditMsg("❌ خطأ: " + err.message);
    } finally {
      setEditBusy(false);
    }
  };

  const findKingdomOf = (kId) => kingdoms.find((k) => k.id === kId) || null;

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="card p-3 sm:p-4">
        <div className="flex flex-wrap gap-2 pb-3 border-b border-white/10 mb-3">
          <button
            onClick={() => setSubTab("kingdom")}
            className={`px-3 sm:px-4 py-2 rounded-lg text-sm font-bold transition min-h-[44px] ${
              subTab === "kingdom"
                ? "bg-gold text-ink"
                : "bg-panel2 text-slate-300 hover:text-gold"
            }`}
          >
            👑 {SUPER_TAB.label}
          </button>
          <button
            onClick={() => setSubTab("supervisor")}
            className={`px-3 sm:px-4 py-2 rounded-lg text-sm font-bold transition min-h-[44px] ${
              subTab === "supervisor"
                ? "bg-gold text-ink"
                : "bg-panel2 text-slate-300 hover:text-gold"
            }`}
          >
            🛡️ {SUPERVISOR_TAB.label}
          </button>
        </div>

        {subTab === "kingdom" ? (
          <div className="space-y-3">
            <div className="text-sm text-slate-400">
              أنشئ هنا حساب دخول (إيميل + كلمة مرور) لمملكة معيّنة. صاحب الحساب سيستطيع
              فقط تسجيل خصمه ونتيجة الحرب في الجولة المفتوحة لسيرفره.
            </div>

            <form onSubmit={submitKingdom} className="space-y-3">
              <div>
                <label className="mb-1 block text-sm text-slate-400">السيرفر</label>
                <select
                  className="input w-full sm:max-w-xs"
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

              <div>
                <label className="mb-1 block text-sm text-slate-400">
                  ربط بمملكة موجودة (اختياري)
                </label>
                <select
                  className="input w-full sm:max-w-xs"
                  value={kingdomId}
                  onChange={(e) => setKingdomId(e.target.value)}
                >
                  <option value="">-- إنشاء مملكة جديدة --</option>
                  {kingdoms.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.number} {k.name ? `- ${k.name}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {!kingdomId && (
                <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                  <input
                    className="input w-full sm:max-w-[140px]"
                    placeholder="رقم المملكة"
                    value={kingdomNumber}
                    onChange={(e) => setKingdomNumber(e.target.value)}
                  />
                  <input
                    className="input flex-1 sm:max-w-xs"
                    placeholder="اسم المملكة (اختياري)"
                    value={kingdomName}
                    onChange={(e) => setKingdomName(e.target.value)}
                  />
                </div>
              )}

              <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                <input
                  type="email"
                  required
                  className="input flex-1 sm:max-w-xs"
                  placeholder="البريد الإلكتروني لحساب المملكة"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <input
                  type="text"
                  required
                  minLength={6}
                  className="input flex-1 sm:max-w-xs"
                  placeholder="كلمة المرور (6 أحرف فأكثر)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <button disabled={busy} className="btn-gold w-full sm:w-auto">
                {busy ? "جاري الإنشاء..." : "إنشاء حساب المملكة"}
              </button>

              {msg && <p className="text-sm">{msg}</p>}
            </form>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-gradient-to-br from-sky-500/10 to-sky-500/5 border border-sky-500/20 text-sm text-slate-300 space-y-1.5">
              <p>
                🛡️ <b className="text-sky-300">حساب المشرف:</b> يمكنه الوصول فقط
                إلى صفحة "الجولة الحالية" لإدارة المواجهات وتحديد الخصوم مثل الأدمن،
                ولكن <b className="text-amber-300">بتقييد مهم:</b>
              </p>
              <ul className="list-disc pr-5 space-y-1 text-slate-400">
                <li>يستطيع الحفظ لكل مباراة (مملكة في الجولة) <b className="text-amber-300">مرتين فقط كحد أقصى</b>.</li>
                <li>أي تعديل إضافي بعد ذلك يُحظر ويكون مخصصاً <b className="text-slate-200">للأدمن فقط</b>.</li>
              </ul>
            </div>

            <form onSubmit={submitSupervisor} className="space-y-3">
              <div>
                <label className="mb-1 block text-sm text-slate-400">السيرفر</label>
                <select
                  className="input w-full sm:max-w-xs"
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

              <div>
                <label className="mb-1 block text-sm text-slate-400">اسم المشرف (اختياري)</label>
                <input
                  className="input w-full sm:max-w-md"
                  placeholder="مثال: أحمد المشرف"
                  value={supervisorName}
                  onChange={(e) => setSupervisorName(e.target.value)}
                />
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                <input
                  type="email"
                  required
                  className="input flex-1 sm:max-w-xs"
                  placeholder="البريد الإلكتروني للمشرف"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <input
                  type="text"
                  required
                  minLength={6}
                  className="input flex-1 sm:max-w-xs"
                  placeholder="كلمة المرور (6 أحرف فأكثر)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <button disabled={busy} className="btn-gold w-full sm:w-auto">
                {busy ? "جاري الإنشاء..." : "🛡️ إنشاء حساب مشرف"}
              </button>

              {msg && <p className="text-sm">{msg}</p>}
            </form>
          </div>
        )}
      </div>

      <div className="card p-3 sm:p-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10 mb-3 flex-wrap">
          <h3 className="font-bold text-slate-200 flex items-center gap-2">
            📋 قائمة {subTab === "kingdom" ? "حسابات المماليك" : "حسابات المشرفين"} —
            <span className="text-gold text-sm">{usersList.length}</span>
          </h3>
          <span className="text-xs text-slate-500">
            السيرفر الحالي: {servers.find((s) => s.id === serverId)?.name || ""}
          </span>
        </div>

        {usersList.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-500">
            📭 لا توجد حسابات مسجلة لهذا السيرفر حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto horizontal-scroll-fade rounded-lg border border-slate-800">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="text-right text-xs text-slate-400 bg-panel2/60">
                  <th className="px-3 py-2">الحالة</th>
                  {subTab === "kingdom" ? (
                    <th className="px-3 py-2">المملكة</th>
                  ) : (
                    <th className="px-3 py-2">اسم المشرف</th>
                  )}
                  <th className="px-3 py-2">البريد الإلكتروني</th>
                  <th className="px-3 py-2 w-[100px]"></th>
                </tr>
              </thead>
              <tbody>
                {usersList.map((u) => {
                  const k = subTab === "kingdom" ? findKingdomOf(u.kingdomId) : null;
                  const isDisabled = !!u.disabled;
                  return (
                    <tr
                      key={u.uid}
                      className={`border-t border-slate-800/60 transition hover:bg-gold/5 ${
                        isDisabled ? "opacity-60" : ""
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        {isDisabled ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold bg-red-500/15 text-red-300 border border-red-500/30">
                            ❌ معطّل
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            ✅ نشط
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-slate-200">
                        {subTab === "kingdom" ? (
                          k ? (
                            <>
                              <span className="text-gold">#{k.number}</span>{" "}
                              {k.name ? `— ${k.name}` : ""}
                            </>
                          ) : (
                            <span className="text-slate-500 text-xs">غير مرتبطة</span>
                          )
                        ) : (
                          <span>{u.displayName || <span className="text-slate-500 text-xs">— بدون اسم —</span>}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-300" dir="ltr">
                        <span className="text-right block">{u.email || "—"}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          onClick={() => openEditModal(u)}
                          className="btn-outline !px-3 !py-2 !text-xs min-h-[40px] w-full"
                        >
                          ✏️ تعديل
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editOpen && editingUser && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4">
          <div className="w-full sm:max-w-lg rounded-2xl border border-slate-700/60 bg-[#0d141c] shadow-[0_20px_80px_rgba(0,0,0,0.75)] overflow-hidden">
            <div className="px-4 sm:px-5 py-3 border-b border-slate-800 bg-gradient-to-l from-gold/10 to-transparent flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="text-xl leading-none text-gold">✏️</span>
                <div>
                  <h3 className="font-bold text-slate-100 leading-tight">
                    تعديل الحساب
                  </h3>
                  <p className="text-[10px] text-slate-500 mt-0.5" dir="ltr">
                    UID: {editingUser.uid}
                  </p>
                </div>
              </div>
              <button
                onClick={closeEditModal}
                className="btn-outline !px-2.5 !py-2 min-h-[40px] min-w-[40px] !text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 max-h-[78vh] overflow-y-auto">
              <div>
                <label className="mb-1 block text-sm text-slate-400">
                  📧 البريد الإلكتروني
                </label>
                <input
                  type="email"
                  className="input w-full"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="example@email.com"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm text-slate-400">
                  🔑 كلمة المرور الجديدة <span className="text-xs text-slate-500">(اتركها فارغة للإبقاء عليها)</span>
                </label>
                <input
                  type="text"
                  className="input w-full"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="6 أحرف فأكثر — فارغ = لا تغيير"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm text-slate-400">🖥️ السيرفر</label>
                <select
                  className="input w-full"
                  value={editServerId}
                  onChange={(e) => setEditServerId(e.target.value)}
                >
                  {servers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {subTab === "kingdom" && (
                <div>
                  <label className="mb-1 block text-sm text-slate-400">👑 المملكة المرتبطة</label>
                  <select
                    className="input w-full"
                    value={editKingdomId}
                    onChange={(e) => setEditKingdomId(e.target.value)}
                  >
                    <option value="">-- اختر المملكة --</option>
                    {kingdoms.map((k) => (
                      <option key={k.id} value={k.id}>
                        #{k.number} {k.name ? `— ${k.name}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {subTab === "supervisor" && (
                <div>
                  <label className="mb-1 block text-sm text-slate-400">🛡️ اسم المشرف</label>
                  <input
                    className="input w-full"
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    placeholder="اسم المشرف (اختياري)"
                  />
                </div>
              )}

              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-700/60 bg-panel2/50 cursor-pointer transition hover:bg-red-500/5 select-none min-h-[52px]">
                <div className="relative">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={editDisabled}
                    onChange={(e) => setEditDisabled(e.target.checked)}
                  />
                  <div className="w-11 h-6 rounded-full bg-slate-700 peer-checked:bg-red-500 transition"></div>
                  <div className="absolute top-[2px] right-[2px] w-5 h-5 rounded-full bg-white transition peer-checked:translate-x-[-20px]"></div>
                </div>
                <div className="flex-1">
                  <p className={`text-sm font-bold leading-tight ${editDisabled ? "text-red-300" : "text-slate-200"}`}>
                    {editDisabled ? "❌ الحساب معطّل" : "✅ الحساب نشط"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {editDisabled ? "صاحب الحساب لن يتمكن من تسجيل الدخول أبداً حتى إعادة التفعيل" : "يمكن للمالك استخدام الحساب بشكل طبيعي"}
                  </p>
                </div>
              </label>

              {editMsg && (
                <p className={`text-sm rounded-lg p-2.5 ${
                  editMsg.startsWith("✅")
                    ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/30"
                    : "bg-red-500/10 text-red-300 border border-red-500/30"
                }`}>
                  {editMsg}
                </p>
              )}
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-800 bg-panel2/40 flex items-center justify-end gap-2 flex-wrap">
              <button
                onClick={closeEditModal}
                disabled={editBusy}
                className="btn-outline !px-4 !py-2 min-h-[44px]"
              >
                إلغاء
              </button>
              <button
                onClick={saveEdit}
                disabled={editBusy}
                className="btn-gold !px-5 !py-2 min-h-[44px]"
              >
                {editBusy ? "💾 جاري الحفظ..." : "💾 حفظ التعديلات"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
