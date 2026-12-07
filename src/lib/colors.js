export const COLOR_MAP = {
  blue: { bg: "bg-blue-200", border: "border-blue-400", text: "text-blue-800", dot: "bg-blue-600" },
  green: { bg: "bg-green-200", border: "border-green-400", text: "text-green-800", dot: "bg-green-600" },
  yellow: { bg: "bg-yellow-200", border: "border-yellow-400", text: "text-yellow-800", dot: "bg-yellow-600" },
  red: { bg: "bg-red-200", border: "border-red-400", text: "text-red-800", dot: "bg-red-600" },
  purple: { bg: "bg-purple-200", border: "border-purple-400", text: "text-purple-800", dot: "bg-purple-600" },
  orange: { bg: "bg-orange-200", border: "border-orange-400", text: "text-orange-800", dot: "bg-orange-600" },
  pink: { bg: "bg-pink-200", border: "border-pink-400", text: "text-pink-800", dot: "bg-pink-600" },
  gray: { bg: "bg-stone-200", border: "border-stone-400", text: "text-stone-700", dot: "bg-stone-500" },
};

export const COLOR_KEYS = Object.keys(COLOR_MAP);

export const getColor = (key) => COLOR_MAP[key] || COLOR_MAP.gray;

export const URGENCY = {
  low: { label: "נמוכה 🟢", short: "נמוך", weight: 1 },
  medium: { label: "בינוני 🟡", short: "בינוני", weight: 2 },
  high: { label: "דחוף 🔴", short: "דחוף", weight: 3 },
};

export const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

export const DEFAULT_DAY_HOURS = {
  0: { active: true, start: "08:00", end: "22:00" },
  1: { active: true, start: "08:00", end: "22:00" },
  2: { active: true, start: "08:00", end: "22:00" },
  3: { active: true, start: "08:00", end: "22:00" },
  4: { active: true, start: "08:00", end: "22:00" },
  5: { active: true, start: "09:00", end: "18:00" },
  6: { active: false, start: "09:00", end: "18:00" },
};

// Student: max 10 categories, no exams/quizzes
export const DEFAULT_CATEGORIES = [
  { name: "השלמת שיעור", emoji: "📚", color: "blue", default_minutes: 60, profile_type: "student" },
  { name: "שיעורי בית", emoji: "📝", color: "yellow", default_minutes: 60, profile_type: "student" },
  { name: "עבודה כתובה", emoji: "✍️", color: "purple", default_minutes: 180, profile_type: "student" },
  { name: "עבודה בצוות", emoji: "👥", color: "green", default_minutes: 120, profile_type: "student" },
  { name: "תרגולים", emoji: "🔁", color: "orange", default_minutes: 45, profile_type: "student" },
  { name: "קריאת חומר", emoji: "📖", color: "pink", default_minutes: 60, profile_type: "student" },
  { name: "סיכומים", emoji: "🗒️", color: "blue", default_minutes: 90, profile_type: "student" },
  { name: "פרויקט", emoji: "🎯", color: "red", default_minutes: 120, profile_type: "student" },
  { name: "הצגה/מצגת", emoji: "🎤", color: "pink", default_minutes: 60, profile_type: "student" },
  { name: "אחר", emoji: "📌", color: "gray", default_minutes: 30, profile_type: "student" },
];

// Worker: work-relevant only
export const WORKER_CATEGORIES = [
  { name: "פגישה", emoji: "🤝", color: "blue", default_minutes: 60, profile_type: "worker" },
  { name: "שיחת טלפון", emoji: "📞", color: "yellow", default_minutes: 30, profile_type: "worker" },
  { name: "פרויקט", emoji: "💻", color: "green", default_minutes: 120, profile_type: "worker" },
  { name: "אדמיניסטרציה", emoji: "📁", color: "purple", default_minutes: 45, profile_type: "worker" },
  { name: "כתיבת דוח", emoji: "📊", color: "orange", default_minutes: 90, profile_type: "worker" },
  { name: "מחקר ותכנון", emoji: "🔍", color: "red", default_minutes: 60, profile_type: "worker" },
  { name: "למידה מקצועית", emoji: "📖", color: "pink", default_minutes: 60, profile_type: "worker" },
  { name: "מייל/תכתובות", emoji: "📧", color: "blue", default_minutes: 30, profile_type: "worker" },
  { name: "הדרכה", emoji: "🎓", color: "green", default_minutes: 60, profile_type: "worker" },
  { name: "אחר", emoji: "📌", color: "gray", default_minutes: 30, profile_type: "worker" },
];

export const WORKER_DAY_HOURS = {
  0: { active: true, start: "08:00", end: "17:00" },
  1: { active: true, start: "08:00", end: "17:00" },
  2: { active: true, start: "08:00", end: "17:00" },
  3: { active: true, start: "08:00", end: "17:00" },
  4: { active: true, start: "08:00", end: "17:00" },
  5: { active: false, start: "09:00", end: "14:00" },
  6: { active: false, start: "09:00", end: "14:00" },
};

export function formatMinutes(min) {
  if (!min && min !== 0) return "";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h}ש' ${m}ד'`;
  if (h) return `${h}ש'`;
  return `${m}ד'`;
}