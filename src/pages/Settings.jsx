import React, { useState } from "react";
import { useSettings, useCategories } from "@/hooks/useAppData";
import DayHoursSettings from "@/components/settings/DayHoursSettings";
import ConstraintsSettings from "@/components/settings/ConstraintsSettings";
import CategoriesSettings from "@/components/settings/CategoriesSettings";
import ScheduleImportSettings from "@/components/settings/ScheduleImportSettings";
import BlockedDaysSettings from "@/components/settings/BlockedDaysSettings";
import BreakTimeSettings from "@/components/settings/BreakTimeSettings";
import TimetableVisualGrid from "@/components/settings/TimetableVisualGrid";
import { ChevronDown, CalendarDays, List } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { setGender } from "@/lib/gender";
import { DEFAULT_CATEGORIES, WORKER_CATEGORIES } from "@/lib/colors";

// פרטים אישיים: לשון פנייה וסוג משתמש
function PersonalSettings({ settings }) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const save = async (patch) => {
    setSaving(true);
    if (patch.gender) setGender(patch.gender);
    await api.entities.UserSettings.update(settings.id, patch);
    // מעבר בין סטודנט/ית לעובד/ת: יוצרים את קטגוריות ברירת המחדל אם עוד אין
    if (patch.profile_type) {
      const existing = await api.entities.Category.list();
      if (!existing.some((c) => c.profile_type === patch.profile_type)) {
        await api.entities.Category.bulkCreate(patch.profile_type === "worker" ? WORKER_CATEGORIES : DEFAULT_CATEGORIES);
      }
    }
    await qc.invalidateQueries({ queryKey: ["settings"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
    setSaving(false);
  };
  const opt = (active) =>
    `rounded-xl border-2 py-2.5 text-sm font-semibold transition-all ${active ? "border-primary bg-primary/5 text-primary" : "border-border"}`;
  const fem = (settings.gender || "female") === "female";
  return (
    <div className={`space-y-4 ${saving ? "opacity-60 pointer-events-none" : ""}`}>
      <div className="space-y-2">
        <p className="text-sm font-medium">איך לפנות אלייך?</p>
        <div className="grid grid-cols-2 gap-2 max-w-xs">
          <button className={opt(fem)} onClick={() => save({ gender: "female" })}>את 👩</button>
          <button className={opt(!fem)} onClick={() => save({ gender: "male" })}>אתה 👨</button>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">סוג משתמש</p>
        <div className="grid grid-cols-2 gap-2 max-w-xs">
          <button className={opt(settings.profile_type !== "worker")} onClick={() => save({ profile_type: "student" })}>
            🎓 {fem ? "סטודנטית" : "סטודנט"}
          </button>
          <button className={opt(settings.profile_type === "worker")} onClick={() => save({ profile_type: "worker" })}>
            💼 {fem ? "עובדת" : "עובד"}
          </button>
        </div>
      </div>
    </div>
  );
}

function TimetableSection({ settings }) {
  const [view, setView] = useState("visual"); // "visual" | "import"
  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-xl overflow-hidden border border-border w-fit">
        <button
          onClick={() => setView("visual")}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors ${view === "visual" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
          <CalendarDays className="w-3.5 h-3.5" /> מערכת ויזואלית
        </button>
        <button
          onClick={() => setView("import")}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors ${view === "import" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
          <List className="w-3.5 h-3.5" /> ייבוא / רשימה
        </button>
      </div>
      {view === "visual"
        ? <TimetableVisualGrid settings={settings} type="timetable" />
        : <ScheduleImportSettings settings={settings} />
      }
    </div>
  );
}

function Section({ title, icon, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-4 text-right font-bold font-heading gap-2"
        style={{ WebkitTapHighlightColor: "transparent" }}
      >
        <span className="flex items-center gap-2 text-base">{icon} {title}</span>
        <ChevronDown
          className="w-5 h-5 text-muted-foreground shrink-0 transition-transform duration-200"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </button>
      {open && (
        <div className="px-5 pb-5">
          {children}
        </div>
      )}
    </div>
  );
}

export default function Settings() {
  const { data: settings, isLoading } = useSettings();
  const { data: categories } = useCategories(settings?.profile_type);

  if (isLoading || !settings) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" /></div>;
  }

  const isWorker = settings.profile_type === "worker";

  return (
    <div className="space-y-3 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold font-heading">⚙️ הגדרות</h2>

      <Section title="פרטים אישיים" icon="👤">
        <PersonalSettings settings={settings} />
      </Section>

      {!isWorker && (
        <Section title="מערכת שעות" icon="📅">
          <TimetableSection settings={settings} />
        </Section>
      )}

      <Section title="שעות פעילות בימים" icon="🕐">
        <DayHoursSettings settings={settings} />
      </Section>

      <Section title="ימים חסומים" icon="🚫">
        <BlockedDaysSettings settings={settings} />
      </Section>

      <Section title="הפסקות" icon="☕">
        <BreakTimeSettings settings={settings} />
      </Section>

      <Section title="אילוצים קבועים" icon="🔒">
        <ConstraintsSettings settings={settings} />
      </Section>

      <Section title="קטגוריות" icon="🏷️">
        <CategoriesSettings categories={categories} />
      </Section>
    </div>
  );
}