import React, { useState } from "react";
import { api } from "@/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X, Plus } from "lucide-react";
import { getColor, COLOR_KEYS } from "@/lib/colors";

const HOURS = Array.from({ length: 16 }, (_, i) => i + 7); // 07:00–22:00
const DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const DAY_INDICES = [0, 1, 2, 3, 4, 5, 6];

function timeToMin(t) {
  const [h, m] = (t || "00:00").split(":").map(Number);
  return h * 60 + m;
}
function minToTime(min) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export default function TimetableVisualGrid({ settings, type = "timetable" }) {
  const qc = useQueryClient();
  const items = (type === "timetable" ? settings.timetable : settings.constraints) || [];

  const [modal, setModal] = useState(null); // { day, startHour } or { editIndex }
  const [form, setForm] = useState({ name: "", duration: 60, color: "blue", location: "" });
  const [saving, setSaving] = useState(false);

  const gridStartHour = HOURS[0];

  const openAdd = (day, startHour) => {
    setForm({ name: "", duration: 60, color: type === "timetable" ? "blue" : "yellow", location: "" });
    setModal({ day, startHour });
  };

  const openEdit = (idx) => {
    const item = items[idx];
    const startMin = timeToMin(item.start_time);
    const endMin = timeToMin(item.end_time);
    setForm({
      name: item.name,
      duration: endMin - startMin,
      color: item.color || (type === "timetable" ? "blue" : "yellow"),
      location: item.location || "",
    });
    setModal({ editIndex: idx, day: Number(item.day), startHour: Math.floor(startMin / 60) });
  };

  const save = async (list) => {
    const field = type === "timetable" ? "timetable" : "constraints";
    await api.entities.UserSettings.update(settings.id, { [field]: list });
    qc.invalidateQueries({ queryKey: ["settings"] });
  };

  const handleSave = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    const startMin = modal.startHour * 60;
    const endMin = startMin + Number(form.duration);
    const newItem = {
      name: form.name,
      day: Number(modal.day),
      start_time: minToTime(startMin),
      end_time: minToTime(Math.min(endMin, 23 * 60)),
      color: form.color,
      ...(form.location.trim() ? { location: form.location.trim() } : {}),
    };
    let newList;
    if (modal.editIndex !== undefined) {
      newList = items.map((it, i) => (i === modal.editIndex ? newItem : it));
    } else {
      newList = [...items, newItem];
    }
    await save(newList);
    setSaving(false);
    setModal(null);
  };

  const handleDelete = async (idx) => {
    await save(items.filter((_, i) => i !== idx));
    setModal(null);
  };

  // Build a map: day -> list of blocks with their grid positions
  const blocksByDay = {};
  DAY_INDICES.forEach((d) => { blocksByDay[d] = []; });
  items.forEach((item, idx) => {
    const d = Number(item.day);
    const startMin = timeToMin(item.start_time);
    const endMin = timeToMin(item.end_time);
    const startRow = Math.max(0, startMin / 60 - gridStartHour);
    const span = Math.max(0.5, (endMin - startMin) / 60);
    blocksByDay[d] = blocksByDay[d] || [];
    blocksByDay[d].push({ idx, item, startRow, span });
  });

  const CELL_H = 48; // px per hour
  const totalH = HOURS.length * CELL_H;

  return (
    <div className="w-full">
      <div className="overflow-x-auto rounded-2xl border border-border">
        <div style={{ minWidth: 520 }}>
          {/* Header row */}
          <div className="flex" dir="rtl">
            <div className="w-12 shrink-0" />
            {DAYS.map((d, i) => (
              <div key={i} className="flex-1 text-center text-xs font-bold py-2 border-b border-border bg-secondary/40">
                {d}
              </div>
            ))}
          </div>
          {/* Grid body */}
          <div className="flex relative" dir="rtl" style={{ height: totalH }}>
            {/* Hour labels */}
            <div className="w-12 shrink-0 relative">
              {HOURS.map((h, i) => (
                <div
                  key={h}
                  className="absolute text-[10px] text-muted-foreground text-center w-full leading-none"
                  style={{ top: i * CELL_H - 5 }}>
                  {String(h).padStart(2, "0")}:00
                </div>
              ))}
            </div>
            {/* Day columns */}
            {DAY_INDICES.map((dayIdx) => (
              <div key={dayIdx} className="flex-1 relative border-r border-border/40 first:border-r-0">
                {/* Hour grid lines */}
                {HOURS.map((_, hi) => (
                  <div
                    key={hi}
                    className="absolute w-full border-t border-border/30"
                    style={{ top: hi * CELL_H }}
                  />
                ))}
                {/* Empty cell click zones */}
                {HOURS.map((h, hi) => (
                  <div
                    key={h}
                    className="absolute w-full group cursor-pointer hover:bg-primary/5 transition-colors flex items-center justify-center"
                    style={{ top: hi * CELL_H, height: CELL_H }}
                    onClick={() => openAdd(dayIdx, h)}>
                    <Plus className="w-3 h-3 text-primary/0 group-hover:text-primary/40 transition-colors" />
                  </div>
                ))}
                {/* Existing blocks */}
                {(blocksByDay[dayIdx] || []).map(({ idx, item, startRow, span }) => {
                  const c = getColor(item.color || (type === "timetable" ? "blue" : "yellow"));
                  return (
                    <div
                      key={idx}
                      className={`absolute right-0.5 left-0.5 ${c.bg} ${c.border} border rounded-lg px-1 py-0.5 cursor-pointer hover:opacity-80 overflow-hidden z-10`}
                      style={{
                        top: startRow * CELL_H + 1,
                        height: Math.max(20, span * CELL_H - 2),
                      }}
                      onClick={(e) => { e.stopPropagation(); openEdit(idx); }}>
                      <div className={`text-[9px] font-bold leading-tight ${c.text} truncate`}>{item.name}</div>
                      {item.location && <div className={`text-[8px] opacity-70 ${c.text} truncate`}>{item.location}</div>}
                      <div className={`text-[8px] opacity-60 ${c.text}`}>{item.start_time}–{item.end_time}</div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Add/Edit modal */}
      <Dialog open={!!modal} onOpenChange={(o) => !o && setModal(null)}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right">
              {modal?.editIndex !== undefined ? "✏️ עריכה" : "➕ הוספה"} —{" "}
              {modal ? `יום ${DAYS[modal.day]}, ${String(modal.startHour).padStart(2, "0")}:00` : ""}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium mb-1 block">שם *</label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder={type === "timetable" ? "לדוג׳ מתמטיקה, פיזיקה..." : "לדוג׳ אימון, חוג..."}
                autoFocus
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">מיקום / הערות (אופציונלי)</label>
              <Input
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="לדוגמה: בניין 7, חדר 101..."
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">משך זמן (דקות)</label>
              <div className="flex gap-2">
                {[45, 60, 90, 120].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, duration: m }))}
                    className={`flex-1 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                      form.duration === m ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-accent"
                    }`}>
                    {m < 60 ? `${m}ד'` : `${m / 60}ש'`}
                  </button>
                ))}
              </div>
              <Input
                type="number"
                min="15"
                max="480"
                value={form.duration}
                onChange={(e) => setForm((f) => ({ ...f, duration: Number(e.target.value) }))}
                className="mt-2 h-8 text-sm"
                placeholder="דקות מותאמות..."
              />
              {modal && (
                <p className="text-xs text-muted-foreground mt-1">
                  סיום: {minToTime(modal.startHour * 60 + Number(form.duration))}
                </p>
              )}
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">צבע</label>
              <div className="flex gap-2 flex-wrap">
                {COLOR_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, color: k }))}
                    className={`w-7 h-7 rounded-full ${getColor(k).dot} ${
                      form.color === k ? "ring-2 ring-offset-2 ring-primary" : ""
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button onClick={handleSave} disabled={saving || !form.name.trim()} className="flex-1 rounded-xl">
                {saving ? "שומר..." : "שמירה"}
              </Button>
              {modal?.editIndex !== undefined && (
                <Button
                  variant="destructive"
                  onClick={() => handleDelete(modal.editIndex)}
                  className="rounded-xl px-3">
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}