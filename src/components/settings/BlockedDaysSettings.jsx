import React, { useState } from "react";
import { api } from "@/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X, Plus, Ban } from "lucide-react";
import { format } from "date-fns";

export default function BlockedDaysSettings({ settings }) {
  const qc = useQueryClient();
  const blockedDays = settings.blocked_days || [];
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");

  const save = async (list) => {
    await api.entities.UserSettings.update(settings.id, { blocked_days: list });
    qc.invalidateQueries({ queryKey: ["settings"] });
  };

  const add = async (e) => {
    e.preventDefault();
    if (!startDate) return;
    const end = endDate || startDate;
    const newDates = [];
    const cur = new Date(startDate);
    const last = new Date(end);
    while (cur <= last) {
      const dateStr = cur.toISOString().split("T")[0];
      if (!blockedDays.find(d => d.date === dateStr)) {
        newDates.push({ date: dateStr, reason });
      }
      cur.setDate(cur.getDate() + 1);
    }
    await save([...blockedDays, ...newDates]);
    setStartDate("");
    setEndDate("");
    setReason("");
  };

  const sorted = [...blockedDays].sort((a, b) => a.date.localeCompare(b.date));

  // Group consecutive dates with same reason
  const groups = [];
  sorted.forEach((d) => {
    const last = groups[groups.length - 1];
    if (last && last.reason === d.reason) {
      const prevDate = new Date(last.dates[last.dates.length - 1]);
      prevDate.setDate(prevDate.getDate() + 1);
      if (prevDate.toISOString().split("T")[0] === d.date) {
        last.dates.push(d.date);
        return;
      }
    }
    groups.push({ dates: [d.date], reason: d.reason });
  });

  return (
    <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex items-center gap-2">
        <Ban className="w-4 h-4 text-destructive" />
        <div>
          <h3 className="font-bold font-heading">ימים חסומים</h3>
          <p className="text-xs text-muted-foreground">חגים, חופשות, ימי מחלה — לא יתוזמנו משימות</p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        <form onSubmit={add} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">תאריך התחלה</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required
                className="rounded-xl w-full h-9 border border-input bg-transparent px-3 py-1 text-sm text-white shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring [color-scheme:dark] cursor-pointer" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">תאריך סיום</label>
              <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)}
                className="rounded-xl w-full h-9 border border-input bg-transparent px-3 py-1 text-sm text-white shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring [color-scheme:dark] cursor-pointer" />
            </div>
          </div>
          <div className="flex gap-2">
            <Input placeholder="סיבה (אופציונלי)" value={reason} onChange={(e) => setReason(e.target.value)} className="flex-1 rounded-xl" />
            <Button type="submit" className="rounded-xl shrink-0 bg-destructive hover:bg-destructive/90">
              <Plus className="w-4 h-4 ml-1" /> הוספה
            </Button>
          </div>
        </form>

        <div className="space-y-2">
          {groups.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-3">אין ימים חסומים</p>
          )}
          {groups.map((g, i) => {
            const label = g.dates.length === 1
              ? format(new Date(g.dates[0]), "d/M/yyyy")
              : `${format(new Date(g.dates[0]), "d/M")} – ${format(new Date(g.dates[g.dates.length - 1]), "d/M/yyyy")} (${g.dates.length} ימים)`;
            return (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2">
                <Ban className="w-3.5 h-3.5 text-destructive shrink-0" />
                <span className="font-semibold text-sm">{label}</span>
                {g.reason && <span className="text-sm text-muted-foreground flex-1">{g.reason}</span>}
                <button onClick={() => save(blockedDays.filter(d => !g.dates.includes(d.date)))}
                  className="text-muted-foreground hover:text-destructive">
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}