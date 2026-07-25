"use client";

import { useMemo } from "react";
import { textColorFor } from "@/lib/pointsRules";

const PENDING_RULE = {
  id: "pending_result",
  label: "⏳ لم تسجل بعد",
  points: 0,
  color: "#64748b",
};

/**
 * props:
 * - server: { id, name }
 * - kingdoms: [{ id, number, name }]
 * - rounds: [{ id, roundNumber, name, status, openAt, closeAt }]
 * - matches: [{ roundId, kingdomId, opponentNumber, ruleId, points, submittedBy, createdAt }]
 * - rules: [{ id, label, points, color }]
 */
export default function CurrentRoundDisplay({
  server,
  kingdoms,
  rounds,
  matches,
  rules,
}) {
  // اختيار آخر جولة تم إنشائها تلقائياً (الأكبر برقم الجولة) — نفس منطق الأدمن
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

  const rulesExtended = useMemo(() => [PENDING_RULE, ...rules], [rules]);

  const pairings = useMemo(() => {
    const matchMap = {};
    if (currentRound) {
      for (const m of matches) {
        if (m.roundId === currentRound.id) matchMap[m.kingdomId] = m;
      }
    }
    const numberToKingdom = new Map(
      kingdoms.map((k) => [String(k.number), k])
    );
    const ruleMap = Object.fromEntries(rulesExtended.map((r) => [r.id, r]));

    const seen = new Set();
    const list = [];

    // المرور على كل مملكة لها خصم مسجل
    for (const k of kingdoms) {
      if (seen.has(k.id)) continue;
      const m = matchMap[k.id];
      if (!m) continue; // لا تظهر المملكة التي ليس لها خصم

      const oppNum = String(m.opponentNumber);
      const opp = numberToKingdom.get(oppNum);
      const ruleA = ruleMap[m.ruleId];

      if (opp && !seen.has(opp.id)) {
        // زوج داخلي — بطاقة واحدة لكلا الطرفين
        seen.add(k.id);
        seen.add(opp.id);
        const matchB = matchMap[opp.id];
        const ruleB = matchB ? ruleMap[matchB.ruleId] : null;
        list.push({
          key: `pair-${k.id}-${opp.id}`,
          kA: k,
          kB: opp,
          matchA: m,
          matchB: matchB,
          ruleA,
          ruleB,
          externalOppNum: null,
        });
      } else if (opp) {
        // سبق وتم إدراج هذا الزوج من الطرف الآخر
        seen.add(k.id);
        continue;
      } else {
        // خصم خارج الإقليم — بطاقة بها المملكة + رقم الخصم الخارجي
        seen.add(k.id);
        list.push({
          key: `ext-${k.id}`,
          kA: k,
          kB: null,
          matchA: m,
          matchB: null,
          ruleA,
          ruleB: null,
          externalOppNum: oppNum,
        });
      }
    }

    return list;
  }, [currentRound, matches, kingdoms, rulesExtended]);

  if (!currentRound) return null;

  const roundStatusBadge = (() => {
    if (roundIsOpenNow)
      return {
        label: "مفتوحة الآن للتسجيل",
        cls: "bg-emerald-500/15 border border-emerald-400/40 text-emerald-300",
      };
    if (currentRound.status === "closed")
      return {
        label: "جولة مغلقة",
        cls: "bg-slate-500/15 border border-slate-400/40 text-slate-300",
      };
    return {
      label: "مجدولة (لم تفتح بعد)",
      cls: "bg-amber-500/15 border border-amber-400/40 text-amber-300",
    };
  })();

  return (
    <section className="space-y-4">
      <div className="card border-2 border-gold/40 bg-gradient-to-b from-gold/10 to-transparent p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-gold">
              ⚔️ الجولة الحالية
            </h2>
            <p className="text-sm sm:text-base text-slate-300 mt-1">
              <span className="text-gold2 font-bold">
                الجولة {currentRound.roundNumber}
                {currentRound.name ? ` - ${currentRound.name}` : ""}
              </span>
              {currentRound.closeAt && (
                <span className="mr-2 text-slate-400">
                  | {roundIsOpenNow ? "آخر موعد للتسجيل:" : "موعد الإغلاق:"}{" "}
                  <span className="text-slate-200">
                    {new Date(currentRound.closeAt).toLocaleString("ar-EG")}
                  </span>
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold border ${roundStatusBadge.cls}`}>
              {roundStatusBadge.label}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/15 border border-gold/40 text-gold2 px-3 py-1 font-bold">
              عدد المواجهات: <span className="text-gold">{pairings.length}</span>
            </span>
          </div>
        </div>
      </div>

      {pairings.length === 0 ? (
        <div className="card p-6 text-center text-slate-500">
          لم يتم تحديد مواجهات الجولة بعد من قبل المشرف.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {pairings.map((p) => (
            <PairingCard key={p.key} p={p} />
          ))}
        </div>
      )}
    </section>
  );
}

function PairingCard({ p }) {
  if (p.kB) {
    return (
      <div className="card p-3 sm:p-4">
        <div className="grid grid-cols-[1fr_auto_1fr] gap-2 sm:gap-3 items-center">
          <MiniKingdom
            kingdom={p.kA}
            match={p.matchA}
            rule={p.ruleA}
            align="right"
          />
          <div className="flex flex-col items-center gap-1 px-1">
            <span className="font-black text-xl sm:text-2xl md:text-3xl text-gold tracking-widest">
              VS
            </span>
          </div>
          <MiniKingdom
            kingdom={p.kB}
            match={p.matchB}
            rule={p.ruleB}
            align="left"
          />
        </div>
      </div>
    );
  }
  return (
    <div className="card p-3 sm:p-4">
      <div className="grid grid-cols-[1fr_auto_1fr] gap-2 sm:gap-3 items-center">
        <MiniKingdom
          kingdom={p.kA}
          match={p.matchA}
          rule={p.ruleA}
          align="right"
        />
        <div className="flex flex-col items-center gap-1 px-1">
          <span className="font-black text-xl sm:text-2xl md:text-3xl text-gold tracking-widest">
            VS
          </span>
        </div>
        <div className="flex items-center justify-start">
          <div className="flex flex-col items-start gap-1 opacity-90">
            <span className="inline-flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-gold/10 border-2 border-gold/40 text-gold font-black text-sm sm:text-base">
              {p.externalOppNum}
            </span>
            <span className="text-[11px] sm:text-xs text-slate-400">خارج الإقليم</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniKingdom({ kingdom, match, rule, align = "center", ghost }) {
  const ruleColor = rule?.color;
  const points = match
    ? typeof match.points === "number"
      ? match.points
      : rule?.points ?? 0
    : null;
  const textColor =
    points === null
      ? "text-slate-500"
      : points > 0
      ? "text-emerald-300"
      : points < 0
      ? "text-red-300"
      : "text-slate-400";
  const alignClass =
    align === "left"
      ? "items-start text-left"
      : align === "right"
      ? "items-end text-right"
      : "items-center text-center";
  return (
    <div
      className={`flex flex-col gap-1 sm:gap-1.5 ${alignClass} ${ghost ? "opacity-55" : ""}`}
    >
      <div
        className={`flex items-center gap-1.5 sm:gap-2 ${
          align === "left" ? "flex-row" : align === "right" ? "flex-row-reverse" : ""
        }`}
      >
        <span className="inline-flex h-10 w-10 sm:h-12 sm:w-12 md:h-14 md:w-14 items-center justify-center rounded-full bg-gold/15 border-2 border-gold/40 text-gold font-black text-base sm:text-xl md:text-2xl shadow-[0_0_12px_rgba(234,179,8,0.18)]">
          {kingdom?.number ?? "—"}
        </span>
        <div className="min-w-0 max-w-[110px] sm:max-w-none">
          <p className="font-bold text-slate-100 leading-tight truncate text-sm sm:text-base">
            {kingdom?.name ? kingdom.name : ""}
          </p>
          {rule && (
            <p className={`text-[11px] sm:text-xs font-bold leading-tight ${textColor}`}>
              {rule.label}
            </p>
          )}
        </div>
      </div>
      {rule && (
        <div
          className={`inline-flex items-center gap-1 rounded-full px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] md:text-xs font-black border border-current/20 ${textColor}`}
          style={ruleColor ? { backgroundColor: ruleColor + "22" } : {}}
        >
          {points > 0 ? "+" : ""}
          {points} نقطة
        </div>
      )}
    </div>
  );
}
