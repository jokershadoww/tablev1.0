"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  deleteDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DEFAULT_RULES } from "@/lib/pointsRules";

const PENDING_RULE = {
  id: "pending_result",
  label: "لم تسجل بعد",
  points: 0,
  color: "#64748b",
};

export default function CurrentRoundTab({ servers }) {
  const [serverId, setServerId] = useState("");
  const [kingdoms, setKingdoms] = useState([]);
  const [rounds, setRounds] = useState([]);
  const [matches, setMatches] = useState([]);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [loadErr, setLoadErr] = useState("");
  const [msg, setMsg] = useState("");

  const [editMap, setEditMap] = useState({});
  const [busyMap, setBusyMap] = useState({});

  useEffect(() => {
    if (servers.length && !serverId) setServerId(servers[0].id);
  }, [servers, serverId]);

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
    if (!serverId) return;
    setLoadErr("");
    const unsubK = onSnapshot(
      query(collection(db, "kingdoms"), where("serverId", "==", serverId)),
      (snap) => setKingdoms(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => handleErr("خطأ في جلب الممالك", e)
    );
    const unsubR = onSnapshot(
      query(
        collection(db, "rounds"),
        where("serverId", "==", serverId),
        orderBy("roundNumber", "asc")
      ),
      (snap) => setRounds(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => handleErr("خطأ في جلب الجولات", e)
    );
    const unsubM = onSnapshot(
      query(collection(db, "matches"), where("serverId", "==", serverId)),
      (snap) => setMatches(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => handleErr("خطأ في جلب المباريات", e)
    );
    const unsubP = onSnapshot(
      query(collection(db, "pointsRules"), where("serverId", "==", serverId)),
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
  }, [serverId]);

  // (1) اختيار آخر جولة تم إنشائها تلقائياً (الأكبر برقم الجولة) — دون شرط المفتوحة
  const currentRound = useMemo(() => {
    if (!rounds.length) return null;
    return [...rounds].sort((a, b) => (b.roundNumber || 0) - (a.roundNumber || 0))[0];
  }, [rounds]);

  // فحص ما إذا كانت "مفتوحة الآن" لعرض الحالة فقط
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

  // (2) قائمة أرقام المماليك المستخدمة كخصوم (ليتم إزالتها من الاقتراحات)
  const takenOpponentNumbers = useMemo(() => {
    const set = new Set();
    for (const m of Object.values(matchMap)) {
      const n = String(m.opponentNumber || "").trim();
      if (!n) continue;
      if (kingdomNumberSet.has(n)) set.add(n); // فقط المماليك الداخلية
    }
    return set;
  }, [matchMap, kingdomNumberSet]);

  // قاعدة النتائج الموسعة + "لم تسجل بعد"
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

    // منع أن تكون المملكة نفسها هي خصمها
    const k = kingdoms.find((x) => x.id === kid);
    if (k && String(k.number) === oppNum) {
      setMsg("⚠️ لا يمكن للمملكة أن تواجه نفسها. اختر رقماً مختلفاً.");
      return;
    }

    const rule = resolveRule(ruleId);
    const id = `${currentRound.id}_${kid}`;
    setBusyMap((p) => ({ ...p, [kid]: true }));
    setMsg("");
    try {
      const existing = matchMap[kid];
      await setDoc(
        doc(db, "matches", id),
        {
          serverId,
          roundId: currentRound.id,
          kingdomId: kid,
          opponentNumber: oppNum,
          ruleId,
          points: rule?.points ?? 0,
          updatedAt: new Date().toISOString(),
          submittedBy: "admin",
          ...(existing?.createdAt
            ? {}
            : { createdAt: new Date().toISOString() }),
        },
        { merge: true }
      );

      // إذا كان الخصم مملكة داخلية ولم يكن لديها نتيجة بعد — نسجل لها أيضاً "لم تسجل بعد"
      const oppKingdom = numberToKingdom.get(oppNum);
      if (oppKingdom && !matchMap[oppKingdom.id]) {
        const oppId = `${currentRound.id}_${oppKingdom.id}`;
        await setDoc(
          doc(db, "matches", oppId),
          {
            serverId,
            roundId: currentRound.id,
            kingdomId: oppKingdom.id,
            opponentNumber: k ? String(k.number) : "",
            ruleId: PENDING_RULE.id,
            points: PENDING_RULE.points,
            updatedAt: new Date().toISOString(),
            submittedBy: "admin",
            createdAt: new Date().toISOString(),
          },
          { merge: false }
        );
      }

      setMsg("تم حفظ مواجهة المملكة بنجاح ✅ (مسجلة باسم المشرف)");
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
    setBusyMap((p) => ({ ...p, [kid]: true }));
    setMsg("");
    try {
      const id = `${currentRound.id}_${kid}`;
      await deleteDoc(doc(db, "matches", id));
      // إذا كان خصمها مملكة داخلية وحالتها "لم تسجل بعد" — نمسحها أيضاً
      const oppNum = String(m.opponentNumber || "").trim();
      const opp = numberToKingdom.get(oppNum);
      if (opp && matchMap[opp.id]?.ruleId === PENDING_RULE.id) {
        await deleteDoc(doc(db, "matches", `${currentRound.id}_${opp.id}`));
      }
      setMsg("تم مسح المواجهة بنجاح ✅");
    } catch (err) {
      setMsg("خطأ أثناء المسح: " + (err.message || err.code || ""));
    } finally {
      setBusyMap((p) => ({ ...p, [kid]: false }));
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {loadErr && (
        <div className="card border border-amber-600/40 bg-amber-500/10 p-3 text-sm text-amber-300">
          {loadErr}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="card p-3 sm:p-4">
          <label className="mb-1 block text-sm text-slate-400">السيرفر</label>
          <select
            className="input w-full"
            value={serverId}
            onChange={(e) => setServerId(e.target.value)}
          >
            {servers.length === 0 && <option value="">لا توجد سيرفرات</option>}
            {servers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="card p-3 sm:p-4">
          <label className="mb-1 block text-sm text-slate-400">
            الجولة الحالية (اختيار تلقائي لأحدث جولة)
          </label>
          <select
            className="input w-full"
            value={currentRound?.id || ""}
            onChange={(e) => {
              // فارغ، فقط لعرض الاختيار
            }}
          >
            {!currentRound && <option value="">لا توجد جولات بعد</option>}
            {rounds
              .slice()
              .sort((a, b) => (b.roundNumber || 0) - (a.roundNumber || 0))
              .map((r) => (
                <option
                  key={r.id}
                  value={r.id}
                  disabled={r.id !== currentRound?.id}
                >
                  {r.id === currentRound?.id ? "➤ " : ""}
                  الجولة {r.roundNumber}
                  {r.name ? ` - ${r.name}` : ""}
                  {r.status === "open" ? " [مفتوحة]" : r.status === "closed" ? " [مغلقة]" : " [مجدولة]"}
                </option>
              ))}
          </select>
        </div>
      </div>

      {!currentRound && (
        <div className="card p-4 text-slate-400">
          ⚠️ لا توجد جولات لهذا السيرفر بعد. أنشئ جولة من تبويب
          <b className="mx-1 text-gold">الجولات</b> ثم عد إلى هنا لتحديد المواجهات.
        </div>
      )}

      {currentRound && (
        <>
          <div className="card border-2 border-gold/40 bg-gold/5 p-4 flex flex-wrap items-center gap-3 justify-between">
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
              <span className="rounded-full bg-sky-500/15 border border-sky-400/40 text-sky-300 px-3 py-1 font-bold">
                متبقية: {Math.max(0, kingdoms.length - Object.keys(matchMap).length)}
              </span>
            </div>
          </div>

          {msg && (
            <p
              className={`text-sm rounded-md bg-black/25 border border-current/20 p-2 ${
                msg.includes("✅")
                  ? "text-green-400"
                  : msg.includes("⚠️")
                  ? "text-amber-300"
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
              const byKingdom = m?.submittedBy && m.submittedBy !== "admin";
              const isPending = m?.ruleId === PENDING_RULE.id;

              return (
                <div key={k.id} className="card overflow-hidden">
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

                      {m ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold border ${
                            isPending
                              ? "bg-slate-500/15 border-slate-400/40 text-slate-300"
                              : byAdmin
                              ? "bg-sky-500/15 border-sky-400/40 text-sky-300"
                              : byKingdom
                              ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                              : "bg-slate-500/15 border-slate-400/30 text-slate-400"
                          }`}
                        >
                          {isPending
                            ? "⏳ لم تسجل بعد"
                            : byAdmin
                            ? "👤 بواسطة المشرف"
                            : byKingdom
                            ? "✅ بواسطة المملكة"
                            : "مسجلة"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 border border-slate-400/30 text-slate-400 px-2.5 py-1 text-[10px] font-bold">
                          ⌛ لم يتم التحديد بعد
                        </span>
                      )}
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
                        {m ? "تعديل مواجهة المملكة:" : "حدد مواجهة المملكة:"}
                      </p>
                      {m && (
                        <button
                          onClick={() => removeMatchFor(k.id)}
                          disabled={busyMap[k.id]}
                          className="text-[11px] text-red-400 hover:underline min-h-[36px] min-w-0 !px-2"
                        >
                          مسح المواجهة
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        className="input"
                        placeholder="رقم مملكة الخصم"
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
                      onPick={(num) => {
                        ensureEdit(k.id);
                        updateEdit(k.id, "opponentNumber", String(num));
                      }}
                    />
                    <select
                      className="input"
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
                      disabled={busyMap[k.id]}
                      onClick={() => {
                        ensureEdit(k.id);
                        saveMatchFor(k.id);
                      }}
                      className="btn-gold w-full !py-2.5 text-xs sm:text-sm"
                    >
                      {busyMap[k.id]
                        ? "جاري الحفظ..."
                        : m
                        ? "تحديث المواجهة (باسم المشرف)"
                        : "حفظ المواجهة (باسم المشرف)"}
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
        جميع المماليك مستخدمة بالفعل في مواجهات أخرى أو أدخل رقم خارج الإقليم يدوياً.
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
          className="inline-flex items-center justify-center h-8 w-8 rounded-md bg-panel2 hover:bg-gold/20 hover:text-gold border border-slate-700 hover:border-gold/50 text-xs font-bold text-slate-300 transition"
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
