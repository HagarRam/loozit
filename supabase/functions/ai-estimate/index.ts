// Loozit — שרת ביניים להערכת זמן משימות עם Gemini
//
// למה שרת ביניים?
// * מפתח ה-API של Gemini נשמר כסוד בשרת ולא מגיע לדפדפן של אף משתמש.
// * הפרומפט נבנה כאן, לא בדפדפן — אי אפשר להשתמש בפונקציה כ"צ'אט חינמי" על חשבונך.
// * יש מגבלת שימוש יומית לכל משתמש (DAILY_LIMIT).
//
// סודות שצריך להגדיר (Supabase Dashboard → Edge Functions → Secrets):
//   GEMINI_API_KEY   — המפתח מ-Google AI Studio
//   GEMINI_MODEL     — אופציונלי, ברירת מחדל gemini-3.1-flash-lite
//   DAILY_LIMIT      — אופציונלי, ברירת מחדל 20 הערכות ליום למשתמש
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY מוגדרים אוטומטית.

import { createClient } from "npm:@supabase/supabase-js@2";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.1-flash-lite";
const DAILY_LIMIT = Number(Deno.env.get("DAILY_LIMIT") ?? "20");
const MAX_FILE_BYTES = 12 * 1024 * 1024; // Gemini מקבל עד ~20MB בבקשה אחת (אחרי base64)
const GEMINI_MIME = /^(application\/pdf|image\/(png|jpeg|webp|heic|heif)|text\/.+)$/;

const clip = (s: unknown, n: number) => (typeof s === "string" ? s.slice(0, n) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return json({ error: "שרת ה-AI עוד לא הוגדר" }, 500);

  // --- זיהוי המשתמש ---
  const authHeader = req.headers.get("Authorization") ?? "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const { data: { user } } = await userClient.auth.getUser(token);
  if (!user) return json({ error: "צריך להתחבר" }, 401);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // --- מגבלה יומית ---
  const today = new Date().toISOString().slice(0, 10);
  const { data: usage } = await admin
    .from("ai_usage").select("count").eq("user_id", user.id).eq("day", today).maybeSingle();
  const used = usage?.count ?? 0;
  if (used >= DAILY_LIMIT) {
    return json({ error: `הגעת למכסת ${DAILY_LIMIT} הערכות AI להיום. ההערכה לפי ההיסטוריה שלך עדיין עובדת.` }, 429);
  }

  // --- קלט ---
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "בקשה לא תקינה" }, 400); }

  const categoryName = clip(body.categoryName, 100);
  const title = clip(body.title, 200) || "לא צוין";
  const notes = clip(body.notes, 1500) || "אין";
  const history = Array.isArray(body.history)
    ? body.history.slice(0, 10).map((h: any) =>
        `"${clip(h?.title, 120)}": הוערך ${Number(h?.estimated) || 0} דק', לקח בפועל ${Number(h?.actual) || 0} דק'`)
    : [];
  const filePath = typeof body.filePath === "string" ? body.filePath : "";

  const parts: Record<string, unknown>[] = [];
  let fileNote = "";

  if (filePath) {
    // רק קבצים מהתיקייה של המשתמש עצמו
    if (!filePath.startsWith(`${user.id}/`)) return json({ error: "אין גישה לקובץ" }, 403);
    const { data: blob, error } = await admin.storage.from("attachments").download(filePath);
    if (error || !blob) return json({ error: "לא הצלחתי לקרוא את הקובץ" }, 400);
    const mime = blob.type || "application/octet-stream";
    if (blob.size <= MAX_FILE_BYTES && GEMINI_MIME.test(mime)) {
      parts.push({ inline_data: { mime_type: mime, data: encodeBase64(new Uint8Array(await blob.arrayBuffer())) } });
      fileNote = "מצורף קובץ המשימה — נתחי את אורכו ומורכבותו.";
    } else {
      fileNote = `מצורף קובץ (${filePath.split("/").pop()}) שלא ניתן לנתח ישירות — העריכי לפי השם וההערות.`;
    }
  }

  const prompt = `את עוזרת להערכת זמן משימות לימודים ועבודה.
העריכי כמה דקות ייקח לבצע את המשימה, באופן ריאלי (לא אופטימי).

קטגוריה: ${categoryName}
שם המשימה: ${title}
הערות: ${notes}
${fileNote}
${history.length ? `היסטוריית ביצועים של המשתמש בקטגוריה הזו:\n${history.join("\n")}` : ""}

החזירי מספר דקות שלם והסבר קצר (משפט אחד או שניים) בעברית.`;

  parts.unshift({ text: prompt });

  const geminiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              minutes: { type: "INTEGER" },
              explanation: { type: "STRING" },
            },
            required: ["minutes", "explanation"],
          },
        },
      }),
    },
  );

  if (!geminiRes.ok) {
    console.error("Gemini error", geminiRes.status, await geminiRes.text());
    return json({ error: "שירות ה-AI לא זמין כרגע. אפשר להזין זמן ידנית." }, 502);
  }

  let result: { minutes: number; explanation: string };
  try {
    const out = await geminiRes.json();
    result = JSON.parse(out.candidates[0].content.parts[0].text);
  } catch {
    return json({ error: "תשובת ה-AI לא הייתה תקינה. נסו שוב." }, 502);
  }

  const minutes = Math.max(5, Math.min(60 * 24 * 7, Math.round(Number(result.minutes) || 0)));

  await admin.from("ai_usage").upsert({ user_id: user.id, day: today, count: used + 1 });

  return json({
    minutes,
    explanation: clip(result.explanation, 400),
    remaining_today: DAILY_LIMIT - used - 1,
  });
});
