"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import ServersTab from "@/components/admin/ServersTab";
import KingdomsTab from "@/components/admin/KingdomsTab";
import UsersTab from "@/components/admin/UsersTab";
import RulesTab from "@/components/admin/RulesTab";
import RoundsTab from "@/components/admin/RoundsTab";
import StandingsAdminTab from "@/components/admin/StandingsAdminTab";
import CurrentRoundTab from "@/components/admin/CurrentRoundTab";
import AnnouncementsTab from "@/components/admin/AnnouncementsTab";

const TABS = [
  { id: "current-round", label: "⚔️ الجولة الحالية" },
  { id: "announcements", label: "📢 الإعلانات" },
  { id: "servers", label: "السيرفرات" },
  { id: "kingdoms", label: "الممالك" },
  { id: "users", label: "حسابات المماليك" },
  { id: "rounds", label: "الجولات" },
  { id: "rules", label: "نظام النقاط" },
  { id: "standings", label: "الترتيب والنتائج" },
];

export default function AdminPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState("current-round");
  const [servers, setServers] = useState([]);

  useEffect(() => {
    if (!loading && (!user || profile?.role !== "admin")) {
      router.push("/login");
    }
  }, [loading, user, profile, router]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "servers"), (snap) =>
      setServers(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    return () => unsub();
  }, []);

  if (loading || !user || profile?.role !== "admin") {
    return <p className="text-slate-500">جاري التحقق من الصلاحيات...</p>;
  }

  return (
    <div className="space-y-4 px-3 sm:px-4">
      <h1 className="font-display text-xl sm:text-2xl font-bold text-gold">
        لوحة تحكم الأدمن
      </h1>

      <div className="flex flex-row flex-nowrap gap-1.5 sm:gap-2 overflow-x-auto overflow-y-hidden pb-2 border-b border-slate-800 -mx-3 px-3 sm:-mx-0 sm:px-0 horizontal-scroll-fade">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-shrink-0 whitespace-nowrap rounded-lg px-2.5 sm:px-4 py-2.5 sm:py-2 text-[13px] sm:text-sm font-bold transition min-h-[48px] ${
              tab === t.id
                ? "bg-gold text-ink"
                : "bg-panel2 text-slate-300 hover:text-gold"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "current-round" && <CurrentRoundTab servers={servers} />}
      {tab === "announcements" && <AnnouncementsTab servers={servers} />}
      {tab === "servers" && <ServersTab />}
      {tab === "kingdoms" && <KingdomsTab servers={servers} />}
      {tab === "users" && <UsersTab servers={servers} />}
      {tab === "rounds" && <RoundsTab servers={servers} />}
      {tab === "rules" && <RulesTab servers={servers} />}
      {tab === "standings" && <StandingsAdminTab servers={servers} />}
    </div>
  );
}
