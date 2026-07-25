"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, doc, onSnapshot, query, where, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import StandingsTable from "@/components/StandingsTable";
import CurrentRoundDisplay from "@/components/CurrentRoundDisplay";
import PointsRulesTable from "@/components/PointsRulesTable";
import { DEFAULT_RULES } from "@/lib/pointsRules";

export default function HomePage() {
  const [servers, setServers] = useState([]);
  const [serverId, setServerId] = useState("");
  const [kingdoms, setKingdoms] = useState([]);
  const [rounds, setRounds] = useState([]);
  const [matches, setMatches] = useState([]);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [loadErr, setLoadErr] = useState("");

  const [announcement, setAnnouncement] = useState({ enabled: false, text: "" });
  const [peakMatchKey, setPeakMatchKey] = useState("");

  const handleErr = (prefix, err) => {
    console.error(prefix, err);
    const m = String(err.message || err.code || "");
    if (m.toLowerCase().includes("index")) {
      const urlMatch = m.match(/(https?:\/\/[^\s]+)/);
      setLoadErr(
        <span className="block">
          ⚠️ يلزم إنشاء فهرس Firestore مركب لكي تعمل الاستعلامات:{" "}
          {urlMatch ? (
            <a
              className="underline text-gold hover:opacity-80"
              href={urlMatch[1]}
              target="_blank"
              rel="noopener noreferrer"
            >
              اضغط هنا لإنشاء الفهرس مباشرة
            </a>
          ) : (
            "افتح الكونسول لرابط إنشاء الفهرس"
          )}
          {" — "}ثم أعد تحميل الصفحة بعد ثوانٍ من انتهاء الإنشاء.
        </span>
      );
    } else {
      setLoadErr(prefix + ": " + m);
    }
  };

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "servers"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setServers(list);
        setLoadErr("");
        if (!serverId && list.length) setServerId(list[0].id);
      },
      (e) => handleErr("خطأ في جلب السيرفرات", e)
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!serverId) return;
    setLoadErr("");

    const unsubS = onSnapshot(
      doc(db, "siteSettings", serverId),
      (snap) => {
        const d = snap.exists ? snap.data() || {} : {};
        setAnnouncement({
          enabled: !!d.announcementEnabled,
          text: typeof d.announcementText === "string" ? d.announcementText : "",
        });
        setPeakMatchKey(typeof d.peakMatchKey === "string" ? d.peakMatchKey : "");
      },
      (e) => console.warn("siteSettings fetch error (ignored):", e)
    );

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
        if (!snap.empty) {
          setRules(snap.docs[0].data().rules || DEFAULT_RULES);
        } else {
          setRules(DEFAULT_RULES);
        }
      },
      (e) => handleErr("خطأ في جلب قواعد النقاط", e)
    );
    return () => {
      unsubS();
      unsubK();
      unsubR();
      unsubM();
      unsubP();
    };
  }, [serverId]);

  const { matchesByKingdomAndRound, totals } = useMemo(() => {
    const ruleMap = Object.fromEntries(rules.map((r) => [r.id, r]));
    const byKR = {};
    const totalsMap = {};
    for (const k of kingdoms) totalsMap[k.id] = 0;

    for (const m of matches) {
      const rule = ruleMap[m.ruleId];
      if (!byKR[m.kingdomId]) byKR[m.kingdomId] = {};
      const points = typeof m.points === "number" ? m.points : rule?.points ?? 0;
      byKR[m.kingdomId][m.roundId] = {
        opponentNumber: m.opponentNumber,
        points,
        color: rule?.color || "#888",
        label: rule?.label || m.ruleLabel || "",
      };
      totalsMap[m.kingdomId] = (totalsMap[m.kingdomId] || 0) + points;
    }
    return { matchesByKingdomAndRound: byKR, totals: totalsMap };
  }, [matches, kingdoms, rules]);

  const peakData = useMemo(() => {
    if (!peakMatchKey) return null;
    const parts = String(peakMatchKey).split("_");
    if (parts.length < 2) return null;
    const rId = parts[0];
    const kId = parts.slice(1).join("_");
    const m = matches.find((mm) => mm.roundId === rId && mm.kingdomId === kId);
    if (!m) return { found: false, rId, kId };
    const k = kingdoms.find((kk) => kk.id === kId) || null;
    const opp = kingdoms.find(
      (kk) => String(kk.number) === String(m.opponentNumber)
    ) || null;
    const r = rounds.find((rr) => rr.id === rId) || null;
    return { found: true, m, k, opp, r };
  }, [peakMatchKey, matches, kingdoms, rounds]);

  const server = servers.find((s) => s.id === serverId);

  return (
    <div className="space-y-4 sm:space-y-6 px-3 sm:px-4">
      <header className="sr-only">
        <h1>جدول ترتيب الممالك — ترتيب ونقاط حروب الممالك بين السيرفرات</h1>
        <p>
          تابع الترتيب العام، نتائج الجولات، وقواعد النقاط لكل سيرفر وإقليم
          بشكل مباشر.
        </p>
      </header>

      {loadErr && (
        <div className="card border border-amber-600/40 bg-amber-500/10 p-3 sm:p-4 text-sm text-amber-300">
          {loadErr}
        </div>
      )}

      {announcement.enabled && announcement.text.trim() && (
        <div className="relative overflow-hidden rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/20 via-gold/10 to-amber-500/20 shadow-[0_10px_40px_rgba(212,175,55,0.12)]">
          <div className="absolute inset-y-0 right-0 w-1.5 bg-gradient-to-b from-gold via-amber-300 to-gold"></div>
          <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-amber-400 via-gold to-amber-400"></div>
          <div className="absolute top-0 right-0 w-56 h-28 rounded-full bg-gold/10 blur-3xl pointer-events-none"></div>
          <div className="px-3 sm:px-5 py-2.5 sm:py-3.5 flex items-start sm:items-center gap-2 sm:gap-3 relative">
            <div className="shrink-0 w-9 h-9 rounded-full bg-gradient-to-br from-gold to-amber-400 flex items-center justify-center shadow-[0_0_20px_rgba(212,175,55,0.3)]">
              <span className="text-lg leading-none text-[#141005]">📢</span>
            </div>
            <p className="flex-1 text-sm sm:text-[15px] font-bold text-amber-50 leading-relaxed whitespace-pre-wrap break-words pt-0.5">
              {announcement.text.trim()}
            </p>
          </div>
        </div>
      )}

      <section aria-label="اختيار السيرفر وقمة الجولة" className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-3 sm:gap-4">
        <div className="card p-3 sm:p-4">
          <label className="mb-2 block text-sm text-slate-400" htmlFor="server-select">
            اختر السيرفر
          </label>
          <select
            id="server-select"
            className="input w-full sm:max-w-xs"
            value={serverId}
            onChange={(e) => setServerId(e.target.value)}
          >
            {servers.length === 0 && <option value="">لا توجد سيرفرات بعد</option>}
            {servers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {server && (
            <div className="mt-3 pt-3 border-t border-white/10 space-y-1">
              <p className="text-sm text-slate-300">
                <span className="text-slate-500 text-xs ml-1">اسم السيرفر:</span>
                <b className="text-gold">{server.name}</b>
              </p>
              <p className="text-xs text-slate-500">
                👑 المماليك المسجلة: <span className="text-slate-300 font-bold">{kingdoms.length}</span>
                <span className="mx-2">·</span>
                🏟️ الجولات: <span className="text-slate-300 font-bold">{rounds.length}</span>
                <span className="mx-2">·</span>
                ⚔️ المواجهات: <span className="text-slate-300 font-bold">{matches.length}</span>
              </p>
            </div>
          )}
        </div>

        {peakData && peakData.found && peakData.k && (
          <PeakBattleCard peak={peakData} />
        )}
      </section>

      {serverId ? (
        <>
          <StandingsTable
            server={server}
            kingdoms={kingdoms}
            rounds={rounds}
            matchesByKingdomAndRound={matchesByKingdomAndRound}
            totals={totals}
          />
          <CurrentRoundDisplay
            server={server}
            kingdoms={kingdoms}
            rounds={rounds}
            matches={matches}
            rules={rules}
          />
          <PointsRulesTable rules={rules} />
        </>
      ) : (
        <p className="text-slate-500 px-2">
          لم يتم إضافة أي سيرفر بعد. يمكن للأدمن إضافته من لوحة التحكم.
        </p>
      )}
    </div>
  );
}

