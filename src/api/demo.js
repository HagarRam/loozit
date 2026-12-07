// מצב הדגמה: עובד בלי שרת בכלל. כל הנתונים נשמרים בדפדפן (localStorage).
// נכנס לפעולה אוטומטית כשאין VITE_SUPABASE_URL בקובץ .env.
// מיועד לראות ולנסות את האפליקציה — לא לשימוש אמיתי.

const DB_KEY = "loozit_demo_db";
const SESSION_KEY = "loozit_demo_session";

const load = () => { try { return JSON.parse(localStorage.getItem(DB_KEY)) || {}; } catch { return {}; } };
const save = (db) => localStorage.setItem(DB_KEY, JSON.stringify(db));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now());
const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms));

const getSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; } };
const listeners = new Set();
const emit = (event) => listeners.forEach((fn) => fn(event, getSession()));
const setSession = (user) => {
  if (user) localStorage.setItem(SESSION_KEY, JSON.stringify({ user, access_token: "demo" }));
  else localStorage.removeItem(SESSION_KEY);
  emit(user ? "SIGNED_IN" : "SIGNED_OUT");
};

const sortBy = (rows, sort = "-created_date") => {
  const desc = sort.startsWith("-");
  const key = desc ? sort.slice(1) : sort;
  return [...rows].sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * (desc ? -1 : 1));
};

const subscribers = {};

function makeEntity(table) {
  const rows = () => {
    const me = getSession()?.user?.id;
    return (load()[table] || []).filter((r) => r.created_by_id === me);
  };
  const notify = (type, data) => (subscribers[table] || []).forEach((cb) => cb({ type, id: data?.id, data }));
  return {
    async list(sort, limit) { await wait(); const r = sortBy(rows(), sort); return limit ? r.slice(0, limit) : r; },
    async filter(where = {}, sort, limit) {
      await wait();
      const r = sortBy(rows().filter((row) => Object.entries(where).every(([k, v]) => row[k] === v)), sort);
      return limit ? r.slice(0, limit) : r;
    },
    async get(id) { await wait(); return rows().find((r) => r.id === id) || null; },
    async create(record) {
      await wait();
      const db = load();
      const now = new Date().toISOString();
      const row = { ...record, id: uid(), created_by_id: getSession()?.user?.id, created_date: now, updated_date: now };
      db[table] = [...(db[table] || []), row];
      save(db);
      notify("create", row);
      return row;
    },
    async bulkCreate(records) { const out = []; for (const r of records) out.push(await this.create(r)); return out; },
    async update(id, changes) {
      await wait();
      const db = load();
      let updated = null;
      db[table] = (db[table] || []).map((r) => (r.id === id ? (updated = { ...r, ...changes, updated_date: new Date().toISOString() }) : r));
      save(db);
      notify("update", updated);
      return updated;
    },
    async delete(id) {
      await wait();
      const db = load();
      db[table] = (db[table] || []).filter((r) => r.id !== id);
      save(db);
      notify("delete", { id });
    },
    subscribe(cb) {
      (subscribers[table] ||= []).push(cb);
      return () => { subscribers[table] = subscribers[table].filter((x) => x !== cb); };
    },
  };
}

const toUser = (u) => u && { id: u.id, email: u.email, full_name: u.user_metadata?.full_name || "", role: "user" };
const usersDb = () => load().__users || [];
const saveUser = (user) => { const db = load(); db.__users = [...(db.__users || []).filter((u) => u.id !== user.id), user]; save(db); };
let pendingSignup = null;

export const demoSupabase = {
  auth: {
    async getSession() { return { data: { session: getSession() } }; },
    onAuthStateChange(fn) {
      listeners.add(fn);
      return { data: { subscription: { unsubscribe: () => listeners.delete(fn) } } };
    },
    async signOut() { setSession(null); },
  },
};

export const demoApi = {
  entities: {
    Category: makeEntity("categories"),
    Task: makeEntity("tasks"),
    Todo: makeEntity("todos"),
    UserSettings: makeEntity("user_settings"),
    TaskInvite: makeEntity("task_invites"),
    InviteMessage: makeEntity("invite_messages"),
    Feedback: makeEntity("feedback"),
  },
  auth: {
    async me() {
      const s = getSession();
      if (!s) { const e = new Error("לא מחובר/ת"); e.status = 401; throw e; }
      return toUser(s.user);
    },
    async isAuthenticated() { return !!getSession(); },
    async loginViaEmailPassword(email) {
      await wait(400);
      // בהדגמה כל סיסמה עובדת; אימייל חדש יוצר משתמש
      let user = usersDb().find((u) => u.email === email.toLowerCase());
      if (!user) { user = { id: uid(), email: email.toLowerCase(), user_metadata: {} }; saveUser(user); }
      setSession(user);
      return toUser(user);
    },
    async register({ email }) {
      await wait(400);
      if (usersDb().some((u) => u.email === email.toLowerCase())) throw new Error("User already registered");
      pendingSignup = { id: uid(), email: email.toLowerCase(), user_metadata: {} };
      return toUser(pendingSignup);
    },
    async verifyOtp() {
      await wait(400);
      // בהדגמה כל קוד בן 6 ספרות מתקבל
      if (!pendingSignup) throw new Error("אין הרשמה פעילה — נסו שוב");
      saveUser(pendingSignup);
      setSession(pendingSignup);
      const u = pendingSignup;
      pendingSignup = null;
      return { access_token: "demo", user: toUser(u) };
    },
    setToken() {},
    async resendOtp() { await wait(300); },
    async updateMe(fields) {
      const s = getSession();
      const user = { ...s.user, user_metadata: { ...s.user.user_metadata, ...fields } };
      saveUser(user);
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ...s, user }));
      return toUser(user);
    },
    async resetPasswordRequest() { await wait(300); },
    async resetPassword() { await wait(300); },
    async logout(redirectUrl) { setSession(null); if (redirectUrl) window.location.href = redirectUrl; },
    redirectToLogin() { window.location.href = "/login"; },
  },
  integrations: {
    Core: {
      async UploadFile({ file }) {
        await wait(300);
        return { file_url: URL.createObjectURL(file), file_path: `demo/${file.name}` };
      },
    },
  },
  ai: {
    // הערכה מדומה — בגרסה האמיתית זה Gemini דרך השרת
    async estimateTask({ title = "", notes = "", filePath }) {
      await wait(1200);
      const base = 30 + Math.min(90, (title.length + notes.length) * 2) + (filePath ? 60 : 0);
      const minutes = Math.round(base / 5) * 5;
      return { minutes, explanation: "🧪 הערכה לדוגמה (מצב הדגמה, בלי AI אמיתי)", remaining_today: 20 };
    },
  },
  users: {
    async findByEmail(email) {
      await wait();
      const u = usersDb().find((x) => x.email === email.toLowerCase());
      return u ? { id: u.id, email: u.email, display_name: u.user_metadata?.full_name || u.email } : null;
    },
    async availability() { await wait(); return "available"; },
  },
};
