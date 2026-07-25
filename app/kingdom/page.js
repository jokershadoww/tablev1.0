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
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { DEFAULT_RULES } from "@/lib/pointsRules";

const PENDING_RULE = {
  id: "pending_result",
  label: "⏳ لم تسجل بعد",
  points: 0,
  color: "#64748b",
};

export default function KingdomPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  const [rounds, setRounds] = useState([]);
  const [myKingdom, setMyKingdom] = useState(null);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [myMatches, setMyMatches] = useState({});

  const [opponentNumber, setOpponentNumber] = useState("");
  const [ruleId, setRuleId] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && (!user || profile?.role !== "kingdom")) {
      router.push("/login");
    }
  }, [loading, user, profile, router]);

  const handleErr = (prefix, err) => {
    console.error(prefix, err);
    const m = String(err.message || err.code || "");
    if (m.toLowerCase().includes("index")) {
      const urlMatch = m.match(/(https?:\/\/[^\s]+)/);
      setMsg(
        urlMatch
          ? "⚠️ يلزم إنشاء فهرس Firestore مركب — راجع رسالة الصفحة الرئيسية للرابط، أو افتح الكونسول."
          : "⚠️ يلزم إنشاء فهرس Firestore مركب — انظر الصفحة الرئيسية أو الكونسول."
      );
    } else {
      setMsg(prefix + ": " + m);
    }
  };

  const validServerId =
    profile?.serverId && typeof profile.serverId === "string" && profile.serverId.length > 0;
  const validKingdomId =
    profile?.kingdomId && typeof profile.kingdomId === "string" && profile.kingdomId.length > 0;

  useEffect(() => {
    if (!validServerId) return;
    let unsubR = () => {};
    let unsubP = () => {};
    try {
      unsubR = onSnapshot(
        query(
          collection(db, "rounds"),
          where("serverId", "==", profile.serverId),
          orderBy("roundNumber", "asc")
        ),
        (snap) => setRounds(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        (err) => handleErr("خطأ في جلب الجولات", err)
      );
    } catch (e) {
      handleErr("خطأ في بناء استعلام الجولات", e);
      return () => {
        unsubR();
        unsubP();
      };
    }
    try {
      unsubP = onSnapshot(
        query(
          collection(db, "pointsRules"),
          where("serverId", "==", profile.serverId)
        ),
        (snap) => {
          if (!snap.empty) setRules(snap.docs[0].data().rules || DEFAULT_RULES);
          else setRules(DEFAULT_RULES);
        },
        (err) => handleErr("خطأ في جلب قواعد النقاط", err)
      );
    } catch (e) {
      handleErr("خطأ في بناء استعلام قواعد النقاط", e);
    }
    return () => {
      unsubR();
      unsubP();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validServerId, profile?.serverId]);

  useEffect(() => {
    if (!validKingdomId) return;
    let unsubK = () => {};
    let unsubM = () => {};
    try {
      unsubK = onSnapshot(
        doc(db, "kingdoms", profile.kingdomId),
        (snap) => setMyKingdom(snap.exists() ? { id: snap.id, ...snap.data() } : null),
        (err) => handleErr("خطأ في جلب بيانات المملكة", err)
      );
    } catch (e) {
      handleErr("خطأ في الوصول لمستند المملكة", e);
      return () => {
        unsubK();
        unsubM();
      };
    }
    try {
      unsubM = onSnapshot(
        query(
          collection(db, "matches"),
          where("kingdomId", "==", profile.kingdomId)
        ),
        (snap) => {
          const map = {};
          snap.docs.forEach((d) => (map[d.data().roundId] = { id: d.id, ...d.data() }));
          setMyMatches(map);
        },
        (err) => handleErr("خطأ في جلب المباريات", err)
      );
    } catch (e) {
      handleErr("خطأ في بناء استعلام المباريات", e);
    }
    return () => {
      unsubK();
      unsubM();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validKingdomId, profile?.kingdomId]);

  // اختيار آخر جولة تم إنشائها تلقائياً (الأكبر برقم الجولة) — نفس منطق الأدمن والصفحة الرئيسية
  const currentRound = useMemo(() => {
    if (!rounds.length) return null;
    return [...rounds].sort((a, b) => (b.roundNumber || 0) - (a.roundNumber || 0))[0];
  }, [rounds]);

  // فحص ما إذا كانت الجولة فعلاً مفتوحة الآن (لإتاحة التسجيل فقط في ذلك الوقت)
  const roundIsOpenNow = useMemo(() => {
    if (!currentRound) return false;
    const now = Date.now();
    if (currentRound.status !== "open") return false;
    if (currentRound.openAt && new Date(currentRound.openAt).getTime() > now) return false;
    if (currentRound.closeAt && new Date(currentRound.closeAt).getTime() < now) return false;
    return true;
  }, [currentRound]);

  const myMatchInCurrentRound = currentRound ? myMatches[currentRound.id] : null;
  const isPending = myMatchInCurrentRound?.ruleId === PENDING_RULE.id;
  const existingRule = myMatchInCurrentRound
    ? myMatchInCurrentRound.ruleId === PENDING_RULE.id
      ? PENDING_RULE
      : rules.find((r) => r.id === myMatchInCurrentRound.ruleId)
    : null;

  // إذا كانت الحالة "لم تسجل بعد" — املأ النموذج ببيانات المواجهة مسبقاً
  useEffect(() => {
    if (isPending && myMatchInCurrentRound) {
      if (myMatchInCurrentRound.opponentNumber && !opponentNumber) {
        setOpponentNumber(String(myMatchInCurrentRound.opponentNumber));
      }
      setRuleId(""); // إجبار المملكة على اختيار نتيجة فعلية
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPending, myMatchInCurrentRound?.id]);

  const submit = async (e) => {
    e.preventDefault();
    if (!currentRound || !opponentNumber || !ruleId) return;
    if (!roundIsOpenNow) {
      setMsg("⚠️ الجولة الحالية غير مفتوحة للتسجيل الآن (مغلقة أو لم تبدأ بعد).");
      return;
    }
    if (ruleId === PENDING_RULE.id) {
      setMsg("⚠️ يرجى اختيار نتيجة فعلية من القائمة (لا يمكن الاحتفاظ بـ \"لم تسجل بعد\").");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      if (myMatchInCurrentRound && !isPending) {
        throw new Error(
          "لقد قمت بالتسجيل مسبقاً لهذه الجولة، والتعديل مغلق. للتعديل يرجى التواصل مع الأدمن."
        );
      }
      const rule = rules.find((r) => r.id === ruleId);
      const id = `${currentRound.id}_${profile.kingdomId}`;
      const payload = {
        serverId: profile.serverId,
        roundId: currentRound.id,
        kingdomId: profile.kingdomId,
        opponentNumber: opponentNumber.trim(),
        ruleId,
        points: rule?.points ?? 0,
        submittedBy: user.uid,
        updatedAt: new Date().toISOString(),
      };
      if (isPending) {
        // التحديث فوق الحالة "لم تسجل بعد" (باسم المملكة) مع الاحتفاظ بوقت الإنشاء
        await setDoc(doc(db, "matches", id), payload, { merge: true });
        setMsg("✅ تم تسجيل النتيجة بنجاح فوق المواجهة التي حددها المشرف لك!");
      } else {
        await setDoc(doc(db, "matches", id), {
          ...payload,
          submittedBy: user.uid,
          createdAt: new Date().toISOString(),
        }, { merge: false });
        setMsg("تم تسجيل النتيجة بنجاح ✅ — لا يمكن تعديلها إلا من قبل الأدمن.");
      }
      setRuleId("");
      setOpponentNumber("");
    } catch (err) {
      const m = String(err.message || err.code || "");
      setMsg(`خطأ أثناء الحفظ: ${m}`.replace("خطأ أثناء الحفظ: خطأ أثناء الحفظ:", "خطأ أثناء الحفظ:"));
      if (myMatchInCurrentRound && !isPending) {
        setMsg("⚠️ لقد قمت بالتسجيل مسبقاً لهذه الجولة — التعديل مغلق. يرجى التواصل مع الأدمن للتصحيح.");
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading || !user || profile?.role !== "kingdom") {
    return <p className="text-slate-500">جاري التحقق...</p>;
  }

  if (!validServerId || !validKingdomId) {
    return (
      <div className="mx-auto max-w-lg space-y-3">
        <h1 className="font-display text-2xl font-bold text-gold">لوحة المملكة</h1>
        <div className="card border border-amber-600/40 bg-amber-500/10 space-y-2 p-4 text-sm text-amber-300">
          <p className="font-bold">هذا الحساب غير مرتبط بالكامل بعد:</p>
          {!validServerId && (
            <p>• ❌ لا يوجد <code className="bg-black/30 px-1 rounded">serverId</code> صالح في حسابك.</p>
          )}
          {!validKingdomId && (
            <p>• ❌ لا يوجد <code className="bg-black/30 px-1 rounded">kingdomId</code> صالح في حسابك.</p>
          )}
          <p className="pt-2 text-slate-300">
            يرجى الرجوع للأدمن ليقوم بربط حسابك بالمملكة والسيرفر الصحيح من خلال
            تبويب المستخدمين في لوحة التحكم.
          </p>
        </div>
      </div>
    );
  }

  const msgColor =
    msg.includes("✅") ? "text-green-400" :
    msg.includes("⚠️") ? "text-amber-300" :
    msg.includes("خطأ") ? "text-red-400" : "text-slate-400";

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-3 sm:px-4">
      <h1 className="font-display text-xl sm:text-2xl font-bold text-gold">
        لوحة مملكة {myKingdom?.number}{" "}
        {myKingdom?.name ? `- ${myKingdom.name}` : ""}
      </h1>

      {msg && (
        <p
          className={`text-sm sm:text-base rounded-md bg-black/25 border border-current/20 p-2 sm:p-3 ${msgColor}`}
        >
          {msg}
        </p>
      )}

      {!currentRound && (
        <div className="card p-4 text-slate-400">
          لا توجد جولات مضافة لهذا السيرفر حتى الآن. يرجى التواصل مع الأدمن لإنشاء الجولة الأولى.
        </div>
      )}

      {currentRound && !myMatchInCurrentRound && (() => {
        const roundStatusBadge = roundIsOpenNow
          ? {
              label: "مفتوحة الآن للتسجيل",
              cls: "bg-emerald-500/15 border border-emerald-400/50 text-emerald-300",
            }
          : currentRound.status === "closed"
          ? {
              label: "جولة مغلقة (التسجيل متوقف)",
              cls: "bg-slate-500/15 border border-slate-400/50 text-slate-300",
            }
          : {
              label: "مجدولة (لم تفتح بعد)",
              cls: "bg-amber-500/15 border border-amber-400/50 text-amber-300",
            };
        return (
          <div className="card space-y-3 p-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-slate-300">
                  الجولة الحالية (آخر جولة تم إنشاؤها):{" "}
                  <b className="text-gold">
                    {currentRound.roundNumber}{" "}
                    {currentRound.name ? `- ${currentRound.name}` : ""}
                  </b>
                </p>
                {currentRound.closeAt && (
                  <p className="text-xs text-slate-500">
                    {roundIsOpenNow ? "آخر موعد للتسجيل:" : "موعد الإغلاق:"}{" "}
                    {new Date(currentRound.closeAt).toLocaleString("ar-EG")}
                  </p>
                )}
              </div>
              <span
                className={`inline-flex items-center self-start sm:self-center gap-1 rounded-full px-3 py-1 text-xs font-bold border ${roundStatusBadge.cls}`}
              >
                {roundStatusBadge.label}
              </span>
            </div>

            <form onSubmit={submit} className="space-y-3">
              <div>
                <label className="mb-1 block text-sm text-slate-400">
                  رقم مملكة الخصم
                </label>
                <input
                  className="input"
                  required
                  disabled={!roundIsOpenNow}
                  value={opponentNumber}
                  onChange={(e) => setOpponentNumber(e.target.value)}
                  placeholder="مثال: 489"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-400">
                  نتيجة الحرب
                </label>
                <select
                  className="input"
                  required
                  disabled={!roundIsOpenNow}
                  value={ruleId}
                  onChange={(e) => setRuleId(e.target.value)}
                >
                  <option value="">اختر النتيجة</option>
                  {rules.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label} ({r.points > 0 ? "+" : ""}{r.points} نقطة)
                    </option>
                  ))}
                </select>
              </div>
              <button disabled={busy || !roundIsOpenNow} className="btn-gold w-full">
                {!roundIsOpenNow
                  ? "التسجيل غير متاح حالياً"
                  : busy
                  ? "جاري الحفظ..."
                  : "تسجيل النتيجة"}
              </button>
              <p className="text-xs text-slate-500 pt-1">
                💡 بعد الضغط على تسجيل النتيجة: لا يمكنك التعديل عليها بنفسك،
                وسيتم قفل الحقل. إذا احتجت لأي تعديل، تواصل مع الأدمن.
              </p>
            </form>
          </div>
        );
      })()}

      {currentRound && isPending && (() => {
        const byAdmin = myMatchInCurrentRound.submittedBy === "admin";
        return (
          <div className="card space-y-3 p-4 border-2 border-slate-500/40 bg-slate-500/5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-slate-300">
                  الجولة الحالية (آخر جولة تم إنشاؤها):{" "}
                  <b className="text-gold">
                    {currentRound.roundNumber}{" "}
                    {currentRound.name ? `- ${currentRound.name}` : ""}
                  </b>
                </p>
                {currentRound.closeAt && (
                  <p className="text-xs text-slate-500">
                    {roundIsOpenNow ? "آخر موعد للتسجيل:" : "موعد الإغلاق:"}{" "}
                    {new Date(currentRound.closeAt).toLocaleString("ar-EG")}
                  </p>
                )}
              </div>
              <span
                className={`inline-flex items-center self-start sm:self-center gap-1 rounded-full px-3 py-1 text-xs font-bold border ${
                  byAdmin
                    ? "bg-sky-500/15 border-sky-400/50 text-sky-300"
                    : "bg-slate-500/15 border-slate-400/50 text-slate-300"
                }`}
              >
                ⏳ {byAdmin ? "حددها لك المشرف — لم تسجل النتيجة بعد" : "لم تسجل النتيجة بعد"}
              </span>
            </div>

            <div className="rounded-lg border border-white/10 bg-black/25 p-3 text-sm space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-slate-500">خصمك المحدد:</span>
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold/15 border border-gold/30 text-gold font-black">
                    {myKingdom?.number}
                  </span>
                  <span className="text-slate-500 font-black">ضد</span>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-red-500/10 border border-red-400/30 text-red-300 font-black">
                    {myMatchInCurrentRound.opponentNumber}
                  </span>
                </div>
                <span className="text-slate-400">
                  ({myMatchInCurrentRound.opponentNumber})
                </span>
              </div>
            </div>

            {byAdmin ? (
              <form onSubmit={submit} className="space-y-3">
                <div>
                  <label className="mb-1 block text-sm text-slate-400">
                    رقم مملكة الخصم <span className="text-slate-500">(مُحدد مسبقاً من المشرف)</span>
                  </label>
                  <input
                    className="input bg-black/30 text-slate-300"
                    required
                    disabled={!roundIsOpenNow}
                    value={opponentNumber}
                    onChange={(e) => setOpponentNumber(e.target.value)}
                    placeholder="رقم الخصم"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-400">
                    نتيجة الحرب (مطلوبة منك الآن)
                  </label>
                  <select
                    className="input"
                    required
                    disabled={!roundIsOpenNow}
                    value={ruleId}
                    onChange={(e) => setRuleId(e.target.value)}
                  >
                    <option value="">اختر النتيجة الفعلية</option>
                    {rules.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label} ({r.points > 0 ? "+" : ""}{r.points} نقطة)
                      </option>
                    ))}
                  </select>
                </div>
                <button disabled={busy || !roundIsOpenNow} className="btn-gold w-full">
                  {!roundIsOpenNow
                    ? "التسجيل غير متاح حالياً"
                    : busy
                    ? "جاري الحفظ..."
                    : "تسجيل نتيجة المواجهة التي حددها لك المشرف"}
                </button>
                <p className="text-xs text-slate-500 pt-1">
                  💡 بعد الضغط على التسجيل: سيتم حفظ النتيجة باسم مملكة {myKingdom?.number}
                  ولن يمكن تعديلها إلا من قبل المشرف.
                </p>
              </form>
            ) : (
              <form onSubmit={submit} className="space-y-3">
                <div>
                  <label className="mb-1 block text-sm text-slate-400">
                    رقم مملكة الخصم
                  </label>
                  <input
                    className="input"
                    required
                    disabled={!roundIsOpenNow}
                    value={opponentNumber}
                    onChange={(e) => setOpponentNumber(e.target.value)}
                    placeholder="رقم الخصم"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-400">
                    نتيجة الحرب
                  </label>
                  <select
                    className="input"
                    required
                    disabled={!roundIsOpenNow}
                    value={ruleId}
                    onChange={(e) => setRuleId(e.target.value)}
                  >
                    <option value="">اختر النتيجة</option>
                    {rules.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label} ({r.points > 0 ? "+" : ""}{r.points} نقطة)
                      </option>
                    ))}
                  </select>
                </div>
                <button disabled={busy || !roundIsOpenNow} className="btn-gold w-full">
                  {!roundIsOpenNow
                    ? "التسجيل غير متاح حالياً"
                    : busy
                    ? "جاري الحفظ..."
                    : "تسجيل النتيجة"}
                </button>
              </form>
            )}
          </div>
        );
      })()}

      {currentRound && myMatchInCurrentRound && !isPending && (() => {
        const byAdmin = myMatchInCurrentRound.submittedBy === "admin";
        return (
          <div
            className={`card space-y-3 p-4 border-2 ${
              byAdmin
                ? "border-sky-500/40 bg-sky-500/5"
                : "border-emerald-500/40 bg-emerald-500/5"
            }`}
          >
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-slate-300">
                الجولة الحالية (آخر جولة تم إنشاؤها):{" "}
                <b className="text-gold">
                  {currentRound.roundNumber}{" "}
                  {currentRound.name ? `- ${currentRound.name}` : ""}
                </b>
              </p>
              {currentRound.closeAt && (
                <p className="text-xs text-slate-500">
                  {roundIsOpenNow ? "آخر موعد للتسجيل:" : "موعد الإغلاق:"}{" "}
                  {new Date(currentRound.closeAt).toLocaleString("ar-EG")}
                </p>
              )}
            </div>
            <span
              className={`inline-flex items-center self-start sm:self-center gap-1 rounded-full px-3 py-1 text-xs font-bold border ${
                byAdmin
                  ? "bg-sky-500/15 border-sky-400/50 text-sky-300"
                  : "bg-emerald-500/15 border-emerald-400/50 text-emerald-300"
              }`}
            >
              {byAdmin ? "👤 مسجلة بواسطة المشرف" : "✅ تم التسجيل مسبقاً"}
            </span>
          </div>

          <div className="rounded-lg border border-white/10 bg-black/25 p-4 space-y-3">
            <h3 className="font-bold text-slate-200 text-sm sm:text-base">
              نتيجة الجولة المسجلة (للعرض فقط)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="space-y-1">
                <p className="text-xs text-slate-500">رقم الخصم</p>
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold/15 border border-gold/30 text-gold font-black">
                    {myKingdom?.number}
                  </span>
                  <span className="text-slate-500 font-black">ضد</span>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-red-500/10 border border-red-400/30 text-red-300 font-black">
                    {myMatchInCurrentRound.opponentNumber}
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500">النتيجة</p>
                <p className="font-bold text-slate-200">
                  {existingRule?.label ||
                    `النتيجة (${myMatchInCurrentRound.points} نقطة)`}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500">النقاط المكتسبة</p>
                <p
                  className={`font-extrabold text-lg ${
                    myMatchInCurrentRound.points > 0
                      ? "text-emerald-300"
                      : myMatchInCurrentRound.points < 0
                      ? "text-red-300"
                      : "text-slate-400"
                  }`}
                >
                  {myMatchInCurrentRound.points > 0 ? "+" : ""}
                  {myMatchInCurrentRound.points}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500">
                  {byAdmin ? "آخر تحديث بواسطة المشرف" : "وقت التسجيل"}
                </p>
                <p className="font-bold text-slate-300 text-xs sm:text-sm">
                  {myMatchInCurrentRound.createdAt
                    ? new Date(myMatchInCurrentRound.createdAt).toLocaleString(
                        "ar-EG"
                      )
                    : myMatchInCurrentRound.updatedAt
                    ? new Date(myMatchInCurrentRound.updatedAt).toLocaleString(
                        "ar-EG"
                      )
                    : "—"}
                </p>
              </div>
            </div>
          </div>

          <div
            className={`rounded-md p-3 text-xs sm:text-sm leading-relaxed border ${
              byAdmin
                ? "bg-sky-500/10 border-sky-500/30 text-sky-300"
                : "bg-amber-500/10 border-amber-500/30 text-amber-300"
            }`}
          >
            {byAdmin ? (
              <>
                👤 هذه النتيجة مسجلة من قبل <b>المشرف</b> مباشرة لمملكة {myKingdom?.number}.
                إذا اكتشفت أي خطأ في بيانات المواجهة أو النتيجة، يرجى التواصل مع
                الأدمن مباشرة لقوم بالتعديل من لوحته.
              </>
            ) : (
              <>
                ⚠️ التعديل على نتيجة هذه الجولة مغلق الآن لمملكة {myKingdom?.number}.
                إذا اكتشفت خطأً في البيانات أو احتجت لأي تعديل، يرجى التواصل مع
                الأدمن مباشرة لقوم بالتعديل من لوحته.
              </>
            )}
          </div>
        </div>
      );
    })()}
    </div>
  );
}
