"use client";

import { textColorFor } from "@/lib/pointsRules";

/**
 * props:
 *  - rules: [{ id, label, points, color }]
 */
export default function PointsRulesTable({ rules }) {
  if (!rules || !rules.length) {
    return (
      <section className="card p-4 sm:p-5">
        <h2 className="font-display text-lg sm:text-xl font-bold text-gold mb-3">
          📖 نظام النقاط
        </h2>
        <p className="text-sm text-slate-500">لا توجد قواعد نقاط معروضة حالياً.</p>
      </section>
    );
  }

  return (
    <section className="card border border-gold/20 p-0 overflow-hidden">
      <header className="p-4 sm:p-5 bg-gradient-to-b from-gold/10 to-transparent border-b border-white/10">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-gold">
          📖 نظام النقاط
        </h2>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-black/30 text-slate-200">
              <th className="px-4 sm:px-5 py-3 text-center font-bold border-b border-white/10">
                عدد النقاط
              </th>
              <th className="px-4 sm:px-5 py-3 text-right font-bold border-b border-white/10">
                النتيجة
              </th>
              <th className="px-4 sm:px-5 py-3 text-center font-bold border-b border-white/10 w-28">
                اللون
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rules.map((r) => {
              const hex = r.color || "#334155";
              const txt = textColorFor(hex);
              return (
                <tr key={r.id} className="hover:bg-white/5 transition-colors">
                  <td className="px-4 sm:px-5 py-3 text-center">
                    <span
                      className="inline-flex items-center justify-center min-w-[3.5rem] h-9 rounded-md border font-black text-xs sm:text-sm"
                      style={{
                        backgroundColor: hex + "22",
                        borderColor: hex + "66",
                        color: txt,
                      }}
                    >
                      {r.points > 0 ? "+" : ""}
                      {r.points}
                    </span>
                  </td>
                  <td className="px-4 sm:px-5 py-3 text-right font-bold text-slate-100">
                    {r.label}
                  </td>
                  <td className="px-4 sm:px-5 py-3">
                    <div className="flex items-center justify-center gap-2">
                      <span
                        className="inline-block w-9 h-9 rounded-md border border-white/20 shadow-inner"
                        style={{ backgroundColor: hex }}
                        title={r.color || "—"}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
