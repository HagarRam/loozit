import React, { useState, useEffect } from "react";
import { format } from "date-fns";
import { api } from "@/api/client";
import { useTasks, useCategories, useSettings } from "@/hooks/useAppData";
import { buildSchedule, minToTime } from "@/lib/scheduler";
import { getColor, formatMinutes, DAY_NAMES } from "@/lib/colors";
import { Lock, Clock, ClipboardList, AlertTriangle } from "lucide-react";
import OnboardingSetup from "@/components/OnboardingSetup";
import TourGuide from "@/components/TourGuide";
import NotificationPermissionBanner from "@/components/NotificationPermissionBanner";
import PendingInvitesBanner from "@/components/tasks/PendingInvitesBanner";
import { g } from "@/lib/gender";

export default function Home() {
  const { data: tasks } = useTasks();
  const { data: settings } = useSettings();
  const { data: categories } = useCategories(settings?.profile_type);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showTourAfterOnboarding, setShowTourAfterOnboarding] = useState(false);
  const [profileType, setProfileType] = useState("student");
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    api.auth.me().then(u => setUserId(u?.id || null)).catch(() => {});
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("new_user") === "1") {
      const pt = urlParams.get("profile_type") || localStorage.getItem("loozit_profile_type") || "student";
      setProfileType(pt);
      // Don't clean URL yet — wait for settings to load
    }
  }, []);

  useEffect(() => {
    if (!settings?.id) return;
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("new_user") === "1") {
      const pt = urlParams.get("profile_type") || localStorage.getItem("loozit_profile_type") || "student";
      setProfileType(pt);
      setShowOnboarding(true);
      window.history.replaceState({}, "", "/");
    }
  }, [settings?.id]);

  const safeTasks = (tasks || []).filter(t => t && t.id && t.title);
  const catById = Object.fromEntries((categories || []).map((c) => [c.id, c]));
  const { blocks } = buildSchedule(safeTasks, settings, 1);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayBlocks = blocks
    .filter((b) => b.date.toDateString() === now.toDateString())
    .filter((b) => b.type !== "task" || b.task)
    .sort((a, b) => a.startMin - b.startMin);

  if (showOnboarding && settings?.id) {
    return <OnboardingSetup profileType={profileType} settingsId={settings.id} onDone={() => {
      setShowOnboarding(false);
      setShowTourAfterOnboarding(true);
    }} />;
  }

  const current = todayBlocks.find((b) => b.startMin <= nowMin && b.endMin > nowMin);
  const pendingCount = safeTasks.filter((t) => t.status !== "done").length;
  const dow = now.getDay();
  const dh = settings?.day_hours?.[dow] || settings?.day_hours?.[String(dow)];
  const totalEst = safeTasks.filter((t) => t.status !== "done").reduce((s, t) => s + (t.estimated_minutes || 0), 0);

  // Check overload: tasks with today's deadline that are pending
  const todayDeadlines = safeTasks.filter(t =>
    t.status !== "done" && t.deadline === format(now, "yyyy-MM-dd")
  );
  const taskBlocks = todayBlocks.filter(b => b.type === "task");
  const isOverloaded = todayDeadlines.length > 0 &&
    taskBlocks.length > 0 &&
    totalEst > ((dh?.active ? (parseInt(dh.end) - parseInt(dh.start)) * 60 : 480));

  return (
    <div className="space-y-5">
      <TourGuide open={showTourAfterOnboarding} onClose={() => setShowTourAfterOnboarding(false)} userId={userId} profileType={profileType} />
      <NotificationPermissionBanner />
      <PendingInvitesBanner />

      {/* Overload warning */}
      {isOverloaded && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl px-4 py-3 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <span className="font-bold text-amber-800">יש לך יותר מדי משימות להיום!</span>
            <p className="text-amber-700 mt-0.5">
              {todayDeadlines.length} משימות עם דד-ליין היום — כדאי לשנות עדיפויות או להאריך דד-ליינים.
            </p>
          </div>
        </div>
      )}

      {/* Hero card */}
      <div className="bg-primary text-primary-foreground rounded-3xl p-6 shadow-lg">
        <div className="flex gap-2 flex-wrap text-xs mb-5">
          <span className="bg-white/15 rounded-full px-3 py-1">{settings?.profile_type === "worker" ? "💼" : "🎓"} יום {DAY_NAMES[dow]}</span>
          {dh?.active && <span className="bg-white/15 rounded-full px-3 py-1">🕐 {dh.start}–{dh.end}</span>}
          <span className="bg-white/15 rounded-full px-3 py-1">📋 {pendingCount} משימות</span>
          <span className="bg-white/15 rounded-full px-3 py-1">⏱ {formatMinutes(totalEst)}</span>
        </div>
        <div className="text-sm opacity-80">⚡ עכשיו</div>
        {current ? (
          <>
            <div className="text-3xl font-bold font-heading mt-1 flex items-center gap-2">
              {(current.type === "constraint" || current.type === "timetable") ? <><Lock className="w-6 h-6" /> {current.constraint?.name || "אילוץ"}</> : <>{catById[current.task?.category_id]?.emoji} {current.task?.title}</>}
            </div>
            <div className="opacity-80 mt-1">{minToTime(current.startMin)} – {minToTime(current.endMin)}</div>
          </>
        ) : (
          <div className="text-3xl font-bold font-heading mt-1">זמן פנוי 🌿</div>
        )}
      </div>

      {/* Today plan */}
      <div className="bg-card rounded-3xl border border-border p-5 shadow-sm">
        <h2 className="font-bold font-heading text-lg mb-4">תוכנית היום · {format(now, "d/M")}</h2>
        {todayBlocks.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <ClipboardList className="w-10 h-10 mx-auto mb-2 opacity-40" />
            אין משימות מתוזמנות להיום. {g("הוסיפי", "הוסף")} משימה חדשה!
          </div>
        ) : (
          <div className="space-y-2">
            {todayBlocks.map((b, i) => {
              const isNow = b.startMin <= nowMin && b.endMin > nowMin;
              const cat = b.type === "task" ? catById[b.task.category_id] : null;
              const c = getColor((b.type === "constraint" || b.type === "timetable") ? b.constraint?.color || "yellow" : cat?.color);
              return (
                <div key={i} className={`flex items-center gap-3 rounded-xl p-3 border ${isNow ? "border-primary bg-primary/5" : "border-border"}`}>
                  <div className="text-sm font-mono text-muted-foreground w-12 text-center shrink-0">
                    <div className={isNow ? "text-primary font-bold" : ""}>{minToTime(b.startMin)}</div>
                    <div className="text-xs opacity-60">{minToTime(b.endMin)}</div>
                  </div>
                  <div className={`w-1 self-stretch rounded-full ${c.dot}`} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold flex items-center gap-1.5">
                      {(b.type === "constraint" || b.type === "timetable") ? <><Lock className="w-3.5 h-3.5 text-muted-foreground" /> {b.constraint?.name || "אילוץ"}</> : <>{cat?.emoji} {b.task?.title}</>}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      {b.type === "constraint" ? "אילוץ" : cat?.name}
                      <Clock className="w-3 h-3 mr-1" /> {formatMinutes(b.endMin - b.startMin)}
                    </div>
                  </div>
                  {isNow && <span className="text-xs font-bold text-primary">עכשיו</span>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}