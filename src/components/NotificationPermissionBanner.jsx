import React, { useState, useEffect } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotificationPermissionBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") {
      setShow(true);
    }
  }, []);

  if (!show) return null;

  const request = async () => {
    const result = await Notification.requestPermission();
    if (result === "granted") {
      new Notification("✅ התראות מופעלות!", { body: "נקבל אותך לפני כל מעבר בין משימות." });
    }
    setShow(false);
  };

  return (
    <div className="bg-primary/10 border border-primary/30 rounded-2xl px-4 py-3 flex items-center gap-3">
      <Bell className="w-5 h-5 text-primary shrink-0" />
      <div className="flex-1 text-sm">
        <span className="font-semibold">אפשר התראות</span>
        <span className="text-muted-foreground mr-1">— נתריע לך 5 דקות לפני סיום כל משימה ובכל מעבר</span>
      </div>
      <Button size="sm" className="rounded-xl shrink-0 text-xs h-8" onClick={request}>אפשר</Button>
      <button onClick={() => setShow(false)} className="text-muted-foreground hover:text-foreground">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}