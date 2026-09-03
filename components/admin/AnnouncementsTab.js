"use client";

import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
  doc,
  setDoc,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

const DEFAULTS = {
  announcementEnabled: false,
  announcementText: "",
  peakMatchKey: "", // Format: "{roundId}_{kingdomId}"
};

export default function AnnouncementsTab({ servers }) {
  const [serverId, setServerId] = useState("");

  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementText, setAnnouncementText] = useState("");
  const [peakMatchKey, setPeakMatchKey] = useState("");

  const [kingdoms, setKingdoms] = useState([]);
  const [rounds, setRounds] = useState([]);
  const [matches, setMatches] = useState([]);
  const [selectedRound, setSelectedRound] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (servers.length && !serverId) setServerId(servers[0].id);
  }, [servers, serverId]);

  useEffect(() => {
    if (!serverId) return;
    setMsg("");

    // ====== إعدادات الإعلان الخاصة بهذا السيرفر ======
    const settingsDoc = doc(db, "siteSettings", serverId);
    const unsubSettings = onSnapshot(
      settingsDoc,
      (snap) => {
        const d = snap.exists ? snap.data() || {} : {};
        setAnnouncementEnabled(!!d.announcementEnabled);
        setAnnouncementText(typeof d.announcementText === "string" ? d.announcementText : DEFAULTS.announcementText);
        setPeakMatchKey(typeof d.peakMatchKey === "string" ? d.peakMatchKey : DEFAULTS.peakMatchKey);
      },
      (e) => {
        console.error("settings error:", e);
      }
    );

    // ====== المماليك ======
    const unsubK = onSnapshot(
      query(collection(db, "kingdoms"), where("serverId", "==", serverId)),
      (snap) => setKingdoms(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );

    // ====== الجولات (مفهرسة) ======
    const unsubR = onSnapshot(
      query(
        collection(db, "rounds"),
        where("serverId", "==", serverId),
        orderBy("roundNumber", "asc")
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setRounds(list);
        if (!selectedRound && list.length) {
          const current = list.find((r) => r.status === "open") || list[list.length - 1];
          setSelectedRound(current.id);
        }
      }
    );

    // ====== المباريات ======
    const unsubM = onSnapshot(
      query(collection(db, "matches"), where("serverId", "==", serverId)),
      (snap) => setMatches(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );

    return () => {
      unsubSettings();
      unsubK();
      unsubR();
      unsubM();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverId]);

  const saveSettings = async () => {
    setBusy(true);
    setMsg("");
    try {
      await setDoc(doc(db, "siteSettings", serverId), {
        announcementEnabled: !!announcementEnabled,
        announcementText: String(announcementText || "").trim(),
        peakMatchKey: String(peakMatchKey || "").trim(),
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      setMsg("✅ تم حفظ الإعدادات بنجاح");
      setTimeout(() => setMsg(""), 2000);
    } catch (err) {
      setMsg("❌ خطأ: " + err.message);
    } finally {
      setBusy(false);
    }
  };

  const kingdomOf = (id) => kingdoms.find((k) => k.id === id) || null;
  const roundOf = (id) => rounds.find((r) => r.id === id) || null;

  const matchesOfRound = matches
    .filter((m) => m.roundId === selectedRound && m.opponentNumber)
    .map((m) => {
      const k = kingdomOf(m.kingdomId);
      const oppKingdom = kingdoms.find(
        (kk) => String(kk.number) === String(m.opponentNumber)
      );
      return { m, k, oppKingdom };
    })
    .filter((row) => row.k);

  const peakData = (() => {
    if (!peakMatchKey) return null;
    const [rId, kId] = String(peakMatchKey).split("_");
    const m = matches.find((mm) => mm.roundId === rId && mm.kingdomId === kId);
    if (!m) return { found: false, rId, kId };
    const k = kingdomOf(kId);
    const opp = kingdoms.find(
      (kk) => String(kk.number) === String(m.opponentNumber)
    );
    const rule = { label: m.ruleLabel || "", color: m.color || "", points: m.points };
    return { found: true, m, k, opp, rule, r: roundOf(rId) };
  })();

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* ====== اختيار السيرفر ====== */}
      <div className="card p-3 sm:p-4">
        <label className="mb-1 block text-sm text-slate-400">اختر السيرفر لإدارة إعلاناته</label>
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
        {serverId && (
          <p className="mt-2 text-[11px] text-gold/70">
            💡 أنت تقوم الآن بتعديل الإعلانات الخاصة بـ: <b>{servers.find(s => s.id === serverId)?.name}</b>
          </p>
        )}
      </div>

      {/* ====== شريط الإعلان ====== */}
      <div className="card p-3 sm:p-4">
        <div className="flex items-start sm:items-center justify-between gap-3 pb-3 border-b border-white/10 mb-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-2xl leading-none">📢</span>
            <div>
              <h3 className="font-bold text-slate-100">شريط الإعلان العلوي</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                يظهر في أعلى الصفحة الرئيسية لهذا السيرفر فقط
              </p>
            </div>
          </div>

          <label className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-700/60 bg-panel2/50 cursor-pointer transition min-h-[48px]">
            <div className="relative">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={announcementEnabled}
                onChange={(e) => setAnnouncementEnabled(e.target.checked)}
              />
              <div className="w-12 h-6 rounded-full bg-slate-700 peer-checked:bg-gold transition"></div>
              <div className="absolute top-[2px] right-[2px] w-5 h-5 rounded-full bg-[#0d141c] ring-2 ring-white/10 transition peer-checked:translate-x-[-24px] peer-checked:ring-gold/40"></div>
            </div>
            <div className="min-w-[100px]">
              <p className={`text-sm font-bold leading-tight ${announcementEnabled ? "text-gold" : "text-slate-400"}`}>
                {announcementEnabled ? "✅ ظاهر" : "❌ مخفي"}
              </p>
            </div>
          </label>
        </div>

        <div className="space-y-2.5">
          <label className="block text-sm text-slate-400">
            نص الإعلان <span className="text-xs text-slate-600">(يمكنك استخدام الإيموجي مباشرة)</span>
          </label>
          <textarea
            rows={3}
            className="input w-full resize-y"
            placeholder="مثال: 🎉 السيرفر الجديد متاح الآن للجميع! تم فتح جولة رقم 5 بنجاح — شاركنا نتائج حروبكم 🏆"
            value={announcementText}
            onChange={(e) => setAnnouncementText(e.target.value)}
            disabled={!announcementEnabled}
          />
          {announcementEnabled && announcementText.trim() && (
            <div className="relative overflow-hidden rounded-xl border border-gold/40 bg-gradient-to-r from-gold/15 via-gold/10 to-amber-500/15">
              <div className="absolute inset-y-0 right-0 w-1 bg-gradient-to-b from-gold to-amber-500"></div>
              <div className="px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2 sm:gap-3">
                <span className="text-xl sm:text-2xl leading-none">📢</span>
                <p className="text-sm sm:text-[15px] font-bold text-amber-100 leading-relaxed whitespace-pre-wrap break-words">
                  {announcementText.trim()}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ====== قمة الجولة ====== */}
      <div className="card p-3 sm:p-4">
        <div className="flex items-start sm:items-center justify-between gap-3 pb-3 border-b border-white/10 mb-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-2xl leading-none">🏆</span>
            <div>
              <h3 className="font-bold text-slate-100">قمة الجولة (Match of the Round)</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                اختر مواجهة من المباريات المسجلة لتظهر بتصميم مميز بجوار اختيار السيرفر
              </p>
            </div>
          </div>
          {peakMatchKey && (
            <button
              onClick={() => setPeakMatchKey("")}
              className="btn-outline !px-3 !py-2 !text-xs min-h-[40px]"
            >
              🗑️ إزالة الاختيار
            </button>
          )}
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm text-slate-400">أولاً: اختر الجولة</label>
            <select
              className="input w-full sm:max-w-xs"
              value={selectedRound}
              onChange={(e) => setSelectedRound(e.target.value)}
            >
              {rounds.length === 0 && <option value="">لا توجد جولات بعد</option>}
              {rounds.map((r) => (
                <option key={r.id} value={r.id}>
                  الجولة رقم {r.roundNumber}
                  {r.name ? ` — ${r.name}` : ""}
                  {r.status === "open" ? " (مفتوحة الآن)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm text-slate-400">
              ثانياً: اختر المباراة التي ستكون "قمة الجولة"
              <span className="text-xs text-slate-600 mr-1">
                (المباريات المسجلة فقط في الجولة المختارة)
              </span>
            </label>
            {matchesOfRound.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
                📭 لم يتم تسجيل أي مباريات بهذه الجولة بعد.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-1">
                <button
                  onClick={() => setPeakMatchKey("")}
                  className={`text-right p-3 rounded-xl border transition min-h-[64px] ${
                    peakMatchKey === ""
                      ? "border-gold/50 bg-gold/10"
                      : "border-slate-700/60 bg-panel2/40 hover:border-slate-600"
                  }`}
                >
                  <span className="text-slate-400 text-sm">📭 لا توجد قمة الجولة (إخفاء البطاقة)</span>
                </button>
                {matchesOfRound.map(({ m, k, oppKingdom }) => {
                  const key = `${m.roundId}_${m.kingdomId}`;
                  const selected = peakMatchKey === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setPeakMatchKey(key)}
                      className={`text-right p-3 rounded-xl border transition min-h-[64px] ${
                        selected
                          ? "border-gold bg-gold/10 shadow-[0_0_0_1px_rgba(212,175,55,0.35)]"
                          : "border-slate-700/60 bg-panel2/40 hover:border-slate-600 hover:bg-panel2"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center justify-center text-[11px] font-black w-9 h-9 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-gold border border-slate-600/80 shrink-0">
                            #{k.number}
                          </div>
                          <span className="text-sm font-bold text-slate-200 truncate max-w-[90px] sm:max-w-[110px]">
                            {k.name || "مملكة"}
                          </span>
                        </div>
                        <span className="text-gold font-black text-sm shrink-0 px-2">VS</span>
                        <div className="flex items-center gap-2 flex-row-reverse">
                          <div className="flex items-center justify-center text-[11px] font-black w-9 h-9 rounded-full bg-gradient-to-br from-red-900/50 to-slate-900 text-red-200 border border-red-500/30 shrink-0">
                            #{oppKingdom?.number || m.opponentNumber}
                          </div>
                          <span className="text-sm font-bold text-slate-200 truncate max-w-[90px] sm:max-w-[110px] text-left">
                            {oppKingdom?.name || `خصم #${m.opponentNumber}`}
                          </span>
                        </div>
                      </div>
                      {m.ruleId && (
                        <div className="text-[11px] text-slate-400 text-center">
                          النتيجة: {m.ruleLabel || (typeof m.points === "number" ? m.points + " نقطة" : "")}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {peakData && (
            <div className="pt-3 border-t border-white/10">
              <p className="mb-2 text-xs text-slate-500">💡 معاينة البطاقة كما ستظهر في الصفحة الرئيسية:</p>
              <PeakBattleCard
                peak={peakData}
                kingdomOf={kingdomOf}
                roundOf={roundOf}
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        {msg && (
          <p className={`text-sm rounded-lg p-2.5 flex-1 min-w-[200px] ${
            msg.startsWith("✅")
              ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/30"
              : "bg-red-500/10 text-red-300 border border-red-500/30"
          }`}>
            {msg}
          </p>
        )}
        <button
          onClick={saveSettings}
          disabled={busy}
          className="btn-gold !px-6 !py-2.5 min-h-[46px] w-full sm:w-auto"
        >
          {busy ? "💾 جاري الحفظ..." : "💾 حفظ جميع الإعدادات"}
        </button>
      </div>
    </div>
  );
}

function PeakBattleCard({ peak, kingdomOf, roundOf }) {
  if (!peak) return null;

  if (!peak.found) {
    return (
      <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 p-4 text-sm text-amber-200">
        ⚠️ تم اختيار قمة الجولة سابقاً، لكن المباراة لم تعد موجودة أو تم حذفها. اختر مباراة أخرى.
      </div>
    );
  }

  const { m, k, opp, rule, r } = peak;
  const points = typeof m.points === "number" ? m.points : (rule?.points || 0);
  const color = (m.color || rule?.color || "#f59e0b").toString();
  const label = m.ruleLabel || rule?.label || "";

  return (
    <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-slate-900 via-slate-900 to-[#1a1508] shadow-[0_18px_50px_rgba(0,0,0,0.55)]">
      <div className="absolute inset-0 opacity-30 pointer-events-none bg-[radial-gradient(circle_at_top,_rgba(212,175,55,0.18),_transparent_60%)]"></div>
      <div className="absolute -top-14 right-1/2 translate-x-1/2 w-40 h-28 rounded-full bg-gold/10 blur-3xl"></div>

      <div className="relative px-3 sm:px-4 py-2.5 border-b border-slate-800/60 flex items-center justify-between gap-2 bg-gradient-to-r from-gold/10 to-amber-500/5">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="text-base sm:text-lg leading-none">🏆</span>
          <span className="text-xs sm:text-sm font-black tracking-wider text-gold uppercase">
            قمة الجولة
            {r && r.roundNumber ? ` ${r.roundNumber}` : ""}
          </span>
        </div>
        <span className="text-[10px] sm:text-xs text-slate-400 font-bold">
          {k?.serverId ? "" : ""}
          {label && (
            <span
              className="inline-block mr-2 px-2 py-0.5 rounded-full text-[10px] font-bold border text-white/90"
              style={{ backgroundColor: `${color}35`, borderColor: `${color}80`, color }}
            >
              {label}
            </span>
          )}
          {typeof points === "number" && points !== 0 && (
            <span>
              {points > 0 ? "+" : ""}
              {points} نقطة
            </span>
          )}
        </span>
      </div>

      <div className="relative px-3 sm:px-4 py-3 sm:py-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
        <div className="flex flex-col items-center justify-center text-center min-h-[110px]">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-gold/15 blur-xl scale-125"></div>
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 border-2 border-gold/80 flex items-center justify-center text-xl sm:text-2xl font-black text-gold shadow-[0_0_25px_rgba(212,175,55,0.25)]">
              {k?.number || "?"}
            </div>
          </div>
          <div className="mt-2.5 font-black text-slate-100 text-sm sm:text-base truncate max-w-full px-1">
            {k?.name || "المملكة الأولى"}
          </div>
          <div className="mt-0.5 text-[10px] sm:text-[11px] text-slate-500 font-bold">الملكة</div>
        </div>

        <div className="flex flex-col items-center gap-1.5 py-2">
          <div className="relative">
            <div className="absolute inset-0 rounded-2xl bg-gold/20 blur-xl scale-150"></div>
            <div className="relative px-3 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-gradient-to-br from-gold via-amber-400 to-gold text-[#141005] font-black text-base sm:text-xl shadow-[0_6px_20px_rgba(212,175,55,0.35)]">
              VS
            </div>
          </div>
          <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 tracking-widest">— مواجهة —</span>
        </div>

        <div className="flex flex-col items-center justify-center text-center min-h-[110px]">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-red-500/15 blur-xl scale-125"></div>
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-red-950 to-slate-900 border-2 border-red-500/70 flex items-center justify-center text-xl sm:text-2xl font-black text-red-200 shadow-[0_0_25px_rgba(239,68,68,0.2)]">
              {opp?.number || m?.opponentNumber || "?"}
            </div>
          </div>
          <div className="mt-2.5 font-black text-slate-100 text-sm sm:text-base truncate max-w-full px-1">
            {opp?.name || (m?.opponentNumber ? `مملكة #${m.opponentNumber}` : "المملكة الثانية")}
          </div>
          <div className="mt-0.5 text-[10px] sm:text-[11px] text-slate-500 font-bold">الخصم</div>
        </div>
      </div>
    </div>
  );
}
