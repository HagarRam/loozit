import React, { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useCategories, useTasks, useSettings } from "@/hooks/useAppData";
import { getColor, formatMinutes } from "@/lib/colors";
import TaskDetailsForm from "./TaskDetailsForm";
import { g } from "@/lib/gender";

export default function NewTaskModal({ open, onClose }) {
  const { data: settings } = useSettings();
  const { data: categories } = useCategories(settings?.profile_type);
  const { data: tasks } = useTasks();
  const [selectedCat, setSelectedCat] = useState(null);

  const handleClose = () => {
    setSelectedCat(null);
    onClose();
  };

  // Category multiplier: avg(actual/estimated) ratio
  const catMultiplier = (catId) => {
    const done = (tasks || []).filter((t) => t && t.category_id === catId && t.actual_minutes > 0 && t.estimated_minutes > 0);
    if (done.length === 0) return 1;
    const avg = done.reduce((s, t) => s + t.actual_minutes / t.estimated_minutes, 0) / done.length;
    return Math.max(0.5, Math.min(3, avg));
  };

  // Default minutes adjusted by category multiplier
  const catDefaultMinutes = (catId, defaultMin) => {
    const mult = catMultiplier(catId);
    return Math.round((defaultMin || 60) * mult);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent dir="rtl" className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
        {!selectedCat ? (
          <div>
            <h2 className="text-xl font-bold font-heading mb-1">משימה חדשה</h2>
            <p className="text-sm text-muted-foreground mb-4">{g("בחרי קטגוריה", "בחר קטגוריה")}</p>
            <div className="grid grid-cols-2 gap-3">
              {categories.map((cat) => {
                const c = getColor(cat.color);
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCat(cat)}
                    className={`${c.bg} ${c.border} border rounded-2xl p-4 text-right hover:scale-[1.02] hover:shadow-md transition-all`}
                  >
                    <div className="text-2xl mb-1">{cat.emoji}</div>
                    <div className="font-semibold text-foreground">{cat.name}</div>
                    <div className={`text-xs ${c.text} mt-0.5`}>
                      {formatMinutes(catDefaultMinutes(cat.id, cat.default_minutes ?? 60))} בממוצע
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <TaskDetailsForm
            category={selectedCat}
            defaultMinutes={catDefaultMinutes(selectedCat.id, selectedCat.default_minutes)}
            onBack={() => setSelectedCat(null)}
            onDone={handleClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}