import React, { useState } from "react";
import { api } from "@/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Coffee, Plus, X } from "lucide-react";
import { format } from "date-fns";

const QUICK_OPTIONS = [0, 5, 10, 15, 20, 30];

export default function BreakTimeSettings({ settings }) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const current = settings.break_minutes ?? 0;
  const fixedBreaks = settings.fixed_breaks || [];

  // Fixed break form
  const [breakDate, setBreakDate] = useState("");
  const [breakStart, setBreakStart] = useState("12:00");
  const [breakEnd, setBreakEnd] = useState("13:00");
  const [breakLabel, setBreakLabel] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const save = async (val) => {
    setSaving(true);
    await api.entities.UserSettings.update(settings.id, { break_minutes: val });
    qc.invalidateQueries({ queryKey: ["settings"] });
    setSaving(false);
  };

  const saveFixed = async (list) => {
    await api.entities.UserSettings.update(settings.id, { fixed_breaks: list });
    qc.invalidateQueries({ queryKey: ["settings"] });
  };

  const addFixed = async (e) => {
    e.preventDefault();
    if (!breakStart || !breakEnd) return;
    await saveFixed([...fixedBreaks, {
      date: breakDate || null,
      start: breakStart,
      end: breakEnd,
      label: breakLabel || "הפסקה",
    }]);
    setBreakDate("");
    setBreakStart("12:00");
    setBreakEnd("13:00");
    setBreakLabel("");
    setShowAdd(false);
  };

  return (
    <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex items-center gap-2">
        <Coffee className="w-4 h-4 text-orange-500" />
        <div>
          <h3 className="font-bold font-heading">הפסקות</h3>
          <p className="text-xs text-muted-foreground">הגדרת הפסקות קבועות ואוטומטיות</p>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Auto break between tasks */}
        <div>
          <p className="text-sm font-semibold mb-2">הפסקה אוטומטית בין משימות</p>
          <div className="flex gap-2 flex-wrap">
            {QUICK_OPTIONS.map((opt) => (
              <button key={opt} onClick={() => save(opt)} disabled={saving}
                className={`rounded-xl px-4 py-2 text-sm font-semibold border-2 transition-all ${
                  current === opt ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:border-primary/50"
                }`}>
                {opt === 0 ? "ללא" : `${opt} ד'`}
              </button>
            ))}
          </div>
          {current > 0 && (
            <p className="text-xs text-muted-foreground mt-2">☕ {current} דקות יתווספו אוטומטית בין כל שתי משימות</p>
          )}
        </div>

        {/* Fixed breaks */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold">הפסקות קבועות בלוז</p>
            <Button size="sm" variant="outline" className="rounded-xl h-7 text-xs" onClick={() => setShowAdd(v => !v)}>
              <Plus className="w-3 h-3 ml-1" /> הוספת הפסקה
            </Button>
          </div>

          {showAdd && (
            <form onSubmit={addFixed} className="rounded-xl border border-border p-3 space-y-2 mb-3 bg-secondary/20">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-muted-foreground">משעה</label>
                  <Input type="time" value={breakStart} onChange={(e) => setBreakStart(e.target.value)} className="h-9" required />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground">עד שעה</label>
                  <Input type="time" value={breakEnd} onChange={(e) => setBreakEnd(e.target.value)} className="h-9" required />
                </div>
              </div>
              <Input placeholder="תיאור (אופציונלי, לדוג': צהריים)" value={breakLabel}
                onChange={(e) => setBreakLabel(e.target.value)} className="h-9 rounded-xl" />
              <div>
                <label className="text-[10px] text-muted-foreground">תאריך ספציפי (אופציונלי — ריק = כל יום)</label>
                <Input type="date" value={breakDate} onChange={(e) => setBreakDate(e.target.value)} className="h-9 rounded-xl" />
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" className="flex-1 rounded-xl">שמירת ההפסקה</Button>
                <Button type="button" size="sm" variant="outline" className="rounded-xl" onClick={() => setShowAdd(false)}>ביטול</Button>
              </div>
            </form>
          )}

          {fixedBreaks.length === 0 && !showAdd && (
            <p className="text-xs text-muted-foreground">אין הפסקות קבועות</p>
          )}
          <div className="space-y-2">
            {fixedBreaks.map((b, i) => (
              <div key={i} className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-xl px-3 py-2">
                <Coffee className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <div className="flex-1 text-sm">
                  <span className="font-medium">{b.label}</span>
                  <span className="text-muted-foreground mr-2">{b.start}–{b.end}</span>
                  {b.date && <span className="text-xs text-muted-foreground">({format(new Date(b.date), "d/M")})</span>}
                  {!b.date && <span className="text-xs text-orange-600">(כל יום)</span>}
                </div>
                <button onClick={() => saveFixed(fixedBreaks.filter((_, j) => j !== i))}
                  className="text-muted-foreground hover:text-destructive">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}