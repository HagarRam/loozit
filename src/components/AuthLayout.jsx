import React from "react";

// מסגרת משותפת למסכי הכניסה: לוגו, כותרת, משפט שמסביר מה Loozit עושה, וכרטיס
export default function AuthLayout({ title, subtitle, footer, children, showTagline = false }) {
  return (
    <div dir="rtl" className="min-h-screen flex items-center justify-center bg-background px-4 py-8 auth-bg">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <img src="/logo.png" alt="Loozit" className="w-24 h-24 mx-auto mb-3 object-contain drop-shadow-sm" />
          <h1 className="text-2xl font-bold font-heading">{title}</h1>
          {subtitle && <p className="text-muted-foreground text-sm mt-1">{subtitle}</p>}
          {showTagline && (
            <div className="mt-4 inline-flex flex-wrap justify-center gap-2 text-xs">
              <span className="rounded-full bg-primary/10 text-primary px-3 py-1">⏱️ מעריכה כמה זמן כל משימה תיקח</span>
              <span className="rounded-full bg-primary/10 text-primary px-3 py-1">📅 משבצת לבד בזמן הפנוי</span>
              <span className="rounded-full bg-primary/10 text-primary px-3 py-1">📈 לומדת אותך עם הזמן</span>
            </div>
          )}
        </div>
        <div className="bg-card rounded-2xl shadow-sm border border-border p-6 space-y-5">{children}</div>
        {footer && <p className="text-center text-sm text-muted-foreground mt-4">{footer}</p>}
      </div>
    </div>
  );
}
