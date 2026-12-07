import { Link } from "react-router-dom";

export default function PageNotFound() {
  return (
    <div dir="rtl" className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="max-w-sm w-full text-center space-y-5">
        <img src="/logo.png" alt="Loozit" className="w-20 h-20 mx-auto object-contain" />
        <h1 className="text-6xl font-light text-muted-foreground/40">404</h1>
        <h2 className="text-xl font-bold">הדף הזה לא בלוז 🙂</h2>
        <p className="text-muted-foreground text-sm">נראה שהקישור שגוי או שהדף הועבר.</p>
        <Link
          to="/"
          className="inline-flex items-center justify-center h-11 px-6 rounded-xl bg-primary text-primary-foreground font-medium"
        >
          חזרה לדף הבית
        </Link>
      </div>
    </div>
  );
}