function PeakBattleCard({ peak }) {
  if (!peak || !peak.found) return null;
  const { m, k, opp, r } = peak;
  const points = typeof m.points === "number" ? m.points : 0;
  const color = (m.color || "#f59e0b").toString();
  const label = m.ruleLabel || "";

  return (
    <article className="card p-0 overflow-hidden relative">
      <div className="absolute inset-0 opacity-30 pointer-events-none bg-[radial-gradient(circle_at_top_right,_rgba(212,175,55,0.18),_transparent_55%)]"></div>

      <div className="relative px-3 sm:px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-gradient-to-l from-gold/10 via-transparent to-transparent">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="text-base sm:text-lg leading-none">🏆</span>
          <div>
            <h2 className="text-[11px] sm:text-xs font-black tracking-widest text-gold uppercase">
              قمة الجولة {r?.roundNumber ? r.roundNumber : ""}
            </h2>
            {r?.name && (
              <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{r.name}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          {label && (
            <span
              className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border"
              style={{ backgroundColor: `${color}25`, borderColor: `${color}60`, color }}
            >
              {label}
            </span>
          )}
          {typeof points === "number" && points !== 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800/80 text-gold border border-gold/30">
              {points > 0 ? "+" : ""}
              {points} نقطة
            </span>
          )}
        </div>
      </div>

      <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 px-2 sm:px-3 py-3 sm:py-4">
        <div className="flex flex-col items-center justify-center text-center min-h-[100px]">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-gold/15 blur-xl scale-110"></div>
            <div className="relative w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 border-2 border-gold/80 flex items-center justify-center text-lg sm:text-2xl font-black text-gold shadow-[0_0_22px_rgba(212,175,55,0.22)]">
              {k?.number || "?"}
            </div>
          </div>
          <div className="mt-2 font-black text-slate-100 text-[13px] sm:text-sm truncate max-w-[100%] px-1">
            {k?.name || "المملكة الأولى"}
          </div>
          <div className="mt-0.5 text-[10px] sm:text-[11px] text-slate-500 font-bold tracking-wider">
            👑 الملكة
          </div>
        </div>

        <div className="flex flex-col items-center gap-1.5 py-1">
          <div className="relative">
            <div className="absolute inset-0 rounded-2xl bg-gold/15 blur-xl scale-150"></div>
            <div className="relative px-2.5 sm:px-4 py-1.5 rounded-2xl bg-gradient-to-br from-gold via-amber-400 to-gold text-[#141005] font-black text-sm sm:text-xl shadow-[0_6px_18px_rgba(212,175,55,0.32)]">
              VS
            </div>
          </div>
          <span className="text-[10px] font-bold text-slate-500 tracking-[0.18em]">— مـواجهـة —</span>
        </div>

        <div className="flex flex-col items-center justify-center text-center min-h-[100px]">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-red-500/15 blur-xl scale-110"></div>
            <div className="relative w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-red-950 to-slate-900 border-2 border-red-500/70 flex items-center justify-center text-lg sm:text-2xl font-black text-red-200 shadow-[0_0_20px_rgba(239,68,68,0.18)]">
              {opp?.number || m?.opponentNumber || "?"}
            </div>
          </div>
          <div className="mt-2 font-black text-slate-100 text-[13px] sm:text-sm truncate max-w-[100%] px-1">
            {opp?.name || (m?.opponentNumber ? `مملكة #${m.opponentNumber}` : "المملكة الثانية")}
          </div>
          <div className="mt-0.5 text-[10px] sm:text-[11px] text-slate-500 font-bold tracking-wider">
            ⚔️ الخصم
          </div>
        </div>
      </div>
    </article>
  );
}
