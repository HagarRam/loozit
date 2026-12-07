import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.auth.resetPasswordRequest(email);
    } catch {
      // מציגים הצלחה בכל מקרה, כדי לא לחשוף אילו אימיילים רשומים
    } finally {
      setLoading(false);
      setSent(true);
    }
  };

  return (
    <AuthLayout
      title="איפוס סיסמה"
      subtitle="נשלח קישור לבחירת סיסמה חדשה"
      footer={<Link to="/login" className="text-primary font-medium hover:underline">→ חזרה להתחברות</Link>}
    >
      {sent ? (
        <p className="text-sm text-center leading-relaxed">
          אם קיים חשבון עם האימייל הזה, קישור לאיפוס יגיע בדקות הקרובות.
          <br />
          <span className="text-muted-foreground">כדאי לבדוק גם בתיקיית הספאם.</span>
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">אימייל</Label>
            <Input id="email" type="email" dir="ltr" autoComplete="email" autoFocus placeholder="you@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" required />
          </div>
          <Button type="submit" className="w-full h-12 font-bold" disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "שליחת קישור לאיפוס"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
