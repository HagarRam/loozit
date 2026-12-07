import React, { useState } from "react";

export default function ExtendOptions({ onExtend, onBack }) {
  const [customMinutes, setCustomMinutes] = useState("");
  const [customError, setCustomError] = useState("");

  const handleCustomConfirm = () => {
    const val = parseInt(customMinutes, 10);
    if (!val || val <= 0 || val > 480) {
      setCustomError("צריך מספר בין 1 ל-480 דקות");
      return;
    }
    onExtend(val);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground text-center">כמה זמן נוסף?</p>

      {/* Preset buttons */}
      <div className="grid grid-cols-3 gap-2">
        {[15, 30, 60].map(m => (
          <button key={m} onClick={() => onExtend(m)}
            className="border border-amber-500/50 text-amber-200 hover:bg-amber-900/40 rounded-xl py-2.5 text-sm font-semibold transition-colors">
            +{m} ד'
          </button>
        ))}
      </div>

      {/* Custom input */}
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground text-center">או הזנה ידנית בדקות:</p>
        <div className="flex gap-2">
          <input
            type="number"
            min="1"
            max="480"
            value={customMinutes}
            onChange={e => { setCustomMinutes(e.target.value); setCustomError(""); }}
            placeholder="דקות..."
            className="flex-1 bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-center focus:outline-none focus:ring-1 focus:ring-amber-500/50 placeholder:text-muted-foreground"
            dir="ltr"
          />
          <button
            onClick={handleCustomConfirm}
            disabled={!customMinutes}
            className="px-4 bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white rounded-xl text-sm font-semibold transition-colors">
            אישור
          </button>
        </div>
        {customError && <p className="text-xs text-destructive text-center">{customError}</p>}
      </div>

      <button onClick={onBack}
        className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors pt-1">
        ← חזור
      </button>
    </div>
  );
}