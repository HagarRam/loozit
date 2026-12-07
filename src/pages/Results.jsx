import React, { useState } from "react";
import { useTasks, useCategories, useSettings } from "@/hooks/useAppData";
import { getColor, formatMinutes } from "@/lib/colors";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { TrendingUp, Target, CheckCircle2, Clock, ChevronDown, ChevronUp, Paperclip } from "lucide-react";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { g } from "@/lib/gender";

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="bg-card rounded-2xl border border-border p-4 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground text-sm">
        <Icon className="w-4 h-4" /> {label}
      </div>
      <div className="text-2xl font-bold font-heading mt-1">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

function TaskDetailRow({ task, cat }) {
  const [open, setOpen] = useState(false);
  const c = getColor(cat?.color);
  const diff = task.actual_minutes - task.estimated_minutes;

  // Extract file links from notes
  const fileLinks = [];
  const noteText = task.notes ? task.notes.replace(/\[קובץ מצורף\]\((.*?)\)/g, (_, url) => {
    fileLinks.push(url);
    return "";
  }).trim() : "";

  return (
    <div className="border-b border-border last:border-0">
      <button onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-3 py-3 text-right hover:bg-accent/30 transition-colors px-1 rounded-lg">
        <div className={`w-2 h-2 rounded-full ${c.dot} shrink-0`} />
        <span className="flex-1 font-medium truncate text-sm">{task.title}</span>
        <span className="text-xs text-muted-foreground">{formatMinutes(task.estimated_minutes)} ← {formatMinutes(task.actual_minutes)}</span>
        <span className={`text-xs font-semibold w-12 text-left ${diff > 0 ? "text-red-600" : "text-green-600"}`}>
          {diff > 0 ? `+${diff}ד'` : `${diff}ד'`}
        </span>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden">
            <div className="px-4 pb-4 pt-1 space-y-2 bg-accent/20 rounded-xl mb-2">
              <div className="flex flex-wrap gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground text-xs">קטגוריה:</span>
                  <span className={`mr-1 text-xs px-2 py-0.5 rounded-full ${c.bg} ${c.text}`}>{cat?.emoji} {cat?.name}</span>
                </div>
                {task.deadline && (
                  <div className="text-xs text-muted-foreground">
                    📅 דד-ליין: {format(new Date(task.deadline), "d/M/yyyy")}
                  </div>
                )}
                {task.completed_date && (
                  <div className="text-xs text-green-600">
                    ✓ הושלם: {format(new Date(task.completed_date), "d/M/yyyy")}
                  </div>
                )}
              </div>
              {noteText && (
                <div>
                  <span className="text-xs text-muted-foreground font-semibold">הערות:</span>
                  <p className="text-sm mt-0.5">{noteText}</p>
                </div>
              )}
              {fileLinks.length > 0 && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground font-semibold">קבצים מצורפים:</span>
                  {fileLinks.map((url, i) => (
                    <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-sm text-primary hover:underline">
                      <Paperclip className="w-3.5 h-3.5" /> קובץ {i + 1}
                    </a>
                  ))}
                </div>
              )}
              <div className="flex gap-4 text-xs pt-1">
                <span>זמן מוערך: <strong>{formatMinutes(task.estimated_minutes)}</strong></span>
                <span>זמן בפועל: <strong>{formatMinutes(task.actual_minutes)}</strong></span>
                <span className={diff > 0 ? "text-red-600 font-semibold" : "text-green-600 font-semibold"}>
                  {diff > 0 ? `חריגה של ${diff} ד'` : `חיסכון של ${Math.abs(diff)} ד'`}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Results() {
  const { data: tasks } = useTasks();
  const { data: settings } = useSettings();
  const { data: categories } = useCategories(settings?.profile_type);

  const safeTasks = (tasks || []).filter(t => t && t.id && t.title);
  const safeCategories = categories || [];
  const done = safeTasks.filter((t) => t.status === "done" && t.actual_minutes > 0 && t.estimated_minutes > 0);
  const totalActual = done.reduce((s, t) => s + t.actual_minutes, 0);
  const accuracy = done.length
    ? Math.round((done.filter((t) => Math.abs(t.actual_minutes - t.estimated_minutes) / t.estimated_minutes <= 0.25).length / done.length) * 100)
    : 0;
  const avgRatio = done.length
    ? done.reduce((s, t) => s + t.actual_minutes / t.estimated_minutes, 0) / done.length
    : 1;

  const chartData = safeCategories
    .map((cat) => {
      const catDone = done.filter((t) => t.category_id === cat.id);
      if (catDone.length === 0) return null;
      return {
        name: `${cat.emoji} ${cat.name}`,
        "מוערך": Math.round(catDone.reduce((s, t) => s + t.estimated_minutes, 0) / catDone.length),
        "בפועל": Math.round(catDone.reduce((s, t) => s + t.actual_minutes, 0) / catDone.length),
      };
    })
    .filter(Boolean);

  const insight =
    done.length === 0
      ? g("השלימי משימות כדי שאוכל ללמוד עלייך 🌱", "השלם משימות כדי שאוכל ללמוד עליך 🌱")
      : avgRatio > 1.15
      ? `בדרך כלל לוקח לך פי ${avgRatio.toFixed(1)} מהזמן ש${g("את מעריכה", "אתה מעריך")} — שווה להוסיף מרווח ביטחון ⏰`
      : avgRatio < 0.85
      ? g(`את מהירה ממה שאת חושבת! בממוצע את מסיימת ב-${Math.round(avgRatio * 100)}% מהזמן המוערך 🚀`, `אתה מהיר ממה שאתה חושב! בממוצע אתה מסיים ב-${Math.round(avgRatio * 100)}% מהזמן המוערך 🚀`)
      : "ההערכות שלך מדויקות מאוד — כל הכבוד! 🎯";

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-bold font-heading">📊 התוצאות שלי</h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat icon={CheckCircle2} label="משימות שהושלמו" value={done.length} />
        <Stat icon={Clock} label="סה״כ זמן עבודה" value={formatMinutes(totalActual)} />
        <Stat icon={Target} label="דיוק הערכות" value={`${accuracy}%`} sub="בטווח 25% מההערכה" />
        <Stat icon={TrendingUp} label="יחס בפועל/מוערך" value={`×${avgRatio.toFixed(2)}`} />
      </div>

      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 text-sm font-medium">
        💡 {insight}
      </div>

      {chartData.length > 0 && (
        <div className="bg-card rounded-3xl border border-border p-5 shadow-sm">
          <h3 className="font-bold font-heading mb-4">זמן ממוצע לפי קטגוריה (דקות)</h3>
          <div className="h-72" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="מוערך" fill="hsl(262 70% 75%)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="בפועל" fill="hsl(262 72% 55%)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {done.length > 0 && (
        <div className="bg-card rounded-3xl border border-border p-5 shadow-sm">
          <h3 className="font-bold font-heading mb-3">היסטוריה — {g("לחצי לפרטים", "לחץ לפרטים")}</h3>
          <div>
            {done.slice(0, 30).map((t) => {
              const cat = safeCategories.find((c) => c.id === t.category_id);
              return <TaskDetailRow key={t.id} task={t} cat={cat} />;
            })}
          </div>
        </div>
      )}
    </div>
  );
}