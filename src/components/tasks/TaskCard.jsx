import React, { useState } from "react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { CheckCircle2, Trash2, Clock, CalendarDays, Bell, ChevronDown, ChevronUp, Paperclip, Pencil } from "lucide-react";
import EditTaskDialog from "./EditTaskDialog";
import { getColor, URGENCY } from "@/lib/colors";
import { useTaskMutations } from "@/hooks/useAppData";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { g } from "@/lib/gender";

function formatDuration(minutes) {
  if (!minutes || minutes <= 0) return "—";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts = [];
  if (days > 0) parts.push(`${days} יום`);
  if (hours > 0) parts.push(`${hours} שע'`);
  if (mins > 0) parts.push(`${mins} ד'`);
  return parts.join(" ") || "—";
}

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
            className="w-full border border-input rounded-lg px-2 py-1.5 text-center text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
          <div className="text-[10px] text-muted-foreground mt-0.5">{label}</div>
        </div>
      ))}
    </div>
  );
}

export default function TaskCard({ task, category, userId }) {
  const c = getColor(category?.color);
  const { updateTask, deleteTask } = useTaskMutations();
  const [showComplete, setShowComplete] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [actual, setActual] = useState(task.estimated_minutes || 60);
  const [showEdit, setShowEdit] = useState(false);
  const [showReminder, setShowReminder] = useState(false);
  const [reminderText, setReminderText] = useState(task.reminder || "");
  const [reminderDate, setReminderDate] = useState("");
  const [reminderTime, setReminderTime] = useState("09:00");
  const isDone = task.status === "done";
  const overdue = !isDone && task.deadline && new Date(task.deadline) < new Date(new Date().toDateString());

  const complete = async () => {
    await updateTask.mutateAsync({
      id: task.id,
      data: { status: "done", actual_minutes: Number(actual), completed_date: new Date().toISOString() },
    });
    setShowComplete(false);
    confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors: ["#a855f7", "#7c3aed", "#ec4899", "#f59e0b"] });
  };

  // Extract file links from notes
  const fileLinks = [];
  const noteText = task.notes ? task.notes.replace(/\[קובץ מצורף\]\((.*?)\)/g, (_, url) => {
    fileLinks.push(url);
    return "";
  }).trim() : "";

  return (
    <>
      <div className={`bg-card border ${overdue ? "border-destructive/40" : "border-border"} rounded-2xl p-4 hover:shadow-md transition-shadow ${isDone ? "opacity-60" : ""}`}>
        <div className="flex items-start gap-3">
          {/* Complete button */}
          {!isDone ? (
            <button onClick={() => setShowComplete(true)}
              className="mt-0.5 shrink-0 px-3 py-1.5 rounded-full border border-green-700 text-xs font-semibold text-green-800 hover:text-white transition-all whitespace-nowrap bg-green-200 hover:bg-green-700">
              ✓ הושלם
            </button>
          ) : (
            <button onClick={() => updateTask.mutate({ id: task.id, data: { status: "pending", actual_minutes: null } })}
              className="mt-0.5 shrink-0 px-3 py-1.5 rounded-full bg-green-700 border border-green-600 text-white text-xs font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> הושלם
            </button>
          )}

          <div className="flex-1 min-w-0">
            <div className={`font-semibold ${isDone ? "line-through text-muted-foreground" : ""}`}>{task.title}</div>
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {category && (
                <Badge variant="outline" className={`${c.bg} ${c.text} ${c.border} text-xs`}>
                  {category.emoji} {category.name}
                </Badge>
              )}
              <Badge variant="outline" className="gap-1 text-xs">
                <Clock className="w-3 h-3" /> {formatDuration(task.estimated_minutes)}
              </Badge>
              {task.deadline && (
                <Badge variant="outline" className={`gap-1 text-xs ${overdue ? "text-destructive border-destructive/40" : ""}`}>
                  <CalendarDays className="w-3 h-3" /> {format(new Date(task.deadline), "d/M")}
                </Badge>
              )}
              <Badge variant="outline" className="text-xs">{URGENCY[task.urgency || "medium"].label}</Badge>
              {isDone && task.actual_minutes > 0 && (
                <Badge className="bg-green-100 text-green-700 border-green-200 text-xs" variant="outline">
                  בפועל: {formatDuration(task.actual_minutes)}
                </Badge>
              )}
              {task.reminder && (
                <Badge variant="outline" className="gap-1 text-xs text-amber-700 border-amber-300 bg-amber-50">
                  <Bell className="w-3 h-3" /> {task.reminder}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1 shrink-0">
            <button onClick={() => setShowDetails(v => !v)} className="text-muted-foreground hover:text-primary transition-colors p-1">
              {showDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {!isDone && (
              <button onClick={() => setShowEdit(true)} className="text-muted-foreground hover:text-primary transition-colors p-1">
                <Pencil className="w-4 h-4" />
              </button>
            )}
            {!isDone && (
              <button onClick={() => setShowReminder(true)} className="text-muted-foreground hover:text-amber-500 transition-colors p-1">
                <Bell className="w-4 h-4" />
              </button>
            )}
            <button onClick={() => setShowDeleteConfirm(true)} className="text-muted-foreground hover:text-destructive transition-colors p-1">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Expanded details */}
        <AnimatePresence>
          {showDetails && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden">
              <div className="mt-3 pt-3 border-t border-border space-y-2 text-sm">
                {noteText && (
                  <div>
                    <span className="text-xs font-semibold text-muted-foreground">הערות:</span>
                    <p className="text-sm mt-0.5">{noteText}</p>
                  </div>
                )}
                {fileLinks.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-sm text-primary hover:underline">
                    <Paperclip className="w-3.5 h-3.5" /> קובץ מצורף {i + 1}
                  </a>
                ))}
                {task.deadline && (
                  <div className="text-xs text-muted-foreground">📅 דד-ליין: {format(new Date(task.deadline), "d/M/yyyy")}</div>
                )}
                {task.completed_date && (
                  <div className="text-xs text-green-600">✓ הושלם: {format(new Date(task.completed_date), "d/M/yyyy HH:mm")}</div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Edit dialog */}
      {showEdit && <EditTaskDialog task={task} open={showEdit} onClose={() => setShowEdit(false)} />}

      {/* Complete dialog */}
      <Dialog open={showComplete} onOpenChange={setShowComplete}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right text-xl">כל הכבוד! 🎉</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            <p className="font-semibold">{task.title}</p>
            <p className="text-sm text-muted-foreground">כמה זמן לקח לך באמת?<br />
              <span className="text-xs">(הוערך: {formatDuration(task.estimated_minutes)})</span>
            </p>
            <div className="space-y-2">
              <Label className="text-sm font-semibold">זמן בפועל</Label>
              <DurationInput value={actual} onChange={setActual} />
            </div>
            <Button onClick={complete} className="w-full rounded-xl h-12 text-base font-bold bg-green-700 hover:bg-green-800 text-white border border-green-600">
              ✓ הושלם!
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirm dialog */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right">🗑️ מחיקת משימה</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {g("בטוחה שרוצה למחוק את המשימה", "בטוח שרוצה למחוק את המשימה")} <strong>"{task.title}"</strong>? פעולה זו אינה ניתנת לביטול.
          </p>
          <div className="flex gap-2 mt-4">
            <Button
              variant="destructive"
              className="flex-1 rounded-xl"
              onClick={() => { deleteTask.mutate(task.id); setShowDeleteConfirm(false); }}
            >
              כן, למחוק
            </Button>
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setShowDeleteConfirm(false)}>
              ביטול
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reminder dialog */}
      <Dialog open={showReminder} onOpenChange={setShowReminder}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right">🔔 הוספת תזכורת</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>תיאור התזכורת</Label>
              <input type="text" value={reminderText} onChange={(e) => setReminderText(e.target.value)}
                placeholder="לדוג': לעיין בחומר לפני שיעור..."
                className="w-full border border-input rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>תאריך</Label>
                <Input type="date" value={reminderDate} onChange={(e) => setReminderDate(e.target.value)} className="h-10" />
              </div>
              <div className="space-y-1.5">
                <Label>שעה</Label>
                <Input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className="h-10" />
              </div>
            </div>
            <Button onClick={async () => {
              const reminderStr = `${reminderText}${reminderDate ? ` (${reminderDate} ${reminderTime})` : ""}`;
              await updateTask.mutateAsync({ id: task.id, data: { reminder: reminderStr } });
              // Schedule browser notification
              if (reminderDate && "Notification" in window && Notification.permission === "granted") {
                const reminderDt = new Date(`${reminderDate}T${reminderTime}`);
                const delay = reminderDt.getTime() - Date.now();
                const notifKey = `reminder_${userId}_${task.id}_${reminderDate}_${reminderTime}`;
                if (delay > 0 && !sessionStorage.getItem(notifKey)) {
                  sessionStorage.setItem(notifKey, "1");
                  setTimeout(() => new Notification(`⏰ תזכורת: ${task.title}`, { body: reminderText }), delay);
                }
              }
              setShowReminder(false);
            }} className="w-full rounded-xl">שמירת התזכורת</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}