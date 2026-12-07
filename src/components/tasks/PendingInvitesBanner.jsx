import React, { useState, useEffect } from "react";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserPlus, Check, X, Clock, RefreshCw, Calendar } from "lucide-react";
import { useTaskMutations } from "@/hooks/useAppData";
import { Link } from "react-router-dom";
import { g } from "@/lib/gender";

export default function PendingInvitesBanner() {
  const [pendingInvites, setPendingInvites] = useState([]);
  const [declinedWithAlt, setDeclinedWithAlt] = useState([]);
  const [me, setMe] = useState(null);
  const [declineInvite, setDeclineInvite] = useState(null);
  const [declineReason, setDeclineReason] = useState("");
  const [alternativeDate, setAlternativeDate] = useState("");
  const [alternativeTime, setAlternativeTime] = useState("09:00");
  // Re-invite dialog
  const [reInviteFor, setReInviteFor] = useState(null);
  const [newDate, setNewDate] = useState("");
  const [newStart, setNewStart] = useState("09:00");
  const [newEnd, setNewEnd] = useState("10:00");
  const { createTask } = useTaskMutations();

  useEffect(() => {
    api.auth.me().then(u => {
      setMe(u);
      if (u) loadInvites(u.id);
    });
  }, []);

  const loadInvites = async (userId) => {
    const [pending, declined] = await Promise.all([
      api.entities.TaskInvite.filter({ invitee_id: userId, status: "pending" }),
      api.entities.TaskInvite.filter({ inviter_id: userId, status: "declined" }),
    ]);
    setPendingInvites(pending);
    setDeclinedWithAlt(declined.filter(i => i.alternative_date));
  };

  const accept = async (invite) => {
    await api.entities.TaskInvite.update(invite.id, { status: "accepted" });
    await createTask.mutateAsync({
      title: invite.task_title,
      deadline: invite.task_deadline,
      estimated_minutes: invite.task_estimated_minutes,
      category_id: invite.task_category_id,
      notes: invite.task_notes,
      status: "pending",
      urgency: "medium",
      owner_id: invite.inviter_id,
    });
    await api.entities.InviteMessage.create({
      invite_id: invite.id,
      sender_id: me?.id,
      sender_name: me?.full_name || me?.email,
      content: "✅ קיבלתי את ההזמנה!",
      message_type: "accept",
    });
    setPendingInvites(prev => prev.filter(i => i.id !== invite.id));
  };

  const openDecline = (invite) => {
    setDeclineInvite(invite);
    setDeclineReason("");
    setAlternativeDate("");
    setAlternativeTime("09:00");
  };

  const submitDecline = async () => {
    if (!declineInvite) return;
    await api.entities.TaskInvite.update(declineInvite.id, {
      status: "declined",
      decline_reason: declineReason,
      alternative_date: alternativeDate || null,
      alternative_start_time: alternativeDate ? alternativeTime : null,
    });
    let msgContent = `❌ דחיתי את ההזמנה`;
    if (declineReason) msgContent += `\nסיבה: ${declineReason}`;
    if (alternativeDate) msgContent += `\nמועד חלופי: ${alternativeDate} ${alternativeTime}`;
    await api.entities.InviteMessage.create({
      invite_id: declineInvite.id,
      sender_id: me?.id,
      sender_name: me?.full_name || me?.email,
      content: msgContent,
      message_type: "decline",
    });
    setPendingInvites(prev => prev.filter(i => i.id !== declineInvite.id));
    setDeclineInvite(null);
  };

  // Inviter accepts the alternative proposed by invitee
  const acceptAlternative = async (invite) => {
    await api.entities.TaskInvite.update(invite.id, { status: "accepted" });
    await api.entities.InviteMessage.create({
      invite_id: invite.id,
      sender_id: me?.id,
      sender_name: me?.full_name || me?.email,
      content: `✅ אישרתי את המועד החלופי: ${invite.alternative_date} ${invite.alternative_start_time || ""}`,
      message_type: "accept",
    });
    setDeclinedWithAlt(prev => prev.filter(i => i.id !== invite.id));
  };

  // Inviter sends a new proposed time (counter-offer)
  const sendNewInvite = async () => {
    if (!reInviteFor || !newDate) return;
    // Update existing invite with new proposed slot, reset to pending
    await api.entities.TaskInvite.update(reInviteFor.id, {
      status: "pending",
      proposed_date: newDate,
      proposed_start_time: newStart,
      proposed_end_time: newEnd,
      alternative_date: null,
      alternative_start_time: null,
      alternative_end_time: null,
      decline_reason: null,
    });
    await api.entities.InviteMessage.create({
      invite_id: reInviteFor.id,
      sender_id: me?.id,
      sender_name: me?.full_name || me?.email,
      content: `🔄 הצעתי מועד חדש: ${newDate} ${newStart}–${newEnd}`,
      message_type: "alternative",
    });
    setDeclinedWithAlt(prev => prev.filter(i => i.id !== reInviteFor.id));
    setReInviteFor(null);
  };

  const hasContent = pendingInvites.length > 0 || declinedWithAlt.length > 0;
  if (!hasContent) return null;

  return (
    <>
      <div className="space-y-2">
        {/* Declined with alternative — shown to inviter */}
        {declinedWithAlt.map(invite => (
          <div key={invite.id} className="bg-yellow-950/40 border border-yellow-600/40 rounded-2xl px-4 py-3">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-yellow-200">
                  הוצע מועד חלופי ע״י {invite.invitee_email}
                </p>
                <p className="text-sm text-yellow-100 mt-0.5">"{invite.task_title}"</p>
                {invite.alternative_date && (
                  <p className="text-xs text-yellow-300 mt-0.5 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    מועד מוצע: {invite.alternative_date} {invite.alternative_start_time}
                    {invite.alternative_end_time ? `–${invite.alternative_end_time}` : ""}
                  </p>
                )}
                {invite.decline_reason && (
                  <p className="text-xs text-yellow-400 mt-0.5">סיבה: {invite.decline_reason}</p>
                )}
              </div>
              <div className="flex flex-col gap-1.5 shrink-0">
                <Button size="sm" onClick={() => acceptAlternative(invite)}
                  className="h-8 rounded-xl bg-green-600 hover:bg-green-700 text-white px-3 text-xs">
                  <Check className="w-3 h-3 ml-1" /> אישור המועד
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setReInviteFor(invite); setNewDate(""); setNewStart("09:00"); setNewEnd("10:00"); }}
                  className="h-8 rounded-xl border-yellow-600/50 text-yellow-300 hover:bg-yellow-900/20 px-3 text-xs">
                  <RefreshCw className="w-3 h-3 ml-1" /> מועד אחר
                </Button>
              </div>
            </div>
          </div>
        ))}

        {/* Pending invites — shown to invitee */}
        {pendingInvites.map(invite => (
          <div key={invite.id} className="bg-primary/10 border border-primary/30 rounded-2xl px-4 py-3">
            <div className="flex items-start gap-3">
              <UserPlus className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  הזמנה חדשה מ{invite.inviter_name}
                </p>
                <p className="text-sm text-foreground/80 mt-0.5">"{invite.task_title}"</p>
                {invite.proposed_date && (
                  <p className="text-xs text-primary mt-0.5 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    מועד מוצע: {invite.proposed_date} {invite.proposed_start_time}–{invite.proposed_end_time}
                  </p>
                )}
                {invite.task_deadline && (
                  <p className="text-xs text-muted-foreground mt-0.5">דד-ליין: {invite.task_deadline}</p>
                )}
              </div>
              <div className="flex gap-1.5 shrink-0">
                <Button size="sm" onClick={() => accept(invite)}
                  className="h-8 rounded-xl bg-green-600 hover:bg-green-700 text-white px-3">
                  <Check className="w-3.5 h-3.5" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => openDecline(invite)}
                  className="h-8 rounded-xl border-destructive/40 text-destructive hover:bg-destructive/5 px-3">
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Decline dialog */}
      <Dialog open={!!declineInvite} onOpenChange={(o) => !o && setDeclineInvite(null)}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right">דחיית הזמנה</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            דחיית ההזמנה למשימה <strong>"{declineInvite?.task_title}"</strong>
          </p>
          <div className="space-y-3 mt-2">
            <div>
              <label className="text-sm font-medium block mb-1">סיבת הדחייה</label>
              <Input placeholder={g("למשל: עמוסה בתאריך הזה...", "למשל: עמוס בתאריך הזה...")} value={declineReason}
                onChange={e => setDeclineReason(e.target.value)} className="rounded-xl" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">מועד חלופי (אופציונלי)</label>
              <div className="grid grid-cols-2 gap-2">
                <Input type="date" value={alternativeDate} onChange={e => setAlternativeDate(e.target.value)}
                  className="rounded-xl [color-scheme:dark]" />
                <Input type="time" value={alternativeTime} onChange={e => setAlternativeTime(e.target.value)}
                  className="rounded-xl [color-scheme:dark]" disabled={!alternativeDate} />
              </div>
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <Button onClick={submitDecline} variant="destructive" className="flex-1 rounded-xl"
              disabled={!declineReason.trim()}>דחיית ההזמנה</Button>
            <Button onClick={() => setDeclineInvite(null)} variant="outline" className="flex-1 rounded-xl">ביטול</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Re-invite (counter-offer) dialog */}
      <Dialog open={!!reInviteFor} onOpenChange={(o) => !o && setReInviteFor(null)}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right">הצעת מועד חדש</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">מועד חדש עבור "{reInviteFor?.task_title}"</p>
          <div className="space-y-3 mt-2">
            <div>
              <label className="text-sm font-medium block mb-1">תאריך</label>
              <Input type="date" value={newDate} onChange={e => setNewDate(e.target.value)}
                className="rounded-xl [color-scheme:dark]" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-sm font-medium block mb-1">שעת התחלה</label>
                <Input type="time" value={newStart} onChange={e => setNewStart(e.target.value)}
                  className="rounded-xl [color-scheme:dark]" />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">שעת סיום</label>
                <Input type="time" value={newEnd} onChange={e => setNewEnd(e.target.value)}
                  className="rounded-xl [color-scheme:dark]" />
              </div>
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <Button onClick={sendNewInvite} disabled={!newDate} className="flex-1 rounded-xl">שליחת ההצעה</Button>
            <Button onClick={() => setReInviteFor(null)} variant="outline" className="flex-1 rounded-xl">ביטול</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}