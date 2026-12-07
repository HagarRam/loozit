import React, { useState } from "react";
import { api } from "@/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_DAY_HOURS, WORKER_DAY_HOURS, DAY_NAMES, DEFAULT_CATEGORIES, WORKER_CATEGORIES } from "@/lib/colors";
import { Loader2, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const WORKER_HOURS_DISPLAY = [
  { name: "ראשון", emoji: "💼", start: "08:00", end: "17:00", active: true },
  { name: "שני", emoji: "💼", start: "08:00", end: "17:00", active: true },
  { name: "שלישי", emoji: "💼", start: "08:00", end: "17:00", active: true },
  { name: "רביעי", emoji: "💼", start: "08:00", end: "17:00", active: true },
  { name: "חמישי", emoji: "💼", start: "08:00", end: "17:00", active: true },
  { name: "שישי", emoji: "🌟", start: "08:00", end: "14:00", active: false },
  { name: "שבת", emoji: "🌸", start: "08:00", end: "14:00", active: false },
];

const STUDENT_HOURS_DISPLAY = [
  { name: "ראשון", emoji: "📚", start: "08:00", end: "22:00", active: true },
  { name: "שני", emoji: "📚", start: "08:00", end: "22:00", active: true },
  { name: "שלישי", emoji: "📚", start: "08:00", end: "22:00", active: true },
  { name: "רביעי", emoji: "📚", start: "08:00", end: "22:00", active: true },
  { name: "חמישי", emoji: "📚", start: "08:00", end: "22:00", active: true },
  { name: "שישי", emoji: "🌟", start: "09:00", end: "18:00", active: true },
  { name: "שבת", emoji: "🌸", start: "09:00", end: "18:00", active: false },
];

export default function OnboardingSetup({ profileType, settingsId, onDone }) {
  const qc = useQueryClient();
  const isWorker = profileType === "worker";
  const [step, setStep] = useState("welcome"); // welcome | hours
  const [hours, setHours] = useState(
    isWorker ? WORKER_HOURS_DISPLAY.map(d => ({ ...d })) : STUDENT_HOURS_DISPLAY.map(d => ({ ...d }))
  );
  const [saving, setSaving] = useState(false);

  const updateHour = (idx, field, value) => {
    setHours(prev => prev.map((h, i) => i === idx ? { ...h, [field]: value } : h));
  };

  const save = async () => {
    setSaving(true);
    const dayHoursObj = {};
    hours.forEach((h, i) => {
      dayHoursObj[i] = { active: h.active, start: h.start, end: h.end };
    });
    await api.entities.UserSettings.update(settingsId, {
      profile_type: profileType,
      day_hours: dayHoursObj,
    });
    const cats = isWorker ? WORKER_CATEGORIES : DEFAULT_CATEGORIES;
    const existing = await api.entities.Category.list();
    if (existing.filter(c => c.profile_type === profileType).length === 0) {
      await api.entities.Category.bulkCreate(cats);
    }
    qc.invalidateQueries({ queryKey: ["settings"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
    setSaving(false);
    onDone();
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-8" dir="rtl">
      <AnimatePresence mode="wait">
        {step === "welcome" ? (
          <motion.div key="welcome" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}
            className="w-full max-w-md text-center">
            <img src="/logo.png"
              alt="Loozit" className="w-32 h-32 mx-auto mb-6 rounded-3xl object-contain shadow-lg" />
            <h1 className="text-4xl font-bold font-heading mb-3">ברוכים הבאים ל-Loozit! 🎉</h1>
            <p className="text-muted-foreground text-lg mb-2">המערכת שתסדר לך את החיים</p>
            <p className="text-muted-foreground text-sm mb-8">
              {isWorker
                ? "💼 נגדיר את שעות העבודה שלך כדי שהמשימות ישובצו בדיוק בזמן הנכון"
                : "🎓 נגדיר את שעות הלמידה שלך כדי שהמשימות ישובצו בדיוק בזמן הנכון"}
            </p>
            <div className="flex flex-col gap-3 items-center">
              <Button onClick={() => setStep("hours")} className="h-12 px-8 text-base font-bold rounded-2xl shadow-lg">
                🚀 בואו נתחיל! <ChevronRight className="w-5 h-5 mr-1" />
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="hours" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}
            className="w-full max-w-lg">
            <div className="text-center mb-6">
              <div className="text-4xl mb-2">📅</div>
              <h1 className="text-2xl font-bold font-heading">הגדרת שעות פעילות בימים</h1>
              <p className="text-muted-foreground text-sm mt-1">האפליקציה תתזמן משימות רק בזמן הפנוי שלך</p>
            </div>

            <div className="space-y-3 mb-6 max-h-[55vh] overflow-y-auto pr-1">
              {hours.map((day, idx) => (
                <div key={idx} className={`rounded-2xl border p-4 transition-colors ${day.active ? "border-primary/30 bg-primary/5" : "border-border bg-secondary/30"}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="font-bold flex items-center gap-2">
                      <span>{day.emoji}</span> {day.name}
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => updateHour(idx, "active", true)}
                        className={`text-xs px-3 py-1.5 rounded-lg font-semibold border-2 transition-all ${day.active ? "border-primary bg-primary text-white" : "border-border text-foreground"}`}>
                        {isWorker ? "💼 יום עבודה" : "📚 יום לימוד"}
                      </button>
                      <button onClick={() => updateHour(idx, "active", false)}
                        className={`text-xs px-3 py-1.5 rounded-lg font-semibold border-2 transition-all ${!day.active ? "border-primary bg-primary text-white" : "border-border text-foreground"}`}>
                        חופשי
                      </button>
                    </div>
                  </div>
                  {day.active && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-muted-foreground mb-1 block">התחלה</label>
                        <Input type="time" value={day.start} onChange={(e) => updateHour(idx, "start", e.target.value)} className="h-10" />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground mb-1 block">סיום</label>
                        <Input type="time" value={day.end} onChange={(e) => updateHour(idx, "end", e.target.value)} className="h-10" />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-3 flex-wrap">
              <Button onClick={save} disabled={saving} className="flex-1 h-12 font-bold text-base">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "💾 שמירה והמשך →"}
              </Button>
              <Button variant="outline" onClick={onDone} className="h-12 px-5">
                דלג
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}