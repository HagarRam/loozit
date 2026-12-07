import React, { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, X, Plus, Calendar, BarChart3, Settings, Zap, CheckSquare, ClipboardList, MessageCircle, Clock, Check } from "lucide-react";
import { g } from "@/lib/gender";

// Each step has a visual "mock screen" and a description
const STEPS = [
  {
    id: "home",
    emoji: "⚡",
    title: "דף הבית — עכשיו",
    desc: "כשנכנסים, רואים את תוכנית היום המלאה — המשימה הפעילה עכשיו, מה מחכה לך אחר כך, וכמה זמן נשאר.",
    MockScreen: () => (
      <div className="bg-secondary rounded-2xl overflow-hidden border border-border text-right" dir="rtl">
        {/* fake header */}
        <div className="bg-card px-3 py-2 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-md bg-primary flex items-center justify-center">
              <CheckSquare className="w-3 h-3 text-white" />
            </div>
            <span className="text-xs font-bold">Loozit</span>
          </div>
          <div className="text-xs text-muted-foreground">שלום, דנה 👋</div>
        </div>
        {/* fake content */}
        <div className="p-3 space-y-2">
          <PulsingCard color="bg-primary/10 border-primary/30" label="📚 עכשיו — אלגברה לינארית" sub="עוד 45 דקות" />
          <FakeCard label="💻 פרויקט תכנות" sub="14:00 – 16:00" />
          <FakeCard label="🏃 ריצה" sub="17:00 – 18:00" />
        </div>
      </div>
    ),
  },
  {
    id: "newtask",
    emoji: "➕",
    title: "הוספת משימה חדשה",
    desc: "לוחצים על \"משימה חדשה\" בראש הדף, בוחרים קטגוריה — וה-AI מעריך אוטומטית כמה זמן המשימה תיקח לך.",
    MockScreen: () => {
      const [typed, setTyped] = useState("");
      const [showAI, setShowAI] = useState(false);
      const fullText = "סיכום פרק 3 בהיסטוריה";

      useEffect(() => {
        let i = 0;
        const interval = setInterval(() => {
          if (i <= fullText.length) {
            setTyped(fullText.slice(0, i));
            i++;
          } else {
            clearInterval(interval);
            setTimeout(() => setShowAI(true), 400);
          }
        }, 60);
        return () => clearInterval(interval);
      }, []);

      return (
        <div className="bg-card rounded-2xl border border-border p-3 space-y-2.5 text-right" dir="rtl">
          <div className="text-xs font-bold text-muted-foreground">✏️ משימה חדשה</div>
          <div className="flex gap-2">
            {["📚 לימודים", "💼 עבודה", "🏃 ספורט"].map((c, i) => (
              <div key={i} className={`text-xs px-2 py-1 rounded-lg border ${i === 0 ? "border-primary bg-primary/10 text-primary font-bold" : "border-border text-muted-foreground"}`}>{c}</div>
            ))}
          </div>
          <div className="relative">
            <div className="w-full border border-input rounded-lg px-2 py-1.5 text-xs bg-background min-h-[28px] flex items-center">
              {typed}<span className="animate-pulse">|</span>
            </div>
          </div>
          <AnimatePresence>
            {showAI && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                className="bg-purple-50 border border-purple-200 rounded-xl px-2.5 py-2 text-xs text-purple-800 flex items-center gap-1.5">
                <span>🤖</span>
                <span>AI מעריך: כ-<strong>45 דקות</strong> — מבוסס על ההיסטוריה שלך</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
    },
  },
  {
    id: "calendar",
    emoji: "📅",
    title: "לוח השנה החכם",
    desc: "הלוח מציג את כל המשימות בתצוגה יומית או שבועית, ומסמן אוטומטית " + g("מתי את פנויה ומתי עסוקה.", "מתי אתה פנוי ומתי עסוק."),
    MockScreen: () => {
      const hours = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00"];
      const events = [
        { hour: 0, label: "שיעור מתמטיקה", color: "bg-blue-100 border-blue-300 text-blue-800" },
        { hour: 2, label: "📚 סיכום פרק 3", color: "bg-primary/10 border-primary/30 text-primary" },
        { hour: 4, label: "הפסקה", color: "bg-yellow-50 border-yellow-200 text-yellow-700" },
      ];
      return (
        <div className="bg-card rounded-2xl border border-border overflow-hidden text-right" dir="rtl">
          <div className="bg-secondary px-3 py-2 text-xs font-bold border-b border-border flex gap-3">
            <span className="text-primary border-b-2 border-primary pb-0.5">יומי</span>
            <span className="text-muted-foreground">שבועי</span>
          </div>
          <div className="p-2 space-y-1">
            {hours.map((h, i) => {
              const ev = events.find(e => e.hour === i);
              return (
                <div key={i} className="flex gap-2 items-center">
                  <span className="text-[10px] text-muted-foreground w-10 shrink-0">{h}</span>
                  {ev
                    ? <motion.div initial={{ scaleX: 0.4, opacity: 0 }} animate={{ scaleX: 1, opacity: 1 }}
                        transition={{ delay: i * 0.15 }}
                        className={`flex-1 text-[10px] px-2 py-1 rounded-md border font-medium origin-right ${ev.color}`}>
                        {ev.label}
                      </motion.div>
                    : <div className="flex-1 h-5 rounded-md border border-dashed border-border/50" />
                  }
                </div>
              );
            })}
          </div>
        </div>
      );
    },
  },
  {
    id: "tasks",
    emoji: "📋",
    title: "רשימת המשימות",
    desc: "כאן רואים את כל המשימות הפעילות. אפשר לסמן כ\"בוצע\", לראות פרטים, ולעקוב אחרי מה שנשאר.",
    MockScreen: () => {
      const [done, setDone] = useState(false);
      useEffect(() => {
        const t = setTimeout(() => setDone(true), 1200);
        return () => clearTimeout(t);
      }, []);
      const tasks = [
        { label: "📚 סיכום פרק 3", urg: "🔴 דחוף", done: done },
        { label: "💻 פרויקט Node.js", urg: "🟡 בינוני", done: false },
        { label: "🏃 אימון שבועי", urg: "🟢 נמוך", done: false },
      ];
      return (
        <div className="bg-card rounded-2xl border border-border p-2 space-y-1.5 text-right" dir="rtl">
          {tasks.map((t, i) => (
            <motion.div key={i} animate={t.done ? { opacity: 0.5 } : { opacity: 1 }}
              className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs ${t.done ? "border-green-200 bg-green-50" : "border-border bg-secondary"}`}>
              <motion.div animate={t.done ? { scale: [1, 1.3, 1], backgroundColor: "#22c55e" } : {}}
                className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${t.done ? "border-green-500 bg-green-500" : "border-border"}`}>
                {t.done && <span className="text-white text-[8px]">✓</span>}
              </motion.div>
              <span className={`flex-1 font-medium ${t.done ? "line-through text-muted-foreground" : ""}`}>{t.label}</span>
              <span className="text-[10px]">{t.urg}</span>
            </motion.div>
          ))}
        </div>
      );
    },
  },
  {
    id: "results",
    emoji: "📊",
    title: "דף הביצועים",
    desc: "בסוף השבוע — נכנסים לביצועים ורואים דיוק הערכות, כמה שעות עבדת, ואיזה קטגוריות לוקחות לך הכי הרבה זמן.",
    MockScreen: () => (
      <div className="bg-card rounded-2xl border border-border p-3 text-right space-y-2" dir="rtl">
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { val: "12", label: "משימות הושלמו", color: "text-green-600" },
            { val: "87%", label: "דיוק הערכות", color: "text-primary" },
            { val: "23h", label: "זמן עבודה", color: "text-orange-500" },
          ].map((s, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.2 }}
              className="bg-secondary rounded-xl p-2 text-center">
              <div className={`text-lg font-bold ${s.color}`}>{s.val}</div>
              <div className="text-[9px] text-muted-foreground leading-tight">{s.label}</div>
            </motion.div>
          ))}
        </div>
        <div className="space-y-1">
          {[
            { label: "📚 לימודים", pct: 72, color: "bg-blue-400" },
            { label: "💼 עבודה", pct: 48, color: "bg-purple-400" },
            { label: "🏃 ספורט", pct: 30, color: "bg-green-400" },
          ].map((b, i) => (
            <div key={i} className="flex items-center gap-2 text-[10px]">
              <span className="w-16 shrink-0">{b.label}</span>
              <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                <motion.div initial={{ width: 0 }} animate={{ width: `${b.pct}%` }} transition={{ delay: 0.3 + i * 0.15, duration: 0.6 }}
                  className={`h-full rounded-full ${b.color}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "invites",
    emoji: "👥",
    title: "זימונים קבוצתיים",
    desc: "משימות משותפות! כשמזמינים מישהו, המערכת בודקת אוטומטית מתי שני הצדדים פנויים ושולחת מועד מוצע. אם הצד השני מציע מועד אחר — מקבלים ניתוח של מה ישתנה בלוז.",
    MockScreen: () => {
      const [step, setStep] = useState(0);
      useEffect(() => {
        const t = setInterval(() => setStep(s => (s + 1) % 3), 1800);
        return () => clearInterval(t);
      }, []);
      return (
        <div className="bg-card rounded-2xl border border-border p-3 space-y-2 text-right" dir="rtl">
          <div className="text-xs font-bold text-muted-foreground flex items-center gap-1">
            <MessageCircle className="w-3 h-3" /> זימונים קבוצתיים
          </div>
          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div key="invite" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="bg-primary/10 border border-primary/30 rounded-xl px-3 py-2 text-xs">
                <p className="font-semibold text-primary">דנה הזמינה אותך למשימה</p>
                <p className="text-foreground/80">"סיכום פרק 3"</p>
                <p className="text-primary/70 flex items-center gap-1 mt-1"><Clock className="w-3 h-3" /> מוצע: ראשון 14:00–15:30</p>
                <div className="flex gap-1.5 mt-2">
                  <div className="bg-green-600 rounded-lg px-2 py-1 text-white text-[10px] flex items-center gap-1"><Check className="w-3 h-3" /> קבל</div>
                  <div className="bg-secondary border border-border rounded-lg px-2 py-1 text-[10px]">הצעת מועד אחר</div>
                </div>
              </motion.div>
            )}
            {step === 1 && (
              <motion.div key="alt" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="bg-yellow-950/40 border border-yellow-600/40 rounded-xl px-3 py-2 text-xs">
                <p className="font-semibold text-yellow-300">יוסי הציע מועד חלופי</p>
                <p className="text-yellow-200">שני 10:00–11:30</p>
                <div className="mt-1.5 text-[10px] text-orange-300">⚠️ "פרויקט Node.js" יידחה אחרי הדד-ליין</div>
                <div className="flex gap-1.5 mt-2">
                  <div className="bg-green-600 rounded-lg px-2 py-1 text-white text-[10px]">אישור בכל זאת</div>
                  <div className="bg-secondary border border-border rounded-lg px-2 py-1 text-[10px]">הצעת מועד אחר</div>
                </div>
              </motion.div>
            )}
            {step === 2 && (
              <motion.div key="chat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="space-y-1.5">
                <div className="flex justify-start"><div className="bg-primary text-primary-foreground rounded-2xl px-2.5 py-1.5 text-[10px] max-w-[70%]">✅ אישרתי את המועד!</div></div>
                <div className="flex justify-end"><div className="bg-secondary rounded-2xl px-2.5 py-1.5 text-[10px] max-w-[70%]">🎉 מעולה, נתראה ביום שני</div></div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
    },
  },
  {
    id: "settings",
    emoji: "⚙️",
    title: "הגדרות אישיות",
    desc: "פה מגדירים שעות פעילות לכל יום, ימים חסומים, אילוצים קבועים (שיעורים, ישיבות) והפסקות — כדי שהלוז יתאים בדיוק לחיים שלך.",
    MockScreen: () => (
      <div className="bg-card rounded-2xl border border-border p-3 text-right space-y-2" dir="rtl">
        <div className="text-xs font-bold mb-1">📅 שעות פעילות</div>
        {[
          { day: "ראשון", from: "08:00", to: "22:00", active: true },
          { day: "שני", from: "08:00", to: "22:00", active: true },
          { day: "שבת", from: "", to: "", active: false },
        ].map((d, i) => (
          <div key={i} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs ${d.active ? "border-primary/30 bg-primary/5" : "border-border bg-secondary opacity-60"}`}>
            <span className="flex-1 font-medium">{d.day}</span>
            {d.active
              ? <span className="text-muted-foreground">{d.from} – {d.to}</span>
              : <span className="text-muted-foreground">חופשי</span>
            }
            <div className={`w-7 h-4 rounded-full ${d.active ? "bg-primary" : "bg-border"} relative`}>
              <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-all ${d.active ? "right-0.5" : "left-0.5"}`} />
            </div>
          </div>
        ))}
      </div>
    ),
  },
];

function PulsingCard({ color, label, sub }) {
  return (
    <motion.div animate={{ scale: [1, 1.02, 1] }} transition={{ repeat: Infinity, duration: 2 }}
      className={`px-2.5 py-2 rounded-xl border ${color} text-xs`}>
      <div className="font-semibold">{label}</div>
      <div className="text-muted-foreground text-[10px]">{sub}</div>
    </motion.div>
  );
}

function FakeCard({ label, sub }) {
  return (
    <div className="px-2.5 py-2 rounded-xl border border-border bg-card text-xs">
      <div className="font-medium">{label}</div>
      <div className="text-muted-foreground text-[10px]">{sub}</div>
    </div>
  );
}

// Steps that include student-only ones — filtered at render time
const URGENCY_STEP = {
  id: "urgency",
  emoji: "🔥",
  title: "רמות דחיפות — מה ההבדל?",
  desc: "כשיוצרים משימה בוחרים רמת דחיפות. זה משפיע ישירות על סדר העדיפויות בלוז האוטומטי:\n\n🔴 גבוהה — המשימה קריטית ויש לבצע אותה בהקדם. המערכת תתזמן אותה ראשונה ביום.\n\n🟡 בינונית — משימה חשובה שאפשר לתזמן בגמישות יחסית.\n\n🟢 נמוכה — משימה שאפשר לדחות לימים הבאים אם אין מקום.",
  MockScreen: () => {
    const levels = [
      { color: "bg-red-900/40 border-red-500/60 text-red-300", label: "🔴 גבוהה", sub: "תתוזמן ראשונה" },
      { color: "bg-yellow-900/40 border-yellow-500/60 text-yellow-300", label: "🟡 בינונית", sub: "תזמון גמיש" },
      { color: "bg-green-900/40 border-green-500/60 text-green-300", label: "🟢 נמוכה", sub: "ניתן לדחות" },
    ];
    return (
      <div className="bg-card rounded-2xl border border-border p-3 space-y-2 text-right" dir="rtl">
        <div className="text-xs font-bold text-muted-foreground mb-1">⚡ דחיפות משפיעה על סדר התזמון</div>
        {levels.map((l, i) => (
          <motion.div key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.2 }}
            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${l.color}`}>
            <span className="font-bold">{l.label}</span>
            <span className="opacity-80">{l.sub}</span>
          </motion.div>
        ))}
      </div>
    );
  },
};

