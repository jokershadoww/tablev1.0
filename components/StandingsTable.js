"use client";

import { textColorFor } from "@/lib/pointsRules";

function MatchCell({ kingdom, cell, mirrored = false }) {
  const { opponentNumber, points, color, label } = cell;
  const text = textColorFor(color);

  const leftNumber = mirrored ? opponentNumber : kingdom.number;
  const rightNumber = mirrored ? kingdom.number : opponentNumber;

  const ptsBadge =
    points === 0
      ? "bg-black/30 border border-white/10"
      : points > 0
      ? "bg-emerald-400/20 border border-emerald-300/40 text-emerald-100"
      : "bg-red-400/20 border border-red-300/40 text-red-100";

  const sign = points > 0 ? "+" : points < 0 ? "" : "";

  return (
    <div
      className="relative mx-auto flex w-full min-w-[88px] sm:min-w-[115px] max-w-[110px] sm:max-w-[140px] items-stretch overflow-hidden rounded-lg border border-white/10 shadow-inner"
      style={{
        backgroundColor: mirrored ? "rgba(30,41,59,0.55)" : color,
        filter: mirrored ? "saturate(0.85)" : undefined,
      }}
      title={mirrored ? `${label} — مسجلة من الجهة الأخرى` : label}
    >
      <div
        className="flex flex-1 flex-col items-center justify-center py-1 px-0.5 sm:py-1.5 sm:px-1"
        style={{ color: mirrored ? "#cbd5e1" : text }}
      >
        <span className="text-[8px] sm:text-[9px] opacity-70 leading-none mb-0.5 hidden sm:block">أنت</span>
        <span className="font-extrabold text-[11px] sm:text-sm leading-tight">{leftNumber}</span>
      </div>

      <div
        className="relative flex items-center justify-center px-0.5 sm:px-1"
        style={{
          backgroundColor: mirrored ? "rgba(15,23,42,0.55)" : "rgba(0,0,0,0.20)",
          color: mirrored ? "#cbd5e1" : text,
        }}
      >
        <div className="flex flex-col items-center leading-none">
          <span className="text-[7px] sm:text-[9px] font-bold tracking-wider opacity-90">VS</span>
          <div className="mt-0.5 sm:mt-1 h-[2px] w-2 sm:w-3 rounded-full opacity-60" style={{ backgroundColor: mirrored ? "#94a3b8" : text }} />
        </div>
      </div>

      <div
        className="flex flex-1 flex-col items-center justify-center py-1 px-0.5 sm:py-1.5 sm:px-1"
        style={{ color: mirrored ? "#cbd5e1" : text }}
      >
        <span className="text-[8px] sm:text-[9px] opacity-70 leading-none mb-0.5 hidden sm:block">الخصم</span>
        <span className="font-extrabold text-[11px] sm:text-sm leading-tight">{rightNumber}</span>
      </div>

      <div
        className={`absolute top-0 right-0 rounded-bl-md px-0.5 sm:px-1 py-[1px] text-[8px] sm:text-[9px] font-black leading-none ${ptsBadge}`}
        title={label}
      >
        {sign}{points}
      </div>
    </div>
  );
}

/**
 * props:
 * - server: { id, name }
 * - kingdoms: [{ id, number, name }]
 * - rounds: [{ id, roundNumber, name }] مرتبة تصاعديًا برقم الجولة
 * - matchesByKingdomAndRound: { [kingdomId]: { [roundId]: { opponentNumber, points, color, label } } }
 * - totals: { [kingdomId]: number }
 */
