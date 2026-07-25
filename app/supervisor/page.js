"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  deleteDoc,
  where,
  increment,
  getDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { DEFAULT_RULES } from "@/lib/pointsRules";

const PENDING_RULE = {
  id: "pending_result",
  label: "لم تسجل بعد",
  points: 0,
  color: "#64748b",
};

const MAX_SUPERVISOR_EDITS = 2;

export default function SupervisorPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const validServerId = profile?.serverId;

  const [kingdoms, setKingdoms] = useState([]);
  const [rounds, setRounds] = useState([]);
  const [matches, setMatches] = useState([]);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [loadErr, setLoadErr] = useState("");
  const [msg, setMsg] = useState("");

  const [editMap, setEditMap] = useState({});
  const [busyMap, setBusyMap] = useState({});

  useEffect(() => {
    if (!loading && (!user || profile?.role !== "supervisor")) {
      router.push("/login");
    }
  }, [loading, user, profile, router]);

  const handleErr = (prefix, err) => {
    console.error(prefix, err);
    const m = String(err.message || err.code || "");
    if (m.toLowerCase().includes("index")) {
      const urlMatch = m.match(/(https?:\/\/[^\s]+)/);
      setLoadErr(
        <span className="block">
          ⚠️ يلزم إنشاء فهرس Firestore مركب:{" "}
          {urlMatch ? (
            <a
              className="underline text-gold hover:opacity-80"
              href={urlMatch[1]}
              target="_blank"
              rel="noopener noreferrer"
            >
              اضغط هنا للذهاب لإنشاء الفهرس
            </a>
          ) : (
            "افتح الكونسول لرابط الإنشاء"
          )}
          {" — "}ثم أعد المحاولة بعد ثوانٍ.
        </span>
      );
    } else {
      setLoadErr(prefix + ": " + m);
    }
  };

  useEffect(() => {
    if (!validServerId) return;
    setLoadErr("");
    const unsubK = onSnapshot(
      query(collection(db, "kingdoms"), where("serverId", "==", validServerId)),
      (snap) => setKingdoms(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => handleErr("خطأ في جلب الممالك", e)
    );
    const unsubR = onSnapshot(
      query(
        collection(db, "rounds"),
        where("serverId", "==", validServerId),
        orderBy("roundNumber", "asc")
      ),
      (snap) => setRounds(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => handleErr("خطأ في جلب الجولات", e)
    );
    const unsubM = onSnapshot(
      query(collection(db, "matches"), where("serverId", "==", validServerId)),
      (snap) => setMatches(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => handleErr("خطأ في جلب المباريات", e)
    );
    const unsubP = onSnapshot(
      query(collection(db, "pointsRules"), where("serverId", "==", validServerId)),
      (snap) => {
        if (!snap.empty) setRules(snap.docs[0].data().rules || DEFAULT_RULES);
        else setRules(DEFAULT_RULES);
      },
      (e) => handleErr("خطأ في جلب قواعد النقاط", e)
    );
    return () => {
      unsubK();
      unsubR();
      unsubM();
      unsubP();
    };
  }, [validServerId]);

  const currentRound = useMemo(() => {
    if (!rounds.length) return null;
    return [...rounds].sort((a, b) => (b.roundNumber || 0) - (a.roundNumber || 0))[0];
  }, [rounds]);

  const roundIsOpenNow = useMemo(() => {
    if (!currentRound) return false;
    const now = Date.now();
    if (currentRound.status !== "open") return false;
    if (currentRound.openAt && new Date(currentRound.openAt).getTime() > now) return false;
    if (currentRound.closeAt && new Date(currentRound.closeAt).getTime() < now) return false;
    return true;
  }, [currentRound]);

  const matchMap = useMemo(() => {
    const map = {};
    if (!currentRound) return map;
    for (const m of matches) {
      if (m.roundId === currentRound.id) map[m.kingdomId] = m;
    }
    return map;
  }, [matches, currentRound]);

  const numberToKingdom = useMemo(() => {
    const map = new Map();
    for (const k of kingdoms) map.set(String(k.number), k);
    return map;
  }, [kingdoms]);

  const kingdomNumberSet = useMemo(
    () => new Set(kingdoms.map((k) => String(k.number))),
    [kingdoms]
  );

  const takenOpponentNumbers = useMemo(() => {
    const set = new Set();
    for (const m of Object.values(matchMap)) {
      const n = String(m.opponentNumber || "").trim();
      if (!n) continue;
      if (kingdomNumberSet.has(n)) set.add(n);
    }
    return set;
  }, [matchMap, kingdomNumberSet]);

  const rulesExtended = useMemo(() => [PENDING_RULE, ...rules], [rules]);

  const resolveRule = (ruleId) => {
    if (!ruleId) return null;
    if (ruleId === PENDING_RULE.id) return PENDING_RULE;
    return rules.find((r) => r.id === ruleId) || null;
  };

  const ensureEdit = (kid) => {
    if (!editMap[kid]) {
      const m = matchMap[kid];
      setEditMap((p) => ({
        ...p,
        [kid]: {
          opponentNumber: m?.opponentNumber || "",
          ruleId: m?.ruleId || "",
        },
      }));
    }
  };

  const updateEdit = (kid, field, value) => {
    setEditMap((p) => ({
      ...p,
      [kid]: {
        ...(p[kid] || { opponentNumber: "", ruleId: "" }),
        [field]: value,
      },
    }));
  };

  const saveMatchFor = async (kid) => {
    if (!currentRound) return;
    const edit = editMap[kid];
    if (!edit || !edit.opponentNumber.trim() || !edit.ruleId) {
      setMsg("يرجى تعبئة رقم الخصم والنتيجة قبل الحفظ");
      return;
    }
    const oppNum = String(edit.opponentNumber).trim();
    const ruleId = edit.ruleId;

    const k = kingdoms.find((x) => x.id === kid);
    if (k && String(k.number) === oppNum) {
      setMsg("⚠️ لا يمكن للمملكة أن تواجه نفسها. اختر رقماً مختلفاً.");
      return;
    }

    const existing = matchMap[kid];
    const currentEditCount = existing?.supervisorEditCount || 0;

    if (currentEditCount >= MAX_SUPERVISOR_EDITS) {
      setMsg(
        `🚫 وصلت إلى الحد الأقصى للتعديلات لهذه المواجهة (${MAX_SUPERVISOR_EDITS} مرات). أي تعديل إضافي يجب أن يتم بواسطة الأدمن فقط.`
      );
      return;
    }

    const rule = resolveRule(ruleId);
    const id = `${currentRound.id}_${kid}`;
    setBusyMap((p) => ({ ...p, [kid]: true }));
    setMsg("");
    try {
      const payload = {
        serverId: validServerId,
        roundId: currentRound.id,
        kingdomId: kid,
        opponentNumber: oppNum,
        ruleId,
        points: rule?.points ?? 0,
        updatedAt: new Date().toISOString(),
        submittedBy: "supervisor",
        lastSupervisorEditBy: user.email || user.uid,
        supervisorEditCount: (existing?.supervisorEditCount || 0) + 1,
      };
      if (!existing?.createdAt) {
        payload.createdAt = new Date().toISOString();
      }

      await setDoc(doc(db, "matches", id), payload, { merge: true });

      const oppKingdom = numberToKingdom.get(oppNum);
      if (oppKingdom && !matchMap[oppKingdom.id]) {
        const oppId = `${currentRound.id}_${oppKingdom.id}`;
        await setDoc(
          doc(db, "matches", oppId),
          {
            serverId: validServerId,
            roundId: currentRound.id,
            kingdomId: oppKingdom.id,
            opponentNumber: k ? String(k.number) : "",
            ruleId: PENDING_RULE.id,
            points: PENDING_RULE.points,
            updatedAt: new Date().toISOString(),
            submittedBy: "supervisor",
            lastSupervisorEditBy: user.email || user.uid,
            supervisorEditCount: 1,
            createdAt: new Date().toISOString(),
          },
          { merge: false }
        );
      }

      const remaining = MAX_SUPERVISOR_EDITS - (currentEditCount + 1);
      if (remaining > 0) {
        setMsg(`✅ تم حفظ مواجهة المملكة بنجاح. المتبقي للتعديل: ${remaining} مرة فقط قبل قفلها للأدمن.`);
      } else {
        setMsg(`✅ تم حفظ مواجهة المملكة بنجاح. 🔒 تم الوصول للحد الأقصى للتعديلات — لن تتمكن من التعديل مجدداً، فقط الأدمن يستطيع.`);
      }
    } catch (err) {
      setMsg("خطأ أثناء الحفظ: " + (err.message || err.code || ""));
    } finally {
      setBusyMap((p) => ({ ...p, [kid]: false }));
    }
  };

  const removeMatchFor = async (kid) => {
    if (!currentRound) return;
    if (!confirm("مسح مواجهة هذه المملكة من الجولة الحالية؟")) return;
    const m = matchMap[kid];
    if (!m) return;

    const currentEditCount = m?.supervisorEditCount || 0;
    if (currentEditCount >= MAX_SUPERVISOR_EDITS) {
      setMsg(
        `🚫 لا تستطيع مسح هذه المواجهة — تجاوزت الحد الأقصى للتعديلات (${MAX_SUPERVISOR_EDITS} مرات). التواصل مع الأدمن للمسح.`
      );
      return;
    }

    setBusyMap((p) => ({ ...p, [kid]: true }));
    setMsg("");
    try {
      const id = `${currentRound.id}_${kid}`;
      await deleteDoc(doc(db, "matches", id));
      const oppNum = String(m.opponentNumber || "").trim();
      const opp = numberToKingdom.get(oppNum);
      if (opp && matchMap[opp.id]?.ruleId === PENDING_RULE.id) {
        const oppEditCount = matchMap[opp.id]?.supervisorEditCount || 0;
        if (oppEditCount < MAX_SUPERVISOR_EDITS) {
          await deleteDoc(doc(db, "matches", `${currentRound.id}_${opp.id}`));
        }
      }
      setMsg("تم مسح المواجهة بنجاح ✅");
    } catch (err) {
      setMsg("خطأ أثناء المسح: " + (err.message || err.code || ""));
    } finally {
      setBusyMap((p) => ({ ...p, [kid]: false }));
    }
  };

  if (loading || !user || profile?.role !== "supervisor") {
    return <p className="text-slate-500">جاري التحقق...</p>;
  }

  if (!validServerId) {
    return (
      <div className="mx-auto max-w-lg space-y-3">
        <h1 className="font-display text-2xl font-bold text-gold">لوحة المشرف</h1>
        <div className="card border border-amber-600/40 bg-amber-500/10 space-y-2 p-4 text-sm text-amber-300">
          <p className="font-bold">هذا الحساب غير مرتبط بسيرفر:</p>
          <p>يرجى الرجوع للأدمن ليقوم بربط حسابك بالسيرفر الصحيح من تبويب المستخدمين.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-4 px-3 sm:px-4">
      <div className="card border-2 border-sky-500/30 bg-gradient-to-b from-sky-500/10 to-transparent p-3 sm:p-4">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-sky-300">
          🛡️ لوحة المشرف — إدارة الجولة الحالية فقط
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-300">
          يمكنك هنا تحديد مواجهات الجولة الحالية وتسجيل الخصوم والنتائج مثل الأدمن،
          ولكن <b className="text-amber-300">بتقييد:</b> لكل مباراة (مملكة في الجولة)
          يمكنك الحفظ <b className="text-amber-300">مرتين فقط كحد أقصى</b>.
          بعدها يتم قفل المواجهة ولا يمكن لأحد غير الأدمن التعديل عليها.
        </p>
      </div>

      {loadErr && (
        <div className="card border border-amber-600/40 bg-amber-500/10 p-3 text-sm text-amber-300">
          {loadErr}
        </div>
      )}

      {!currentRound && (
        <div className="card p-4 text-slate-400">
          ⚠️ لا توجد جولات لهذا السيرفر بعد. التواصل مع الأدمن لإنشاء الجولة الأولى.
        </div>
      )}

      {currentRound && (
        <>
          <div className="card border-2 border-gold/40 bg-gold/5 p-3 sm:p-4 flex flex-wrap items-center gap-3 justify-between">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-gold">
                ⚔️ الجولة الحالية: {currentRound.roundNumber}{" "}
                {currentRound.name ? `- ${currentRound.name}` : ""}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                الحالة:{" "}
                <span
                  className={`font-bold ${
                    roundIsOpenNow
                      ? "text-emerald-300"
                      : currentRound.status === "closed"
                      ? "text-slate-300"
                      : "text-amber-300"
                  }`}
                >
                  {roundIsOpenNow
                    ? "مفتوحة الآن"
                    : currentRound.status === "closed"
                    ? "مغلقة"
                    : "مجدولة (بانتظار الفتح)"}
                </span>
                {currentRound.closeAt && (
                  <>
                    {" "}— آخر موعد:{" "}
                    <span className="text-slate-200">
                      {new Date(currentRound.closeAt).toLocaleString("ar-EG")}
                    </span>
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 px-3 py-1 font-bold">
                تم تحديدها: {Object.keys(matchMap).length} / {kingdoms.length}
              </span>
              <span className="rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 px-3 py-1 font-bold">
                ⛔ حد التعديل: {MAX_SUPERVISOR_EDITS} مرة لكل مواجهة
              </span>
            </div>
          </div>

          {msg && (
            <p
              className={`text-sm rounded-md bg-black/25 border border-current/20 p-2 sm:p-3 ${
                msg.includes("✅")
                  ? "text-green-400"
                  : msg.includes("⚠️")
                  ? "text-amber-300"
                  : msg.includes("🚫")
                  ? "text-red-400"
                  : msg.includes("خطأ")
                  ? "text-red-400"
                  : "text-slate-400"
              }`}
            >
              {msg}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {kingdoms.map((k) => {
              const m = matchMap[k.id];
              const rule = m ? resolveRule(m.ruleId) : null;
              const opp = m ? numberToKingdom.get(String(m.opponentNumber)) : null;
              const byAdmin = m?.submittedBy === "admin";
              const byKingdom = m?.submittedBy && m.submittedBy !== "admin" && m.submittedBy !== "supervisor";
              const bySupervisor = m?.submittedBy === "supervisor";
              const isPending = m?.ruleId === PENDING_RULE.id;
              const editCount = m?.supervisorEditCount || 0;
              const editsRemaining = Math.max(0, MAX_SUPERVISOR_EDITS - editCount);
              const locked = editCount >= MAX_SUPERVISOR_EDITS;

              return (
                <div key={k.id} className={`card overflow-hidden ${locked ? "ring-2 ring-red-500/30" : ""}`}>
                  <div className="p-3 sm:p-4 border-b border-white/5 bg-gradient-to-b from-gold/5 to-transparent">
                    <div className="flex items-center gap-2 sm:gap-3 justify-between flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-gold/15 border-2 border-gold/40 text-gold font-black text-base sm:text-lg shadow-[0_0_10px_rgba(234,179,8,0.18)]">
                          {k.number}
                        </span>
                        <div>
                          <p className="font-bold text-slate-100 leading-tight text-sm sm:text-base">
                            {k.name ? k.name : `مملكة ${k.number}`}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            رقم: {k.number}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5">
                        {m ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold border ${
                              isPending
                                ? "bg-slate-500/15 border-slate-400/40 text-slate-300"
                                : byAdmin
                                ? "bg-sky-500/15 border-sky-400/40 text-sky-300"
                                : bySupervisor
                                ? "bg-indigo-500/15 border-indigo-400/40 text-indigo-300"
                                : byKingdom
                                ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                                : "bg-slate-500/15 border-slate-400/30 text-slate-400"
                            }`}
                          >
                            {isPending
                              ? "⏳ لم تسجل بعد"
                              : byAdmin
                              ? "👤 الأدمن"
                              : bySupervisor
                              ? "🛡️ المشرف"
                              : byKingdom
                              ? "✅ المملكة"
                              : "مسجلة"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 border border-slate-400/30 text-slate-400 px-2.5 py-1 text-[10px] font-bold">
                            ⌛ لم يتم التحديد بعد
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold border ${
                            locked
                              ? "bg-red-500/15 border-red-400/40 text-red-300"
                              : editsRemaining === 1
                              ? "bg-amber-500/15 border-amber-400/40 text-amber-300"
                              : "bg-slate-500/15 border-slate-400/30 text-slate-300"
                          }`}
                        >
                          {locked
                            ? `🔒 مقفول للأدمن`
                            : `التعديلات: ${editCount}/${MAX_SUPERVISOR_EDITS}`}
                        </span>
                      </div>
                    </div>

                    {m && (
                      <div className="mt-3 rounded-lg bg-black/20 border border-white/5 p-2.5 sm:p-3">
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                          <div className="text-right">
                            <p className="text-[11px] text-slate-500">الخصم</p>
                            <p className="font-bold text-slate-100 text-sm sm:text-base break-words">
                              {opp
                                ? `${opp.number}${opp.name ? ` - ${opp.name}` : ""}`
                                : m.opponentNumber
                                ? `${m.opponentNumber}${
                                    kingdomNumberSet.has(String(m.opponentNumber))
                                      ? ""
                                      : " (خارج الإقليم)"
                                  }`
                                : "—"}
                            </p>
                          </div>
                          <span className="text-gold font-black tracking-widest text-base sm:text-lg px-1">
                            VS
                          </span>
                          <div className="text-left">
                            <p className="text-[11px] text-slate-500">النتيجة</p>
                            <p
                              className={`font-bold text-sm sm:text-base ${
                                isPending
                                  ? "text-slate-300"
                                  : (rule?.points ?? 0) > 0
                                  ? "text-emerald-300"
                                  : (rule?.points ?? 0) < 0
                                  ? "text-red-300"
                                  : "text-slate-300"
                              }`}
                            >
                              {rule?.label || "—"}
                              {!isPending && (
                                <span className="mr-1 opacity-80 text-[11px] sm:text-xs">
                                  ({(rule?.points ?? 0) > 0 ? "+" : ""}
                                  {rule?.points ?? 0})
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="px-3 sm:px-4 py-3 space-y-2 bg-black/20">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-slate-400">
                        {m
                          ? locked
                            ? "🚫 المواجهة مقفولة — للتعديل تواصل مع الأدمن"
                            : `تعديل مواجهة المملكة (${editsRemaining} تعديل متبقي):`
                          : "حدد مواجهة المملكة:"}
                      </p>
                      {m && (
                        <button
                          onClick={() => removeMatchFor(k.id)}
                          disabled={busyMap[k.id] || locked}
                          className={`text-[11px] min-h-[36px] min-w-0 !px-2 flex-shrink-0 ${
                            locked
                              ? "text-slate-600 cursor-not-allowed"
                              : "text-red-400 hover:underline"
                          }`}
                        >
                          مسح المواجهة
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        className={`input ${locked ? "opacity-60" : ""}`}
                        placeholder="رقم مملكة الخصم"
                        disabled={locked}
                        value={
                          editMap[k.id]?.opponentNumber ??
                          matchMap[k.id]?.opponentNumber ??
                          ""
                        }
                        onFocus={() => ensureEdit(k.id)}
                        onChange={(e) => {
                          ensureEdit(k.id);
                          updateEdit(k.id, "opponentNumber", e.target.value);
                        }}
                      />
                      {(() => {
                        const currentOpp = String(
                          (editMap[k.id]?.opponentNumber ?? matchMap[k.id]?.opponentNumber ?? "")
                        ).trim();
                        const availableCount = kingdoms.filter(
                          (x) =>
                            String(x.number) !== String(k.number) &&
                            (!takenOpponentNumbers.has(String(x.number)) ||
                              String(x.number) === currentOpp)
                        ).length;
                        return (
                          <p className="mt-1 text-[10px] text-slate-500 leading-relaxed">
                            المتاحة: <b className="text-slate-300">{availableCount}</b> — مستخدمة: {takenOpponentNumbers.size}
                          </p>
                        );
                      })()}
                    </div>
                    <OpponentSuggestions
                      currentKingdom={k}
                      kingdoms={kingdoms}
                      taken={takenOpponentNumbers}
                      editMap={editMap}
                      matchMap={matchMap}
                      locked={locked}
                      onPick={(num) => {
                        if (locked) return;
                        ensureEdit(k.id);
                        updateEdit(k.id, "opponentNumber", String(num));
                      }}
                    />
                    <select
                      className={`input ${locked ? "opacity-60" : ""}`}
                      disabled={locked}
                      value={
                        editMap[k.id]?.ruleId ?? matchMap[k.id]?.ruleId ?? ""
                      }
                      onFocus={() => ensureEdit(k.id)}
                      onChange={(e) => {
                        ensureEdit(k.id);
                        updateEdit(k.id, "ruleId", e.target.value);
                      }}
                    >
                      <option value="">اختر النتيجة</option>
                      {rulesExtended.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                          {r.id !== PENDING_RULE.id
                            ? ` (${r.points > 0 ? "+" : ""}${r.points})`
                            : ""}
                        </option>
                      ))}
                    </select>
                    <button
                      disabled={busyMap[k.id] || locked}
                      onClick={() => {
                        if (locked) {
                          setMsg("🚫 هذه المواجهة مقفولة. فقط الأدمن يستطيع التعديل.");
                          return;
                        }
                        ensureEdit(k.id);
                        saveMatchFor(k.id);
                      }}
                      className={`w-full !py-2.5 text-xs sm:text-sm ${locked ? "btn-outline !text-slate-500 !border-slate-700 cursor-not-allowed" : "btn-gold"}`}
                    >
                      {locked
                        ? "🔒 مقفول - للتعديل تواصل مع الأدمن"
                        : busyMap[k.id]
                        ? "جاري الحفظ..."
                        : m
                        ? `تحديث المواجهة (${editsRemaining} متبقية)`
                        : "حفظ المواجهة"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {kingdoms.length === 0 && (
            <div className="card p-4 text-slate-500 text-center">
              لا توجد مماليك مضافة لهذا السيرفر بعد
            </div>
          )}
        </>
      )}
    </div>
  );
}

function OpponentSuggestions({
  currentKingdom,
  kingdoms,
  taken,
  editMap,
  matchMap,
  locked,
  onPick,
}) {
  const available = kingdoms
    .filter((k) => {
      if (k.id === currentKingdom.id) return false;
      const n = String(k.number);
      const currentSel = String(
        (editMap[currentKingdom.id]?.opponentNumber ??
          matchMap[currentKingdom.id]?.opponentNumber ??
          "")
      ).trim();
      if (taken.has(n) && n !== currentSel) return false;
      return true;
    })
    .sort((a, b) => Number(a.number) - Number(b.number));

  if (!available.length) {
    return (
      <p className="text-[10px] text-slate-500">
        جميع المماليك مستخدمة بالفعل أو أدخل رقم خارج الإقليم يدوياً.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {available.slice(0, 20).map((k) => (
        <button
          type="button"
          key={k.id}
          onClick={() => onPick(k.number)}
          disabled={locked}
          className={`inline-flex items-center justify-center h-8 w-8 rounded-md border text-xs font-bold transition min-h-[32px] min-w-[32px] ${
            locked
              ? "bg-panel2 text-slate-600 border-slate-700 cursor-not-allowed"
              : "bg-panel2 hover:bg-gold/20 hover:text-gold border-slate-700 hover:border-gold/50 text-slate-300"
          }`}
          title={k.name ? `مملكة ${k.number} - ${k.name}` : `مملكة ${k.number}`}
        >
          {k.number}
        </button>
      ))}
      {available.length > 20 && (
        <span className="text-[10px] text-slate-500 self-center">
          +{available.length - 20} أخرى...
        </span>
      )}
    </div>
  );
}
