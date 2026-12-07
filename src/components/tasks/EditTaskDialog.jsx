import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Pencil } from "lucide-react";
import { useTaskMutations, useCategories, useSettings } from "@/hooks/useAppData";
import { URGENCY } from "@/lib/colors";

function DurationInput({ value, onChange }) {
  const days = Math.floor(value / 1440);
  const hours = Math.floor((value % 1440) / 60);
  const mins = value % 60;
  const update = (d, h, m) => onChange(d * 1440 + h * 60 + m);
  return (
    <div className="flex gap-2 items-center">
      {[
        { label: "ימים", val: days, onChange: (v) => update(Number(v), hours, mins) },
        { label: "שעות", val: hours, onChange: (v) => update(days, Number(v), mins), max: 23 },
        { label: "דקות", val: mins, onChange: (v) => update(days, hours, Number(v)), max: 59 },
      ].map(({ label, val, onChange: oc, max }) => (
        <div key={label} className="flex-1 text-center">
          <input type="number" min="0" max={max} value={val} onChange={(e) => oc(e.target.value)}
            className="w-full border border-input rounded-lg px-2 py-1.5 text-center text-sm focus:outline-none focus:ring-1 focus:ring-ring bg-background" />
          <div className="text-[10px] text-muted-foreground mt-0.5">{label}</div>
        </div>
      ))}
    </div>
  );
}

export default function EditTaskDialog({ task, open, onClose }) {
  const { updateTask } = useTaskMutations();
  const { data: settings } = useSettings();
  const { data: categories } = useCategories(settings?.profile_type);

  const [form, setForm] = useState({
    title: task.title || "",
    notes: task.notes || "",
    urgency: task.urgency || "medium",
    deadline: task.deadline || "",
    estimated_minutes: task.estimated_minutes || 0,
    category_id: task.category_id || "",
  });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    // Clear pinned schedule so scheduler recalculates position
    await updateTask.mutateAsync({
      id: task.id,
      data: {
        ...form,
        estimated_minutes: Number(form.estimated_minutes),
        scheduled_date: null,
        scheduled_start_time: null,
      },
    });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-right flex items-center gap-2">
            <Pencil className="w-4 h-4" /> עריכת משימה
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>שם *</Label>
            <Input value={form.title} onChange={(e) => set("title", e.target.value)} required />
          </div>

          <div className="space-y-1.5">
            <Label>קטגוריה</Label>
            <Select value={form.category_id} onValueChange={(v) => set("category_id", v)}>
              <SelectTrigger><SelectValue placeholder="קטגוריה" /></SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.emoji} {c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>דד-ליין</Label>
              <Input type="date" value={form.deadline} onChange={(e) => set("deadline", e.target.value)}
                className="[color-scheme:dark]" />
            </div>
            <div className="space-y-1.5">
              <Label>דחיפות</Label>
              <Select value={form.urgency} onValueChange={(v) => set("urgency", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(URGENCY).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>משך זמן</Label>
            <DurationInput value={form.estimated_minutes} onChange={(v) => set("estimated_minutes", v)} />
          </div>

          <div className="space-y-1.5">
            <Label>הערות</Label>
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} className="h-20" />
          </div>

          <div className="flex gap-2 pt-1">
            <Button onClick={save} disabled={updateTask.isPending || !form.title} className="flex-1 rounded-xl">
              {updateTask.isPending ? <Loader2 className="w-4 h-4 animate-spin ml-1" /> : null}
              שמירת שינויים
            </Button>
            <Button variant="outline" onClick={onClose} className="flex-1 rounded-xl">ביטול</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}