const TIMETABLE_STEP = {
  id: "timetable",
  emoji: "🗓️",
  title: "מערכת שעות (לסטודנטים)",
  desc: "באזור 'מערכת שעות' בהגדרות ניתן להזין את שיעורי הקבע שלך (לדוגמה: מתמטיקה ב, 10:00–12:00). המערכת תדע לא לתזמן משימות בזמנים אלו, כך שהלוז יתאים לשעות הלימודים שלך.",
  MockScreen: () => (
    <div className="bg-card rounded-2xl border border-border p-3 text-right space-y-2" dir="rtl">
      <div className="text-xs font-bold text-muted-foreground">🗓️ מערכת שעות — שיעורי קבע</div>
      {[
        { name: "מתמטיקה", day: "ראשון", time: "08:00–10:00", color: "bg-blue-900/40 border-blue-500/50 text-blue-300" },
        { name: "אנגלית", day: "שני", time: "10:00–12:00", color: "bg-purple-900/40 border-purple-500/50 text-purple-300" },
        { name: "היסטוריה", day: "רביעי", time: "14:00–16:00", color: "bg-green-900/40 border-green-500/50 text-green-300" },
      ].map((s, i) => (
        <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.2 }}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${s.color}`}>
          <span className="flex-1 font-medium">{s.name}</span>
          <span className="opacity-80">{s.day}</span>
          <span className="opacity-80">{s.time}</span>
        </motion.div>
      ))}
      <div className="text-[10px] text-muted-foreground mt-1">✅ משימות לא יתוזמנו בשעות אלו</div>
    </div>
  ),
};

export default function TourGuide({ open, onClose, userId, profileType }) {
  // Build step list dynamically — add urgency always, timetable only for students
  const steps = React.useMemo(() => {
    const base = [...STEPS];
    // Insert urgency step after "tasks" step
    const tasksIdx = base.findIndex(s => s.id === "tasks");
    base.splice(tasksIdx + 1, 0, URGENCY_STEP);
    // Insert timetable step before "settings" step — only for students
    if (profileType === "student") {
      const settingsIdx = base.findIndex(s => s.id === "settings");
      base.splice(settingsIdx, 0, TIMETABLE_STEP);
    }
    return base;
  }, [profileType]);

  const [step, setStep] = useState(0);
  const current = steps[step];
  const isLast = step === steps.length - 1;

  const handleClose = () => {
    setStep(0);
    const key = `loozit_tour_done_${userId || "guest"}`;
    localStorage.setItem(key, "1");
    onClose();
  };

  // Reset mock animations on step change
  const [mockKey, setMockKey] = useState(0);
  const goTo = (n) => { setStep(n); setMockKey(k => k + 1); };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent dir="rtl" className="max-w-md rounded-3xl p-0 overflow-hidden">
        {/* Progress bar */}
        <div className="h-1.5 bg-border">
          <motion.div className="h-full bg-primary" animate={{ width: `${((step + 1) / steps.length) * 100}%` }} transition={{ duration: 0.3 }} />
        </div>

        <div className="p-5">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{current.emoji}</span>
              <h2 className="text-base font-bold font-heading">{current.title}</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{step + 1}/{steps.length}</span>
              <button onClick={handleClose} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Animated mock screen */}
          <AnimatePresence mode="wait">
            <motion.div key={`mock-${step}-${mockKey}`}
              initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.25 }}
              className="mb-4">
              <current.MockScreen />
            </motion.div>
          </AnimatePresence>

          {/* Description */}
          <p className="text-sm text-muted-foreground leading-relaxed mb-5">{current.desc}</p>

          {/* Dot indicators */}
          <div className="flex justify-center gap-1.5 mb-4">
            {steps.map((_, i) => (
              <button key={i} onClick={() => goTo(i)}
                className={`rounded-full transition-all ${i === step ? "w-5 h-2 bg-primary" : "w-2 h-2 bg-border hover:bg-muted-foreground"}`} />
            ))}
          </div>

          {/* Navigation */}
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="outline" className="rounded-xl h-9" onClick={() => goTo(step - 1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            )}
            {isLast ? (
              <Button className="flex-1 rounded-xl h-9 font-bold" onClick={handleClose}>
                 בואו נתחיל! 🚀
              </Button>
            ) : (
              <Button className="flex-1 rounded-xl h-9" onClick={() => goTo(step + 1)}>
                הבא <ChevronLeft className="w-4 h-4 mr-1" />
              </Button>
            )}
          </div>

          {!isLast && (
            <button onClick={handleClose} className="w-full text-center text-xs text-muted-foreground mt-3 hover:underline">
              דלג על ההדרכה
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}