export default function StandingsTable({
  server,
  kingdoms,
  rounds,
  matchesByKingdomAndRound,
  totals,
}) {
  const sorted = [...kingdoms].sort(
    (a, b) => (totals[b.id] ?? 0) - (totals[a.id] ?? 0)
  );

  const rankLabels = [
    "الأول",
    "الثاني",
    "الثالث",
    "الرابع",
    "الخامس",
    "السادس",
    "السابع",
    "الثامن",
    "التاسع",
    "العاشر",
  ];

  const rankBadge = (idx) => {
    if (idx === 0)
      return "bg-gradient-to-br from-yellow-300 to-amber-500 text-black shadow-[0_0_10px_rgba(250,204,21,0.4)]";
    if (idx === 1)
      return "bg-gradient-to-br from-slate-200 to-slate-400 text-black shadow-[0_0_10px_rgba(148,163,184,0.35)]";
    if (idx === 2)
      return "bg-gradient-to-br from-orange-400 to-amber-700 text-white shadow-[0_0_10px_rgba(234,88,12,0.35)]";
    return "bg-panel2 text-slate-300 border border-slate-700";
  };

  const numStr = (n) => String(n ?? "").trim();
  const numberToKingdom = new Map(
    kingdoms.map((k) => [numStr(k.number), k])
  );

  const mirroredByRoundAndKingdomId = buildMirrored(
    matchesByKingdomAndRound,
    numberToKingdom,
    numStr
  );

  function getCellFor(k, r) {
    const own = matchesByKingdomAndRound?.[k.id]?.[r.id];
    if (own) return { cell: own, mirrored: false };
    const mir = mirroredByRoundAndKingdomId[r.id]?.[k.id];
    if (mir) return { cell: mir, mirrored: true };
    return null;
  }

  return (
    <div className="card horizontal-scroll-fade overflow-hidden p-2 sm:p-3 -mx-3 sm:-mx-0">
      <div className="mb-3 flex items-center justify-between px-2">
        <h2 className="font-display text-base sm:text-lg font-bold text-gold">
          جدول ترتيب ممالك {server?.name || ""}
        </h2>
      </div>
      <div className="overflow-x-auto -mx-2 sm:-mx-3 px-2 sm:px-3 pb-2">
        <table className="standings w-full min-w-[620px] sm:min-w-[900px] border-collapse text-center text-xs sm:text-sm">
          <thead>
            <tr className="bg-panel2 text-gold">
              <th className="p-1.5 sm:p-3 whitespace-nowrap">الترتيب</th>
              <th className="p-1.5 sm:p-3 whitespace-nowrap">المملكة</th>
              <th className="p-1.5 sm:p-3 whitespace-nowrap">النقاط</th>
              {rounds.map((r) => (
                <th key={r.id} className="p-1.5 sm:p-3 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 rounded-md bg-black/25 px-1.5 sm:px-2 py-1 text-[9px] sm:text-xs font-bold">
                    🏆 {r.name || `الجولة ${r.roundNumber}`}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((k, idx) => (
              <tr
                key={k.id}
                className="bg-panel/60 transition hover:bg-panel/90"
              >
                <td className="p-1.5 sm:p-3">
                  <span
                    className={`inline-flex min-w-[42px] sm:min-w-[68px] items-center justify-center rounded-full px-1.5 sm:px-3 py-1 text-[9px] sm:text-xs font-black tracking-wide ${rankBadge(idx)}`}
                  >
                    {rankLabels[idx] || `#${idx + 1}`}
                  </span>
                </td>
                <td className="p-1.5 sm:p-3 font-bold text-slate-200">
                  <span className="inline-flex items-center justify-center">
                    <span className="inline-flex h-7 w-7 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-gold/15 border border-gold/30 text-gold text-[11px] sm:text-lg font-black shadow-[0_0_12px_rgba(234,179,8,0.18)]">
                      {k.number}
                    </span>
                  </span>
                </td>
                <td className="p-1.5 sm:p-3">
                  <span className="inline-flex min-w-[38px] sm:min-w-[54px] items-center justify-center rounded-xl bg-gold/15 border border-gold/30 px-1.5 sm:px-2 py-1 font-extrabold text-sm sm:text-lg text-gold2">
                    {totals[k.id] ?? 0}
                  </span>
                </td>
                {rounds.map((r) => {
                  const info = getCellFor(k, r);
                  if (!info) {
                    return (
                      <td key={r.id} className="p-1 sm:p-2">
                        <span className="text-slate-600 text-[9px] sm:text-xs whitespace-nowrap">لم تُلعب</span>
                      </td>
                    );
                  }
                  return (
                    <td key={r.id} className="p-0.5 sm:p-2 align-middle">
                      <MatchCell
                        kingdom={k}
                        cell={info.cell}
                        mirrored={info.mirrored}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={3 + rounds.length} className="p-4 text-slate-500">
                  لا توجد ممالك مضافة لهذا السيرفر بعد
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function buildMirrored(matchesByKingdomAndRound, numberToKingdomId, numStr) {
  const map = {};
  if (!matchesByKingdomAndRound) return map;

  for (const srcKingdomId of Object.keys(matchesByKingdomAndRound)) {
    const perRound = matchesByKingdomAndRound[srcKingdomId] || {};
    for (const roundId of Object.keys(perRound)) {
      const cell = perRound[roundId];
      if (!cell) continue;
      const oppKey = numStr(cell.opponentNumber);
      const opp = numberToKingdomId.get(oppKey);
      if (!opp) continue;
      if (!map[roundId]) map[roundId] = {};
      if (map[roundId][opp.id]) continue;
      if (!matchesByKingdomAndRound[opp.id]?.[roundId]) {
        map[roundId][opp.id] = { ...cell, __mirrored: true };
      }
    }
  }
  return map;
}
