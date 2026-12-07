import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.auth.loginViaEmailPassword(email, password);
      window.location.href = "/";
    } catch (err) {
      setError(err.message || "אימייל או סיסמה שגויים");
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="ברוכים הבאים ל-Loozit"
      subtitle="הלוז שמסתדר לבד"
      showTagline
      footer={
        <>
          אין עדיין חשבון?{" "}
          <Link to="/register" className="text-primary font-medium hover:underline">ליצירת חשבון</Link>
        </>
      }
    >
      {error && <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">אימייל</Label>
          <Input id="email" type="email" dir="ltr" autoComplete="email" autoFocus placeholder="you@example.com"
            value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" required />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">סיסמה</Label>
            <Link to="/forgot-password" className="text-xs text-primary hover:underline">שכחתי סיסמה</Link>
          </div>
          <Input id="password" type="password" dir="ltr" autoComplete="current-password" placeholder="••••••••"
            value={password} onChange={(e) => setPassword(e.target.value)} className="h-12" required />
        </div>
        <Button type="submit" className="w-full h-12 font-bold text-base" disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "כניסה"}
        </Button>
      </form>
    </AuthLayout>
  );
}
