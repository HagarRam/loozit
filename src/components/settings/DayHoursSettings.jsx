import React from "react";
import { api } from "@/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Clock } from "lucide-react";
import { DAY_NAMES, DEFAULT_DAY_HOURS } from "@/lib/colors";

// Safari-safe inline styles — Tailwind grid classes break on iOS WebKit
const gridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "12px",
};

const cardStyle = (active) => ({
  boxSizing: "border-box",
  minWidth: 0,
  minHeight: 0,
  width: "100%",
  padding: "12px",
  borderRadius: "16px",
  border: `1px solid ${active ? "rgba(139,92,246,0.3)" : "rgba(0,0,0,0.12)"}`,
  background: active ? "rgba(139,92,246,0.05)" : "transparent",
  opacity: active ? 1 : 0.7,
});

const inputStyle = {
  boxSizing: "border-box",
  minWidth: 0,
  width: "100%",
  WebkitAppearance: "none",
  appearance: "none",
};

export default function DayHoursSettings({ settings }) {
  const qc = useQueryClient();
  const dayHours = settings.day_hours || DEFAULT_DAY_HOURS;

  const update = async (day, patch) => {
    const dh = { ...dayHours, [day]: { ...(dayHours[day] || dayHours[String(day)] || {}), ...patch } };
    await api.entities.UserSettings.update(settings.id, { day_hours: dh });
    qc.invalidateQueries({ queryKey: ["settings"] });
  };

  return (
    <div>
      <p className="text-sm text-muted-foreground mb-4">הלוז החכם ישבץ משימות רק בשעות הפעילות שלך</p>
      <div style={gridStyle}>
        {DAY_NAMES.map((name, day) => {
          const dh = dayHours[day] || dayHours[String(day)] || { active: false, start: "08:00", end: "22:00" };
          return (
            <div key={day} style={cardStyle(!!dh.active)}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4px", marginBottom: "8px" }}>
                <span style={{ fontWeight: 600, fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
                <Switch checked={!!dh.active} onCheckedChange={(v) => update(day, { active: v })} />
              </div>
              {dh.active && (
                <>
                  <div style={{ marginBottom: "6px" }}>
                    <label style={{ fontSize: "11px", color: "#78716c", display: "flex", alignItems: "center", gap: "4px", marginBottom: "4px" }}>
                      <Clock style={{ width: 12, height: 12 }} /> התחלה
                    </label>
                    <Input
                      type="time"
                      value={dh.start}
                      onChange={(e) => update(day, { start: e.target.value })}
                      style={inputStyle}
                      className="h-8 text-sm border-primary/40 bg-primary/5 text-stone-800 cursor-pointer [color-scheme:light]"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "11px", color: "#78716c", display: "flex", alignItems: "center", gap: "4px", marginBottom: "4px" }}>
                      <Clock style={{ width: 12, height: 12 }} /> סיום
                    </label>
                    <Input
                      type="time"
                      value={dh.end}
                      onChange={(e) => update(day, { end: e.target.value })}
                      style={inputStyle}
                      className="h-8 text-sm border-primary/40 bg-primary/5 text-stone-800 cursor-pointer [color-scheme:light]"
                    />
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}