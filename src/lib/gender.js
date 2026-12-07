// לשון פנייה: Loozit פונה לכל משתמש/ת בלשון שבחר/ה (את / אתה).
// הבחירה נשמרת בהגדרות המשתמש ובמכשיר, ומשמשת בכל הטקסטים שמדברים ישירות אל המשתמש.
// כפתורים ופעולות כתובים בלשון ניטרלית (שמירה, הוספה, שליחה) ולא צריכים את זה.

const KEY = "loozit_gender";
let current = (typeof localStorage !== "undefined" && localStorage.getItem(KEY)) || "female";

export function getGender() {
  return current;
}

export function setGender(value) {
  if (value !== "female" && value !== "male") return;
  current = value;
  try { localStorage.setItem(KEY, value); } catch { /* ignore */ }
}

// g("בחרי", "בחר") → לפי לשון הפנייה של המשתמש
export const g = (feminine, masculine) => (current === "male" ? masculine : feminine);
