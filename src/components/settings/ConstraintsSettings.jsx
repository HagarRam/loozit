import React, { useState } from "react";
import { api } from "@/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X, Plus, Lock } from "lucide-react";
import { DAY_NAMES, COLOR_KEYS, getColor } from "@/lib/colors";
import { g } from "@/lib/gender";

export default function ConstraintsSettings({ settings }) {
  const qc = useQueryClient();
  const constraints = settings.constraints || [];
  const [form, setForm] = useState({ name: "", day: "0", start_time: "08:00", end_time: "09:00", color: "yellow" });

  const save = async (list) => {
    await api.entities.UserSettings.update(settings.id, { constraints: list });
    qc.invalidateQueries({ queryKey: ["settings"] });
  };

  const add = async (e) => {
    e.preventDefault();
    if (!form.name) return;
    await save([...constraints, { ...form, day: Number(form.day) }]);
    setForm({ ...form, name: "" });
  };

  return (
    <div className="bg-card rounded-3xl border border-border p-5 shadow-sm">
      <h3 className="font-bold font-heading mb-1">🔒 אילוצים קבועים</h3>
      <p className="text-sm text-muted-foreground mb-4">{g("זמנים קבועים בשבוע שבהם את לא זמינה", "זמנים קבועים בשבוע שבהם אתה לא זמין")} (אימון, חוג, עבודה...)</p>

      <form onSubmit={add} className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-3">
        <Input placeholder="שם האילוץ" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="col-span-2 md:col-span-1" />
        <Select value={form.day} onValueChange={(v) => setForm({ ...form, day: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {DAY_NAMES.map((n, i) => <SelectItem key={i} value={String(i)}>יום {n}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
        <Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
        <Button type="submit" className="rounded-xl"><Plus className="w-4 h-4 ml-1" /> הוספה</Button>
      </form>

      <div className="flex gap-2 mb-4">
        {COLOR_KEYS.map((k) => (
          <button key={k} type="button" onClick={() => setForm({ ...form, color: k })}
            className={`w-6 h-6 rounded-full ${getColor(k).dot} ${form.color === k ? "ring-2 ring-offset-2 ring-primary" : ""}`} />
        ))}
      </div>

      <div className="space-y-2">
        {constraints.map((c, i) => {
          const col = getColor(c.color);
          return (
            <div key={i} className={`flex items-center gap-3 rounded-xl border ${col.border} ${col.bg} px-3 py-2`}>
              <Lock className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="font-medium flex-1">{c.name}</span>
              <span className="text-sm text-muted-foreground">יום {DAY_NAMES[c.day]} · {c.start_time}–{c.end_time}</span>
              <button onClick={() => save(constraints.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive">
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
        {constraints.length === 0 && <p className="text-sm text-muted-foreground text-center py-2">אין אילוצים עדיין</p>}
      </div>
    </div>
  );
}