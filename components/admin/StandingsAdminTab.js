"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DEFAULT_RULES } from "@/lib/pointsRules";
import StandingsTable from "@/components/StandingsTable";

export default function StandingsAdminTab({ servers }) {
  const [serverId, setServerId] = useState("");
  const [kingdoms, setKingdoms] = useState([]);
  const [rounds, setRounds] = useState([]);
  const [matches, setMatches] = useState([]);
  const [rules, setRules] = useState(DEFAULT_RULES);

  const [kingdomId, setKingdomId] = useState("");
  const [roundId, setRoundId] = useState("");
  const [opponentNumber, setOpponentNumber] = useState("");
  const [ruleId, setRuleId] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadErr, setLoadErr] = useState("");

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

  const { matchesByKingdomAndRound, totals } = useMemo(() => {
    const ruleMap = Object.fromEntries(rules.map((r) => [r.id, r]));
    const byKR = {};
    const totalsMap = {};
    for (const k of kingdoms) totalsMap[k.id] = 0;
    for (const m of matches) {
      const rule = ruleMap[m.ruleId];
      if (!byKR[m.kingdomId]) byKR[m.kingdomId] = {};
      byKR[m.kingdomId][m.roundId] = {
        opponentNumber: m.opponentNumber,
        points: typeof m.points === "number" ? m.points : rule?.points ?? 0,
        color: rule?.color || "#888",
        label: rule?.label || "",
      };
      totalsMap[m.kingdomId] =
        (totalsMap[m.kingdomId] || 0) +
        (typeof m.points === "number" ? m.points : rule?.points ?? 0);
    }
    return { matchesByKingdomAndRound: byKR, totals: totalsMap };
  }, [matches, kingdoms, rules]);

  const server = servers.find((s) => s.id === serverId);

  const saveMatch = async (e) => {
    e.preventDefault();
    setMsg("");
    if (!kingdomId || !roundId || !opponentNumber || !ruleId) {
      setMsg("يرجى ملء جميع الحقول (المملكة، الجولة، رقم الخصم، والنتيجة)");
      return;
    }
    const rule = rules.find((r) => r.id === ruleId);
    const id = `${roundId}_${kingdomId}`;
    setBusy(true);
    try {
      await setDoc(doc(db, "matches", id), {
        serverId,
        roundId,
        kingdomId,
        opponentNumber: opponentNumber.trim(),
        ruleId,
        points: rule?.points ?? 0,
        updatedAt: new Date().toISOString(),
        submittedBy: "admin",
      });
      setMsg("تم حفظ النتيجة ✅");
      setOpponentNumber("");
    } catch (err) {
      console.error("saveMatch error:", err);
      setMsg("خطأ أثناء الحفظ: " + (err.message || err.code || "خطأ غير معروف"));
    } finally {
      setBusy(false);
    }
  };

  const deleteMatch = async (roundIdVal, kingdomIdVal) => {
    if (!confirm("حذف هذه النتيجة؟")) return;
    setMsg("");
    try {
      await deleteDoc(doc(db, "matches", `${roundIdVal}_${kingdomIdVal}`));
      setMsg("تم حذف النتيجة بنجاح ✅");
    } catch (err) {
      console.error("deleteMatch error:", err);
      setMsg("خطأ أثناء الحذف");
    }
  };

  return (
    <div className="space-y-4">
      {loadErr && (
        <div className="card border border-amber-600/40 bg-amber-500/10 p-3 text-sm text-amber-300">
          {loadErr}
        </div>
      )}
      <div className="card p-4">
        <label className="mb-1 block text-sm text-slate-400">السيرفر</label>
        <select
          className="input max-w-xs"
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

      <form onSubmit={saveMatch} className="card grid gap-2 p-4 sm:grid-cols-2">
        <select
          className="input"
          value={kingdomId}
          onChange={(e) => setKingdomId(e.target.value)}
        >
          <option value="">اختر المملكة</option>
          {kingdoms.map((k) => (
            <option key={k.id} value={k.id}>
              {k.number} {k.name ? `- ${k.name}` : ""}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={roundId}
          onChange={(e) => setRoundId(e.target.value)}
        >
          <option value="">اختر الجولة</option>
          {rounds.map((r) => (
            <option key={r.id} value={r.id}>
              الجولة {r.roundNumber} {r.name ? `- ${r.name}` : ""}
            </option>
          ))}
        </select>
        <input
          className="input"
          placeholder="رقم مملكة الخصم"
          value={opponentNumber}
          onChange={(e) => setOpponentNumber(e.target.value)}
        />
        <select
          className="input"
          value={ruleId}
          onChange={(e) => setRuleId(e.target.value)}
        >
          <option value="">اختر نتيجة الحرب</option>
          {rules.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label} ({r.points})
            </option>
          ))}
        </select>
        <button disabled={busy} className="btn-gold sm:col-span-2">
          {busy ? "جاري الحفظ..." : "حفظ / تعديل النتيجة (يدويًا)"}
        </button>
        {msg && <p className={`text-sm sm:col-span-2 ${msg.includes("خطأ") ? "text-red-400" : "text-green-400"}`}>{msg}</p>}
      </form>

      <StandingsTable
        server={server}
        kingdoms={kingdoms}
        rounds={rounds}
        matchesByKingdomAndRound={matchesByKingdomAndRound}
        totals={totals}
      />

      <div className="card p-4">
        <h3 className="mb-2 font-bold text-slate-300">حذف نتيجة معينة</h3>
        <div className="space-y-1">
          {matches.map((m) => {
            const k = kingdoms.find((x) => x.id === m.kingdomId);
            const r = rounds.find((x) => x.id === m.roundId);
            return (
              <div
                key={m.id}
                className="flex items-center justify-between border-b border-slate-800 py-1 text-sm"
              >
                <span>
                  {k?.number} vs {m.opponentNumber} — الجولة {r?.roundNumber}
                </span>
                <button
                  onClick={() => deleteMatch(m.roundId, m.kingdomId)}
                  className="text-red-400 hover:underline"
                >
                  حذف
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
