import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, supabase } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";

const passwordRules = [
  { test: (p) => p.length >= 8, label: "לפחות 8 תווים" },
  { test: (p) => /[A-Za-z]/.test(p), label: "לפחות אות אחת באנגלית" },
  { test: (p) => /[0-9]/.test(p), label: "לפחות מספר אחד" },
];

export default function ResetPassword() {
  // הקישור מהמייל מתחבר אוטומטית (Supabase מזהה אותו בכתובת). מחכים לזה רגע.
  const [status, setStatus] = useState("checking"); // checking | ready | invalid
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let done = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN")) {
        done = true;
        setStatus("ready");
      }
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) { done = true; setStatus("ready"); }
    });
    const t = setTimeout(() => { if (!done) setStatus("invalid"); }, 4000);
    return () => { subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!passwordRules.every((r) => r.test(newPassword))) { setError("הסיסמה לא עומדת בדרישות"); return; }
    if (newPassword !== confirmPassword) { setError("הסיסמאות לא תואמות"); return; }
    setLoading(true);
    try {
      await api.auth.resetPassword({ newPassword });
      window.location.href = "/";
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (status === "checking") {
    return (
      <AuthLayout title="רגע אחד...">
        <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      </AuthLayout>
    );
  }

  if (status === "invalid") {
    return (
      <AuthLayout
        title="הקישור לא תקין"
        subtitle="ייתכן שפג תוקפו או שכבר השתמשו בו"
        footer={<Link to="/forgot-password" className="text-primary font-medium hover:underline">שליחת קישור חדש</Link>}
      >
        <p className="text-sm text-center">קישורי איפוס תקפים לזמן קצר. אפשר לבקש קישור חדש בלחיצה למטה.</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="סיסמה חדשה" subtitle="בחירת סיסמה חדשה לחשבון">
      {error && <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">סיסמה חדשה</Label>
          <Input id="password" type="password" autoComplete="new-password" autoFocus
            value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="h-12" required />
          {newPassword && (
            <div className="space-y-1 mt-1">
              {passwordRules.map((r) => (
                <div key={r.label} className={`text-xs ${r.test(newPassword) ? "text-green-600" : "text-muted-foreground"}`}>
                  {r.test(newPassword) ? "✓" : "○"} {r.label}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">אימות סיסמה</Label>
          <Input id="confirm" type="password" autoComplete="new-password"
            value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="h-12" required />
        </div>
        <Button type="submit" className="w-full h-12 font-bold" disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "שמירת הסיסמה"}
        </Button>
      </form>
    </AuthLayout>
  );
}
