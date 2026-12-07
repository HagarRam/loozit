import React, { useState } from "react";
import { api } from "@/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X, Plus } from "lucide-react";
import { COLOR_KEYS, getColor } from "@/lib/colors";
import { g } from "@/lib/gender";

function formatDuration(minutes) {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}ש' ${m}ד'`;
  if (h > 0) return `${h} שעות`;
  return `${m} דק'`;
}

export default function CategoriesSettings({ categories }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: "", emoji: "📌", default_minutes: 60, color: "blue" });
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null); // category object to delete

  const invalidate = () => qc.invalidateQueries({ queryKey: ["categories"] });

  const add = async (e) => {
    e.preventDefault();
    if (!form.name) return;
    await api.entities.Category.create({ ...form, default_minutes: Number(form.default_minutes) });
    setForm({ name: "", emoji: "📌", default_minutes: 60, color: "blue" });
    setOpen(false);
    invalidate();
  };

  const confirmAndDelete = async () => {
    if (!confirmDelete) return;
    await api.entities.Category.delete(confirmDelete.id);
    setConfirmDelete(null);
    invalidate();
  };

  return (
    <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <div>
          <h3 className="font-bold font-heading">🏷️ סוגי משימות</h3>
          <p className="text-xs text-muted-foreground mt-0.5">קטגוריות המשימות שלך</p>
        </div>
        <Button size="sm" className="rounded-xl h-8" onClick={() => setOpen(!open)}>
          <Plus className="w-3.5 h-3.5 ml-1" /> חדשה
        </Button>
      </div>

      {open && (
        <div className="px-5 py-4 border-b border-border bg-secondary/30">
          <form onSubmit={add} className="space-y-3">
            <div className="flex gap-2">
              <Input placeholder="😊" value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} className="w-16 text-center text-lg rounded-xl" />
              <Input placeholder="שם הקטגוריה" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="flex-1 rounded-xl" required />
            </div>
            <div className="flex items-center gap-3">
              <label className="text-xs text-muted-foreground shrink-0">משך ברירת מחדל (דק')</label>
              <Input type="number" min="5" value={form.default_minutes} onChange={(e) => setForm({ ...form, default_minutes: e.target.value })} className="w-24 rounded-xl" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-2">צבע</p>
              <div className="flex gap-2">
                {COLOR_KEYS.map((k) => (
                  <button key={k} type="button" onClick={() => setForm({ ...form, color: k })}
                    className={`w-7 h-7 rounded-full ${getColor(k).dot} transition-transform ${form.color === k ? "ring-2 ring-offset-2 ring-primary scale-110" : ""}`} />
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button type="submit" className="rounded-xl flex-1">הוספת קטגוריה</Button>
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => setOpen(false)}>ביטול</Button>
            </div>
          </form>
        </div>
      )}

      <div className="divide-y divide-border">
        {categories.length === 0 && (
          <div className="px-5 py-8 text-center text-sm text-muted-foreground">אין קטגוריות עדיין</div>
        )}
        {categories.map((cat) => {
          const c = getColor(cat.color);
          return (
            <div key={cat.id} className="flex items-center gap-3 px-5 py-3 hover:bg-secondary/20 transition-colors">
              <div className={`w-9 h-9 rounded-2xl ${c.bg} ${c.border} border flex items-center justify-center text-lg shrink-0`}>
                {cat.emoji}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm">{cat.name}</div>
                <div className="text-xs text-muted-foreground">{formatDuration(cat.default_minutes)} בממוצע</div>
              </div>
              <button onClick={() => setConfirmDelete(cat)} className="text-muted-foreground hover:text-destructive transition-colors p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirm delete dialog */}
      <Dialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right">🗑️ מחיקת קטגוריה</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {g("בטוחה שרוצה למחוק את הקטגוריה", "בטוח שרוצה למחוק את הקטגוריה")} <strong>{confirmDelete?.name}</strong>?<br />
              <span className="text-xs text-destructive">משימות הקשורות לקטגוריה זו לא יימחקו.</span>
            </p>
            <div className="flex gap-2">
              <Button onClick={confirmAndDelete} variant="destructive" className="flex-1 rounded-xl">כן, למחוק</Button>
              <Button onClick={() => setConfirmDelete(null)} variant="outline" className="flex-1 rounded-xl">ביטול</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}