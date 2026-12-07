// שכבת הגישה לשרת של Loozit.
// מחליפה את ה-SDK של Base44 עם אותו ממשק (entities / auth / integrations),
// כך שהקוד בשאר האפליקציה כמעט לא השתנה. מאחורי הקלעים: Supabase.
import { createClient } from "@supabase/supabase-js";

import { demoApi, demoSupabase } from "./demo";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// בלי פרטי Supabase בקובץ .env — האפליקציה רצה במצב הדגמה (נתונים בדפדפן בלבד)
export const IS_DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY;

export const supabase = IS_DEMO
  ? demoSupabase
  : createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
    });

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const fail = (error, fallback) => {
  if (!error) return;
  throw new ApiError(error.message || fallback || "שגיאה בתקשורת עם השרת", error.status || error.code);
};

// ---------- entities ----------
// sort: "-created_date" (יורד) או "created_date" (עולה), כמו ב-Base44
function applySort(query, sort) {
  if (!sort) return query.order("created_date", { ascending: false });
  const desc = sort.startsWith("-");
  return query.order(desc ? sort.slice(1) : sort, { ascending: !desc });
}

function makeEntity(table) {
  return {
    async list(sort, limit) {
      let q = applySort(supabase.from(table).select("*"), sort);
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      fail(error);
      return data;
    },
    async filter(where = {}, sort, limit) {
      let q = supabase.from(table).select("*");
      for (const [key, value] of Object.entries(where)) {
        q = value === null ? q.is(key, null) : q.eq(key, value);
      }
      q = applySort(q, sort);
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      fail(error);
      return data;
    },
    async get(id) {
      const { data, error } = await supabase.from(table).select("*").eq("id", id).single();
      fail(error);
      return data;
    },
    async create(record) {
      const { data, error } = await supabase.from(table).insert(record).select().single();
      fail(error);
      return data;
    },
    async bulkCreate(records) {
      const { data, error } = await supabase.from(table).insert(records).select();
      fail(error);
      return data;
    },
    async update(id, changes) {
      const { data, error } = await supabase.from(table).update(changes).eq("id", id).select().single();
      fail(error);
      return data;
    },
    async delete(id) {
      const { error } = await supabase.from(table).delete().eq("id", id);
      fail(error);
    },
    // האזנה לשינויים בזמן אמת. מחזיר פונקציה לביטול ההאזנה.
    subscribe(callback) {
      const typeMap = { INSERT: "create", UPDATE: "update", DELETE: "delete" };
      const channel = supabase
        .channel(`${table}-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table }, (payload) => {
          const data = payload.eventType === "DELETE" ? payload.old : payload.new;
          callback({ type: typeMap[payload.eventType], id: data?.id, data });
        })
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    },
  };
}

const entities = {
  Category: makeEntity("categories"),
  Task: makeEntity("tasks"),
  Todo: makeEntity("todos"),
  UserSettings: makeEntity("user_settings"),
  TaskInvite: makeEntity("task_invites"),
  InviteMessage: makeEntity("invite_messages"),
  Feedback: makeEntity("feedback"),
};

// ---------- auth ----------
const toUser = (u) =>
  u && {
    id: u.id,
    email: u.email,
    full_name: u.user_metadata?.full_name || "",
    role: u.app_metadata?.role || "user",
  };

const auth = {
  async me() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new ApiError("לא מחובר/ת", 401);
    return toUser(session.user);
  },
  async isAuthenticated() {
    const { data: { session } } = await supabase.auth.getSession();
    return !!session;
  },
  async loginViaEmailPassword(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const msg = /confirm/i.test(error.message)
        ? "האימייל עדיין לא אומת. בדקו את תיבת הדואר."
        : "אימייל או סיסמה שגויים";
      throw new ApiError(msg, error.status);
    }
    return toUser(data.user);
  },
  async register({ email, password }) {
    const { data, error } = await supabase.auth.signUp({ email, password });
    fail(error, "ההרשמה נכשלה");
    // Supabase לא מחזיר שגיאה על אימייל קיים — מזהים לפי identities ריק
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new ApiError("User already registered", 409);
    }
    return toUser(data.user);
  },
  async verifyOtp({ email, otpCode }) {
    const { data, error } = await supabase.auth.verifyOtp({ email, token: otpCode, type: "email" });
    if (error) throw new ApiError("קוד אימות שגוי או שפג תוקפו", error.status);
    return { access_token: data.session?.access_token, user: toUser(data.user) };
  },
  setToken() {
    // Supabase שומר את ההתחברות לבד — נשאר לתאימות עם הקוד הקיים
  },
  async resendOtp(email) {
    const { error } = await supabase.auth.resend({ type: "signup", email });
    fail(error, "שליחה נכשלה");
  },
  async updateMe(fields) {
    const { data, error } = await supabase.auth.updateUser({ data: fields });
    fail(error);
    return toUser(data.user);
  },
  async resetPasswordRequest(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    fail(error);
  },
  async resetPassword({ newPassword }) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    fail(error, "עדכון הסיסמה נכשל");
  },
  async logout(redirectUrl) {
    await supabase.auth.signOut();
    if (redirectUrl) window.location.href = redirectUrl;
  },
  redirectToLogin() {
    window.location.href = "/login";
  },
};

// ---------- קבצים ו-AI ----------
const SIGNED_URL_SECONDS = 60 * 60 * 24 * 365 * 5; // 5 שנים

const integrations = {
  Core: {
    // מעלה קובץ לתיקייה פרטית של המשתמש ומחזיר קישור חתום
    async UploadFile({ file }) {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new ApiError("לא מחובר/ת", 401);
      const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
      const path = `${session.user.id}/${Date.now()}-${safeName}`;
      const { error } = await supabase.storage.from("attachments").upload(path, file, { contentType: file.type });
      fail(error, "העלאת הקובץ נכשלה");
      const { data, error: urlError } = await supabase.storage
        .from("attachments")
        .createSignedUrl(path, SIGNED_URL_SECONDS);
      fail(urlError);
      return { file_url: data.signedUrl, file_path: path };
    },
  },
};

// הערכת זמן משימה עם Gemini — דרך שרת הביניים (המפתח לא נחשף לדפדפן)
const ai = {
  async estimateTask({ categoryName, title, notes, history, filePath }) {
    const { data, error } = await supabase.functions.invoke("ai-estimate", {
      body: { categoryName, title, notes, history, filePath },
    });
    if (error) {
      let message = "הערכת ה-AI לא זמינה כרגע. אפשר להזין זמן ידנית.";
      try {
        const body = await error.context?.json?.();
        if (body?.error) message = body.error;
      } catch { /* ignore */ }
      throw new ApiError(message, error.context?.status);
    }
    return data; // { minutes, explanation, remaining_today }
  },
};

// ---------- פונקציות שרת לחיפוש משתמשים ----------
const users = {
  async findByEmail(email) {
    const { data, error } = await supabase.rpc("find_user_by_email", { p_email: email });
    fail(error);
    return data?.[0] || null;
  },
  async availability(userId, date) {
    const { data, error } = await supabase.rpc("get_user_availability", { p_user_id: userId, p_date: date });
    fail(error);
    return data || "available";
  },
};

export const api = IS_DEMO ? demoApi : { entities, auth, integrations, ai, users };
