import React, { useState } from "react";
import { api } from "@/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, X, CheckCircle2, CalendarDays, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { DAY_NAMES, getColor, COLOR_KEYS } from "@/lib/colors";

const DEFAULT_SLOT = () => ({ day: 0, name: "", start_time: "08:00", end_time: "09:00", color: "blue" });

export default function ScheduleImportSettings({ settings }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [slots, setSlots] = useState([DEFAULT_SLOT()]);
  const [saved, setSaved] = useState(false);

  const existing = settings?.timetable || [];

  const addSlot = () => setSlots(prev => [...prev, DEFAULT_SLOT()]);
  const removeSlot = (i) => setSlots(prev => prev.filter((_, j) => j !== i));
  const updateSlot = (i, field, val) =>
    setSlots(prev => prev.map((s, j) => j === i ? { ...s, [field]: field === "day" ? Number(val) : val } : s));

  const handleSave = async () => {
    const valid = slots.filter(s => s.name.trim());
    if (!valid.length) return;
    // Save to timetable field — separate from constraints
    const merged = [...existing, ...valid.map(s => ({ ...s, day: Number(s.day) }))];
    await api.entities.UserSettings.update(settings.id, { timetable: merged });
    qc.invalidateQueries({ queryKey: ["settings"] });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      setSlots([DEFAULT_SLOT()]);
    }, 1800);
  };

  const handleDeleteEntry = async (idx) => {
    const updated = existing.filter((_, i) => i !== idx);
    await api.entities.UserSettings.update(settings.id, { timetable: updated });
    qc.invalidateQueries({ queryKey: ["settings"] });
  };

  return (
    <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full px-5 py-4 flex items-center justify-between hover:bg-accent/10 transition-colors"
      >
        <div className="text-right">
          <h3 className="font-bold font-heading flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-white" /> מערכת שעות
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            שיעורים / פגישות קבועות — {existing.length > 0 ? `${existing.length} שיעורים שמורים` : "לא הוגדרו עדיין"}
          </p>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-border pt-4">

          {/* Existing timetable entries */}
          {existing.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-muted-foreground">שיעורים שמורים</div>
              {existing.map((entry, idx) => {
                const c = getColor(entry.color || "blue");
                return (
                  <div key={idx} className={`flex items-center gap-2 rounded-xl border ${c.border} ${c.bg} px-3 py-2`}>
                    <div className={`w-2 h-2 rounded-full shrink-0 ${c.dot}`} />
                    <span className="text-sm font-medium flex-1">{entry.name}</span>
                    <span className="text-xs text-muted-foreground">{DAY_NAMES[entry.day]}</span>
                    <span className="text-xs text-muted-foreground">{entry.start_time}–{entry.end_time}</span>
                    <button onClick={() => handleDeleteEntry(idx)} className="text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add new slots */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-muted-foreground">הוספת שיעורים חדשים</div>

            {slots.map((slot, i) => {
              const c = getColor(slot.color);
              return (
                <div key={i} className={`rounded-xl border ${c.border} ${c.bg} px-3 py-3 space-y-2`}>
                  <div className="flex gap-2 items-center">
                    <Input
                      className="flex-1 h-8 text-sm bg-background/60"
                      placeholder="שם השיעור (לדוג' אנגלית)"
                      value={slot.name}
                      onChange={e => updateSlot(i, "name", e.target.value)}
                    />
                    <button onClick={() => removeSlot(i)} className="text-muted-foreground hover:text-destructive shrink-0">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 items-center">
                    <select
                      value={slot.day}
                      onChange={e => updateSlot(i, "day", e.target.value)}
                      className="h-8 rounded-md border border-input bg-background/60 px-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring min-w-[80px]"
                    >
                      {DAY_NAMES.map((n, d) => <option key={d} value={d}>{n}</option>)}
                    </select>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <span>מ-</span>
                      <Input type="time" value={slot.start_time} onChange={e => updateSlot(i, "start_time", e.target.value)}
                        className="h-8 text-sm bg-background/60 [color-scheme:dark] w-[100px]" />
                      <span>עד</span>
                      <Input type="time" value={slot.end_time} onChange={e => updateSlot(i, "end_time", e.target.value)}
                        className="h-8 text-sm bg-background/60 [color-scheme:dark] w-[100px]" />
                    </div>
                    <div className="flex gap-1 flex-wrap">
                      {COLOR_KEYS.map(k => (
                        <button key={k} type="button" onClick={() => updateSlot(i, "color", k)}
                          className={`w-4 h-4 rounded-full ${getColor(k).dot} ${slot.color === k ? "ring-2 ring-offset-1 ring-primary" : ""}`} />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

            <button
              onClick={addSlot}
              className="w-full border-2 border-dashed border-border rounded-xl py-2.5 text-sm text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> הוספת שורה
            </button>
          </div>

          <div className="flex gap-2 pt-1">
            {saved ? (
              <div className="flex-1 flex items-center justify-center gap-2 text-green-400 py-2">
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-semibold text-sm">נשמר! השיעורים נוספו למערכת השעות</span>
              </div>
            ) : (
              <>
                <Button onClick={handleSave} className="flex-1 rounded-xl gap-1.5">
                  <CalendarDays className="w-4 h-4" /> שמירת מערכת השעות
                </Button>
                <Button variant="outline" onClick={() => setOpen(false)} className="rounded-xl">סגירה</Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}