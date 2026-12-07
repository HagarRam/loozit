import React, { useState, useRef, useMemo } from "react";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sparkles, ArrowRight, Loader2, Paperclip, Clock, CheckCircle2, CalendarDays, AlertTriangle } from "lucide-react";
import { getColor, URGENCY } from "@/lib/colors";
import { useTaskMutations, useTasks, useSettings } from "@/hooks/useAppData";
import { calcFreeMinutesUntilDeadline } from "@/lib/scheduler";
import { motion, AnimatePresence } from "framer-motion";
import InviteUsersSection from "./InviteUsersSection";
import { g } from "@/lib/gender";

// Duration selector dialog
function DurationDialog({ open, onClose, value, onChange }) {
  const [mode, setMode] = useState("hours"); // hours | days | minutes
  const [inputVal, setInputVal] = useState(() => {
    if (value >= 1440) return Math.round(value / 1440);
    if (value >= 60) return Math.round(value / 60);
    return value;
  });

  const apply = () => {
    let minutes = inputVal;
    if (mode === "days") minutes = inputVal * 1440;
    else if (mode === "hours") minutes = inputVal * 60;
    onChange(Math.max(1, minutes));
    onClose();
  };

  const modes = [
    { key: "minutes", label: "דקות", unit: "ד'" },
    { key: "hours", label: "שעות", unit: "שע'" },
    { key: "days", label: "ימים", unit: "ימים" },
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-right flex items-center gap-2"><Clock className="w-4 h-4" /> {g("בחרי משך זמן", "בחר משך זמן")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex gap-2">
            {modes.map(m => (
              <button key={m.key} onClick={() => { setMode(m.key); setInputVal(1); }}
                className={`flex-1 py-2 rounded-xl text-sm font-semibold border-2 transition-all ${mode === m.key ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>
                {m.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Input type="number" min="1" max={mode === "days" ? 30 : mode === "hours" ? 48 : 999}
              value={inputVal} onChange={e => setInputVal(Number(e.target.value))}
              className="text-center text-2xl font-bold h-16 rounded-xl" autoFocus />
            <span className="text-lg text-muted-foreground font-medium">{modes.find(m2 => m2.key === mode)?.unit}</span>
          </div>
          <Button onClick={apply} className="w-full h-12 font-bold rounded-xl">אישור ✓</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function formatDuration(minutes) {
  if (!minutes || minutes <= 0) return "0 דק'";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts = [];
  if (days > 0) parts.push(`${days} ימים`);
  if (hours > 0) parts.push(`${hours} שע'`);
  if (mins > 0) parts.push(`${mins} ד'`);
  return parts.join(" ") || "0 ד'";
}

// Calculate smart default duration from task history
function calcSmartDefault(tasks, categoryId, fallback = 60) {
  // Priority 1: avg of completed tasks in this category
  const catDone = tasks.filter(t => t.category_id === categoryId && t.actual_minutes > 0);
  if (catDone.length >= 1) {
    return Math.round(catDone.reduce((s, t) => s + t.actual_minutes, 0) / catDone.length);
  }
  // Priority 2: avg estimated of all tasks in this category
  const catAll = tasks.filter(t => t.category_id === categoryId && t.estimated_minutes > 0);
  if (catAll.length >= 1) {
    return Math.round(catAll.reduce((s, t) => s + t.estimated_minutes, 0) / catAll.length);
  }
  // Priority 3: avg of all completed tasks across categories
  const allDone = tasks.filter(t => t.actual_minutes > 0);
  if (allDone.length >= 1) {
    return Math.round(allDone.reduce((s, t) => s + t.actual_minutes, 0) / allDone.length);
  }
  // Priority 4: static fallback
  return fallback;
}

export default function TaskDetailsForm({ category, defaultMinutes, onBack, onDone }) {
  const c = getColor(category.color);
  const { createTask } = useTaskMutations();
  const { data: tasks } = useTasks();
  const { data: settings } = useSettings();
  const fileRef = useRef(null);

  const smartDefault = useMemo(
    () => calcSmartDefault(tasks, category.id, category.default_minutes || 60),
    [tasks, category.id, category.default_minutes]
  );

  const [form, setForm] = useState({
    title: "",
    notes: "",
    urgency: "medium",
    deadline: "",
    estimated_minutes: smartDefault,
    recurring: false,
  });
  const [file, setFile] = useState(null);
  const [estimating, setEstimating] = useState(false);
  const [aiNote, setAiNote] = useState("");
  const [showDurationDialog, setShowDurationDialog] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [pendingInvitees, setPendingInvitees] = useState([]); // users selected for invite

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Category Multiplier: cumulative avg(actual/estimated) for this category
  const categoryMultiplier = React.useMemo(() => {
    const done = tasks.filter(
      (t) => t.category_id === category.id && t.actual_minutes > 0 && t.estimated_minutes > 0
    );
    if (done.length === 0) return 1;
    const avgRatio = done.reduce((s, t) => s + t.actual_minutes / t.estimated_minutes, 0) / done.length;
    return Math.max(0.5, Math.min(3, avgRatio)); // clamp to [0.5, 3]
  }, [tasks, category.id]);

  // הקובץ עולה פעם אחת בלבד — גם להערכה וגם לשמירת המשימה
  const [uploaded, setUploaded] = useState(null); // { file, file_url, file_path }
  const uploadOnce = async () => {
    if (!file) return null;
    if (uploaded?.file === file) return uploaded;
    const res = await api.integrations.Core.UploadFile({ file });
    const u = { file, ...res };
    setUploaded(u);
    return u;
  };

  const estimateWithAI = async () => {
    setEstimating(true);
    setAiNote("");
    try {
      const up = await uploadOnce();
      const history = tasks
        .filter((t) => t.category_id === category.id && t.actual_minutes > 0)
        .slice(0, 10)
        .map((t) => ({ title: t.title, estimated: t.estimated_minutes, actual: t.actual_minutes }));

      const res = await api.ai.estimateTask({
        categoryName: category.name,
        title: form.title,
        notes: form.notes,
        history,
        filePath: up?.file_path,
      });

      // ההערכה של ה-AI מותאמת לקצב האישי בקטגוריה (מכפיל מההיסטוריה)
      const finalEstimate = Math.max(5, Math.round(res.minutes * categoryMultiplier));
      set("estimated_minutes", finalEstimate);
      setAiNote(`${res.explanation} — הערכה סופית: ${finalEstimate} ד'`);
    } catch (err) {
      setAiNote(`⚠️ ${err.message || "הערכת ה-AI לא זמינה כרגע"}`);
    } finally {
      setEstimating(false);
    }
  };

  const [errors, setErrors] = useState({});
  const [deadlineBlockModal, setDeadlineBlockModal] = useState(null); // { freeMinutes, neededMinutes }

  const validate = () => {
    const errs = {};
    if (!form.title.trim()) errs.title = "חובה להזין שם משימה";
    if (!form.deadline) errs.deadline = "חובה להזין דדליין";
    if ((!form.estimated_minutes || form.estimated_minutes <= 0) && (!smartDefault || smartDefault <= 0)) errs.estimated_minutes = "חובה להזין משך זמן";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Deadline feasibility check — called only for deadline-type categories
  const checkDeadlineFeasibility = () => {
    if (category.schedule_type === "specific_datetime") return true;
    if (!form.deadline || !form.estimated_minutes) return true;
    const freeMinutes = calcFreeMinutesUntilDeadline(settings, form.deadline);
    if (freeMinutes < form.estimated_minutes) {
      setDeadlineBlockModal({ freeMinutes, neededMinutes: form.estimated_minutes });
      return false;
    }
    return true;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    if (!checkDeadlineFeasibility()) return;

    // Guarantee never zero — fallback to smart default
    const finalMinutes = (form.estimated_minutes > 0) ? form.estimated_minutes : smartDefault;

    const up = await uploadOnce();
    const fileUrl = up?.file_url;

    const me = await api.auth.me();
    const taskData = {
      ...form,
      estimated_minutes: Number(finalMinutes),
      category_id: category.id,
      status: "pending",
      invited_user_ids: pendingInvitees.map((u) => u.id),
      notes: fileUrl ? `${form.notes}\n[קובץ מצורף](${fileUrl})` : form.notes,
    };
    // For specific_datetime categories — pin to the exact date+time
    if (category.schedule_type === "specific_datetime" && form.deadline && form.specific_time) {
      taskData.scheduled_date = form.deadline;
      taskData.scheduled_start_time = form.specific_time;
    }
    delete taskData.specific_time; // not an entity field
    const created = await createTask.mutateAsync(taskData);

    // Send invites automatically if users were selected
    for (const user of pendingInvitees) {
      await api.entities.TaskInvite.create({
        task_id: created?.id,
        task_title: form.title,
        task_deadline: form.deadline,
        task_estimated_minutes: Number(form.estimated_minutes),
        task_category_id: category.id,
        task_notes: form.notes,
        inviter_id: me?.id,
        inviter_name: me?.full_name || me?.email,
        invitee_id: user.id,
        invitee_email: user.email,
        status: "pending",
      });
    }

    // Show success animation instead of confetti
    setShowSuccess(true);
    setTimeout(() => {
      setShowSuccess(false);
      onDone();
    }, 1800);
  };

  if (showSuccess) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center py-12 text-center">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.1, type: "spring", stiffness: 200 }}>
          <CheckCircle2 className="w-20 h-20 text-green-500 mx-auto mb-4" />
        </motion.div>
        <h3 className="text-xl font-bold text-green-700">✅ משימה חדשה נוספה!</h3>
        <p className="text-muted-foreground mt-1 text-sm">{form.title}</p>
      </motion.div>
    );
  }

  return (
    <>
      <form onSubmit={submit} className="space-y-4">
        <div className={`${c.bg} ${c.border} border rounded-xl p-3 flex items-center gap-2`}>
          <span className="text-xl">{category.emoji}</span>
          <div>
            <div className="font-semibold">{category.name}</div>
            <div className="text-xs text-muted-foreground">פרטי המשימה</div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>שם *</Label>
          <Input value={form.title} onChange={(e) => { set("title", e.target.value); if (errors.title) setErrors(p => ({ ...p, title: "" })); }}
            placeholder={`לדוג' ${category.name}`} className={errors.title ? "border-destructive" : ""} />
          {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
        </div>

        <div className="space-y-1.5">
          <Label>הערות (אופציונלי) 📝</Label>
          <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="פירוט, לינקים, דברים שצריך לזכור..." className="h-20" />
        </div>

        <div className="grid gap-2 items-end" style={{gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)"}}>
          <div className="space-y-1">
            <Label className="flex items-center gap-1 text-xs sm:text-sm">
              <CalendarDays className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">{category.schedule_type === "specific_datetime" ? "תאריך *" : "דד-ליין *"}</span>
            </Label>
            <Input
              type="date"
              value={form.deadline}
              onChange={(e) => { set("deadline", e.target.value); if (errors.deadline) setErrors(p => ({ ...p, deadline: "" })); }}
              style={{ WebkitAppearance: "none", appearance: "none", boxSizing: "border-box", minWidth: 0, width: "100%" }}
              className={`h-8 text-xs sm:text-sm border-2 bg-primary/5 text-stone-800 font-medium focus-visible:ring-primary cursor-pointer [color-scheme:light] px-2 ${errors.deadline ? "border-destructive" : "border-primary/40"}`}
            />
            {errors.deadline && <p className="text-xs text-destructive">{errors.deadline}</p>}
          </div>
          <div className="space-y-1">
            <Label className="text-xs sm:text-sm">דחיפות</Label>
            <Select value={form.urgency} onValueChange={(v) => set("urgency", v)}>
              <SelectTrigger style={{ WebkitAppearance: "none", appearance: "none", boxSizing: "border-box", minWidth: 0, width: "100%" }} className="h-8 text-xs sm:text-sm px-2"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(URGENCY).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {category.schedule_type === "specific_datetime" && (
          <div className="space-y-1.5">
            <Label>שעה</Label>
            <Input
              type="time"
              value={form.specific_time || ""}
              onChange={(e) => set("specific_time", e.target.value)}
              className="h-8 text-sm border-2 bg-primary/5 text-stone-800 font-medium focus-visible:ring-primary cursor-pointer [color-scheme:light] border-primary/40"
            />
          </div>
        )}

        {/* Duration picker button */}
        <div className="space-y-1.5">
          <Label>משך זמן *</Label>
          <button type="button" onClick={() => { setShowDurationDialog(true); if (errors.estimated_minutes) setErrors(p => ({ ...p, estimated_minutes: "" })); }}
            className={`w-full flex items-center justify-between border rounded-xl px-4 py-3 hover:bg-accent transition-colors ${errors.estimated_minutes ? "border-destructive" : "border-input"}`}>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <span className="font-semibold text-primary">{formatDuration(form.estimated_minutes)}</span>
            </div>
            <span className="text-xs text-muted-foreground">{g("לחצי לשינוי", "לחץ לשינוי")}</span>
          </button>
          {errors.estimated_minutes
            ? <p className="text-xs text-destructive">{errors.estimated_minutes}</p>
            : (() => {
                const catDone = tasks.filter(t => t.category_id === category.id && t.actual_minutes > 0);
                const catEst = tasks.filter(t => t.category_id === category.id && t.estimated_minutes > 0);
                const allDone = tasks.filter(t => t.actual_minutes > 0);
                if (catDone.length >= 1) return <p className="text-xs text-muted-foreground">📊 ממוצע מבוסס על {catDone.length} משימות שהושלמו בקטגוריה זו</p>;
                if (catEst.length >= 1) return <p className="text-xs text-muted-foreground">📊 ממוצע מבוסס על {catEst.length} משימות בקטגוריה זו</p>;
                if (allDone.length >= 1) return <p className="text-xs text-muted-foreground">📊 ממוצע מבוסס על כלל המשימות שלך ({allDone.length})</p>;
                return <p className="text-xs text-muted-foreground">⏱ הערכה ראשונית — תשתפר עם הזמן</p>;
              })()
          }
        </div>

        {/* AI estimate */}
        <div className="bg-secondary/60 border border-primary/30 rounded-xl p-3 space-y-2">
          <div className="text-sm font-semibold flex items-center gap-1.5 text-primary">
            <Sparkles className="w-4 h-4" /> הערכת זמן חכמה עם AI
          </div>
          <div className="flex gap-2 items-center flex-wrap">
            <button type="button" onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 text-xs bg-secondary border border-border rounded-lg px-3 py-1.5 hover:bg-accent transition-colors font-medium text-foreground">
              <Paperclip className="w-3.5 h-3.5" />
              {file ? <span className="max-w-[120px] truncate text-primary">{file.name}</span> : "העלאת קובץ PDF/Word"}
            </button>
            <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <Button type="button" size="sm" className="rounded-lg text-xs" onClick={estimateWithAI} disabled={estimating}>
              {estimating ? <Loader2 className="w-3.5 h-3.5 ml-1 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 ml-1" />}
              {estimating ? "מעריך..." : "הערך עם AI"}
            </Button>
          </div>
          {aiNote && <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{aiNote}</p>}
        </div>

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <Checkbox checked={form.recurring} onCheckedChange={(v) => set("recurring", !!v)} />
          משימה חוזרת
        </label>

        {/* Invite users */}
        <div className="border-t border-border pt-3">
          <InviteUsersSection
            taskData={{ ...form, category_id: category.id }}
            settings={settings}
            onUsersChanged={setPendingInvitees}
          />
        </div>

        <div className="flex justify-between pt-2">
          <Button type="button" variant="outline" onClick={onBack} className="rounded-xl border-stone-400 text-stone-700 hover:bg-stone-100">
            <ArrowRight className="w-4 h-4 ml-1" /> חזרה
          </Button>
          <Button type="submit" disabled={createTask.isPending} className="rounded-xl bg-amber-800 hover:bg-amber-900 text-white border-amber-700">
            {createTask.isPending ? <Loader2 className="w-4 h-4 ml-1 animate-spin" /> : null}
            הוספה ←
          </Button>
        </div>
      </form>

      <DurationDialog
        open={showDurationDialog}
        onClose={() => setShowDurationDialog(false)}
        value={form.estimated_minutes}
        onChange={(v) => set("estimated_minutes", v)}
      />

      {/* Deadline feasibility block modal */}
      <Dialog open={!!deadlineBlockModal} onOpenChange={(o) => !o && setDeadlineBlockModal(null)}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl border-red-600/50 bg-red-950/90">
          <DialogHeader>
            <DialogTitle className="text-right flex items-center gap-2 text-red-300">
              <AlertTriangle className="w-5 h-5 text-red-400" /> אין מספיק זמן פנוי!
            </DialogTitle>
          </DialogHeader>
          {deadlineBlockModal && (
            <div className="space-y-3 text-sm">
              <p className="text-red-200">
                אין מספיק זמן פנוי בלוז להשלמת המשימה בזמן.
              </p>
              <div className="bg-red-900/40 rounded-xl px-3 py-2 text-xs text-red-300 space-y-1">
                <div>זמן נדרש: <span className="font-bold text-white">{Math.round(deadlineBlockModal.neededMinutes)} ד'</span></div>
                <div>זמן פנוי עד הדד-ליין: <span className="font-bold text-white">{Math.round(deadlineBlockModal.freeMinutes)} ד'</span></div>
              </div>
              <p className="text-red-400 text-xs">כדאי לבחור דד-ליין רחוק יותר.</p>
              <button onClick={() => setDeadlineBlockModal(null)}
                className="w-full bg-red-600 hover:bg-red-700 text-white rounded-xl py-2.5 font-semibold transition-colors">
                הבנתי
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}