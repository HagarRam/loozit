import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Bell } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { toast } from "@/components/ui/use-toast";
import AuthLayout from "@/components/AuthLayout";
import { setGender } from "@/lib/gender";

const passwordRules = [
  { test: (p) => p.length >= 8, label: "לפחות 8 תווים" },
  { test: (p) => /[A-Za-z]/.test(p), label: "לפחות אות אחת באנגלית" },
  { test: (p) => /[0-9]/.test(p), label: "לפחות מספר אחד" },
];

function Choice({ selected, onClick, children }) {
  return (
    <button type="button" onClick={onClick}
      className={`rounded-xl border-2 py-3 px-3 text-sm font-semibold transition-all ${
        selected ? "border-primary bg-primary/5 text-primary" : "border-border text-foreground hover:border-primary/40"
      }`}>
      {children}
    </button>
  );
}

export default function Register() {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileType, setProfileType] = useState("student");
  const [gender, setGenderChoice] = useState("female");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState("form"); // form | otp | notifications
  const [otpCode, setOtpCode] = useState("");

  const fem = gender === "female";
  const passwordValid = passwordRules.every((r) => r.test(password));

  const goHome = () => { window.location.href = `/?new_user=1&profile_type=${profileType}`; };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!fullName.trim()) { setError("צריך שם מלא"); return; }
    if (!passwordValid) { setError("הסיסמה לא עומדת בדרישות"); return; }
    if (password !== confirmPassword) { setError("הסיסמאות לא תואמות"); return; }
    setLoading(true);
    try {
      await api.auth.register({ email, password });
      localStorage.setItem("loozit_profile_type", profileType);
      localStorage.setItem("loozit_full_name", fullName.trim());
      setGender(gender);
      setStep("otp");
    } catch (err) {
      const msg = err.message || "";
      if (/already|exist|registered/i.test(msg)) {
        setError("האימייל הזה כבר רשום. אפשר להתחבר או לאפס סיסמה.");
      } else {
        setError(msg || "ההרשמה נכשלה");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setError("");
    setLoading(true);
    try {
      await api.auth.verifyOtp({ email, otpCode });
      await api.auth.updateMe({ full_name: fullName.trim(), gender });
      if ("Notification" in window && Notification.permission === "default") {
        setStep("notifications");
        return;
      }
      goHome();
    } catch (err) {
      setError(err.message || "קוד אימות שגוי");
    } finally {
      setLoading(false);
    }
  };

  const handleNotifAndContinue = async (allow) => {
    if (allow && "Notification" in window) await Notification.requestPermission();
    goHome();
  };

  const handleResend = async () => {
    setError("");
    try {
      await api.auth.resendOtp(email);
      toast({ title: "קוד חדש נשלח", description: "כדאי לבדוק גם בתיקיית הספאם." });
    } catch (err) {
      setError(err.message || "שליחה נכשלה");
    }
  };

  if (step === "notifications") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4" dir="rtl">
        <div className="w-full max-w-sm text-center">
          <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
            <Bell className="w-12 h-12 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-3">להפעיל התראות?</h1>
          <p className="text-muted-foreground text-sm mb-2">
            Loozit תתריע <strong>5 דקות לפני סיום כל משימה</strong> ובכל מעבר בין משימות —{" "}
            {fem ? "כדי שלא תפספסי שום דבר." : "כדי שלא תפספס שום דבר."}
          </p>
          <p className="text-xs text-muted-foreground mb-8">אפשר לשנות בהגדרות הדפדפן בכל עת.</p>
          <div className="space-y-3">
            <Button onClick={() => handleNotifAndContinue(true)} className="w-full h-12 font-bold rounded-2xl">
              🔔 כן, להפעיל התראות
            </Button>
            <Button onClick={() => handleNotifAndContinue(false)} variant="outline" className="w-full h-12 rounded-2xl">
              לא עכשיו
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "otp") {
    return (
      <AuthLayout
        title="אימות האימייל"
        subtitle={<>שלחנו קוד בן 6 ספרות אל <span dir="ltr" className="font-medium text-foreground">{email}</span></>}
        footer={
          <>
            {fem ? "לא קיבלת?" : "לא קיבלת?"}{" "}
            <button onClick={handleResend} className="text-primary font-medium hover:underline">שליחה חוזרת</button>
          </>
        }
      >
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-center">
          📬 המייל לא הגיע? כדאי לבדוק גם בתיקיית <strong>ספאם / Junk</strong>
        </p>
        {error && <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
        <div className="flex justify-center" dir="ltr">
          <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} autoFocus autoComplete="one-time-code"
            onKeyDown={(e) => e.key === "Enter" && otpCode.length === 6 && !loading && handleVerify()}>
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="w-11 h-11 text-lg" />)}
            </InputOTPGroup>
          </InputOTP>
        </div>
        <Button className="w-full h-12 font-bold" onClick={handleVerify} disabled={loading || otpCode.length < 6}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "אימות ✓"}
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="יצירת חשבון"
      subtitle="דקה אחת, והלוז מתחיל לעבוד בשבילך ✨"
      footer={
        <>
          כבר יש חשבון?{" "}
          <Link to="/login" className="text-primary font-medium hover:underline">להתחברות</Link>
        </>
      }
    >
      <div className="space-y-2">
        <p className="text-sm font-medium">איך לפנות אלייך?</p>
        <div className="grid grid-cols-2 gap-2">
          <Choice selected={gender === "female"} onClick={() => setGenderChoice("female")}>את 👩</Choice>
          <Choice selected={gender === "male"} onClick={() => setGenderChoice("male")}>אתה 👨</Choice>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">{fem ? "אני משתמשת ב-Loozit בתור" : "אני משתמש ב-Loozit בתור"}</p>
        <div className="grid grid-cols-2 gap-2">
          <Choice selected={profileType === "student"} onClick={() => setProfileType("student")}>
            🎓 {fem ? "סטודנטית" : "סטודנט"}
          </Choice>
          <Choice selected={profileType === "worker"} onClick={() => setProfileType("worker")}>
            💼 {fem ? "עובדת" : "עובד"}
          </Choice>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="fullName">שם מלא</Label>
          <Input id="fullName" type="text" autoComplete="name" placeholder={fem ? "ישראלה ישראלי" : "ישראל ישראלי"}
            value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-12" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">אימייל</Label>
          <Input id="email" type="email" dir="ltr" autoComplete="email" placeholder="name@example.com"
            value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">סיסמה</Label>
          <Input id="password" type="password" dir="ltr" autoComplete="new-password" placeholder="לפחות 8 תווים"
            value={password} onChange={(e) => setPassword(e.target.value)} className="h-12" required />
          {password.length > 0 && (
            <div className="space-y-1 mt-1">
              {passwordRules.map((r) => (
                <div key={r.label} className={`flex items-center gap-1.5 text-xs ${r.test(password) ? "text-green-600" : "text-muted-foreground"}`}>
                  <span>{r.test(password) ? "✓" : "○"}</span>
                  {r.label}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">אימות סיסמה</Label>
          <Input id="confirm" type="password" dir="ltr" autoComplete="new-password" placeholder="••••••••"
            value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="h-12" required />
        </div>
        <Button type="submit" className="w-full h-12 font-bold text-base" disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "יצירת חשבון"}
        </Button>
      </form>
    </AuthLayout>
  );
}
