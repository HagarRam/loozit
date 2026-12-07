import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/api/client";
import { CheckCircle2, Loader2 } from "lucide-react";
import { g } from "@/lib/gender";

export default function FeedbackModal({ open, onClose }) {
  const [type, setType] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const reset = () => { setType(""); setDescription(""); setDone(false); setError(""); };

  const handleClose = () => { reset(); onClose(); };

  const submit = async () => {
    if (!type) { setError("צריך לבחור סוג פנייה"); return; }
    if (!description.trim()) { setError(g("ספרי לנו מה קרה", "ספר לנו מה קרה")); return; }
    setError("");
    setSubmitting(true);
    try {
      const me = await api.auth.me().catch(() => null);
      await api.entities.Feedback.create({
        user_id: me?.id || "",
        user_email: me?.email || "",
        type,
        description: description.trim(),
      });
      setDone(true);
      setTimeout(handleClose, 2000);
    } catch {
      setError(g("השליחה נכשלה. נסי שוב.", "השליחה נכשלה. נסה שוב."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-right">דיווח תקלות ובקשות</DialogTitle>
        </DialogHeader>
        {done ? (
          <div className="flex flex-col items-center py-6 gap-3">
            <CheckCircle2 className="w-12 h-12 text-green-500" />
            <p className="font-semibold text-green-700">תודה! הפנייה התקבלה.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">סוג פנייה</label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="סוג הפנייה..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bug">🐛 תקלה</SelectItem>
                  <SelectItem value="feature">✨ בקשה לפיצ'ר חדש</SelectItem>
                  <SelectItem value="question">❓ שאלה כללית</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">תיאור</label>
              <Textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder={g("תארי את הבעיה או הבקשה...", "תאר את הבעיה או הבקשה...")}
                className="h-28 rounded-xl resize-none"
              />
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button onClick={submit} disabled={submitting} className="flex-1 rounded-xl bg-amber-800 hover:bg-amber-900 text-white">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "שליחה"}
              </Button>
              <Button onClick={handleClose} variant="outline" className="flex-1 rounded-xl">ביטול</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}