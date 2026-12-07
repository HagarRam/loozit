import React, { useState, useEffect, useRef } from "react";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Check, X, Send, MessageCircle, UserPlus, ChevronDown, ChevronUp, AlertTriangle, Calendar, Clock, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTaskMutations, useTasks, useSettings } from "@/hooks/useAppData";
import { buildSchedule, minToTime } from "@/lib/scheduler";
import { format } from "date-fns";
import { g } from "@/lib/gender";

function statusBadge(status) {
  if (status === "accepted") return <Badge className="bg-green-700/40 text-green-300 border-green-600/40 text-xs">אושר ✓</Badge>;
  if (status === "declined") return <Badge className="bg-red-700/40 text-red-300 border-red-600/40 text-xs">נדחה ✗</Badge>;
  return <Badge className="bg-yellow-700/40 text-yellow-300 border-yellow-600/40 text-xs">ממתין ⏳</Badge>;
}

const toMin = (t) => { const [h, m] = (t || "00:00").split(":").map(Number); return h * 60 + m; };

/**
 * Analyzes impact: if we block altDate/altStart→altEnd, which tasks would be delayed/unscheduled?
 */
function analyzeImpact(tasks, settings, altDate, altStart, altEnd) {
  if (!altDate || !altStart || !settings) return null;
  const altStartMin = toMin(altStart);
  const altEndMin = toMin(altEnd || altStart);

  // Build schedule WITHOUT the block
  const { blocks: normalBlocks } = buildSchedule(tasks, settings, 14);

  // Find tasks scheduled on that date in that time window
  const displaced = normalBlocks.filter(b => {
    if (b.type !== "task") return false;
    const bDate = b.date.toISOString().slice(0, 10);
    return bDate === altDate && b.startMin < altEndMin && b.endMin > altStartMin;
  });

  // Build schedule with extra blocked constraint
  const fakeConstraint = { name: "זמן חסום", day: new Date(altDate + "T12:00:00").getDay(), start_time: altStart, end_time: altEnd || altStart, color: "red" };
  const settingsWithBlock = {
    ...settings,
    constraints: [...(settings.constraints || []), fakeConstraint],
  };
  const { blocks: newBlocks, unscheduled } = buildSchedule(tasks, settingsWithBlock, 14);

  // Tasks that were scheduled before but now unscheduled or pushed later
  const taskIds = new Set(newBlocks.filter(b => b.type === "task").map(b => b.task.id));
  const lostTasks = tasks
    .filter(t => t.status !== "done" && t.estimated_minutes > 0 && !taskIds.has(t.id));

  // Tasks that got pushed past their deadline
  const delayedTasks = newBlocks.filter(b => {
    if (b.type !== "task" || !b.task.deadline) return false;
    const bDate = b.date.toISOString().slice(0, 10);
    return bDate > b.task.deadline;
  }).map(b => b.task);

  return { displaced, lostTasks, delayedTasks };
}

// Panel shown to the INVITER when invitee proposes alternative time
function ImpactPanel({ invite, tasks, settings, me, onAcceptAlt, onCounterProposeAlt }) {
  const [impact, setImpact] = useState(null);

  useEffect(() => {
    if (!invite.alternative_date || !invite.alternative_start_time) return;
    const result = analyzeImpact(
      tasks,
      settings,
      invite.alternative_date,
      invite.alternative_start_time,
      invite.alternative_end_time || invite.alternative_start_time
    );
    setImpact(result);
  }, [invite.alternative_date, invite.alternative_start_time, tasks, settings]);

  if (!invite.alternative_date) return null;

  const hasIssues = impact && (impact.lostTasks.length > 0 || impact.delayedTasks.length > 0);

  return (
    <div className={`mx-3 mb-2 rounded-xl border p-3 text-xs space-y-2 ${hasIssues ? "bg-orange-950/40 border-orange-600/40" : "bg-green-950/40 border-green-600/40"}`}>
      <div className="font-semibold flex items-center gap-1.5">
        {hasIssues ? <AlertTriangle className="w-3.5 h-3.5 text-orange-400" /> : <Check className="w-3.5 h-3.5 text-green-400" />}
        <span className={hasIssues ? "text-orange-300" : "text-green-300"}>
          מועד חלופי מוצע: {invite.alternative_date} {invite.alternative_start_time}–{invite.alternative_end_time}
        </span>
      </div>
      {!impact && <p className="text-muted-foreground">מחשב השפעה...</p>}
      {impact && !hasIssues && (
        <p className="text-green-300">✅ אין התנגשויות — אפשר לאשר!</p>
      )}
      {impact?.displaced.length > 0 && (
        <div>
          <p className="text-orange-300 font-medium">⚠️ התנגשות עם:</p>
          {impact.displaced.map((b, i) => (
            <p key={i} className="text-orange-200 mr-2">• {b.task.title} ({minToTime(b.startMin)}–{minToTime(b.endMin)})</p>
          ))}
        </div>
      )}
      {impact?.lostTasks.length > 0 && (
        <div>
          <p className="text-red-300 font-medium">⚠️ משימות שלא יתוזמנו ({impact.lostTasks.length}):</p>
          {impact.lostTasks.slice(0, 3).map((t, i) => (
            <p key={i} className="text-red-200 mr-2">• {t.title}{t.deadline ? ` (דד-ליין: ${t.deadline})` : ""}</p>
          ))}
          {impact.lostTasks.length > 3 && <p className="text-red-200 mr-2">...ועוד {impact.lostTasks.length - 3}</p>}
        </div>
      )}
      {impact?.delayedTasks.length > 0 && (
        <div>
          <p className="text-yellow-300 font-medium">⏰ משימות שיידחו אחרי הדד-ליין:</p>
          {impact.delayedTasks.slice(0, 3).map((t, i) => (
            <p key={i} className="text-yellow-200 mr-2">• {t.title} (דד-ליין: {t.deadline})</p>
          ))}
        </div>
      )}
      {/* Action buttons */}
      <div className="flex gap-2 pt-1">
        <button
          onClick={onAcceptAlt}
          className="flex-1 flex items-center justify-center gap-1.5 bg-green-600 hover:bg-green-700 text-white rounded-xl py-2 font-semibold text-xs transition-colors"
        >
          <Check className="w-3.5 h-3.5" /> אישור המועד החלופי
        </button>
        <button
          onClick={onCounterProposeAlt}
          className="flex-1 flex items-center justify-center gap-1.5 bg-yellow-600/30 hover:bg-yellow-600/50 text-yellow-200 border border-yellow-600/50 rounded-xl py-2 font-semibold text-xs transition-colors"
        >
          <Clock className="w-3.5 h-3.5" /> הצעת מועד אחר
        </button>
      </div>
    </div>
  );
}

// Dialog for proposing alternative time (invitee)
function ProposeAlternativeDialog({ open, onClose, invite, me, onProposed }) {
  const [altDate, setAltDate] = useState("");
  const [altStart, setAltStart] = useState("09:00");
  const [altEnd, setAltEnd] = useState("10:00");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    await api.entities.TaskInvite.update(invite.id, {
      status: "declined",
      decline_reason: reason,
      alternative_date: altDate,
      alternative_start_time: altStart,
      alternative_end_time: altEnd,
    });
    const content = `❌ ${g("לא יכולה", "לא יכול")} בזמן המוצע.\n🕐 ${g("מציעה", "מציע")}: ${altDate} ${altStart}–${altEnd}${reason ? `\nסיבה: ${reason}` : ""}`;
    await api.entities.InviteMessage.create({
      invite_id: invite.id,
      sender_id: me.id,
      sender_name: me.full_name || me.email,
      content,
      message_type: "alternative",
    });
    setSaving(false);
    onProposed();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-right">הצעת מועד חלופי</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium block mb-1">תאריך</label>
            <Input type="date" value={altDate} onChange={e => setAltDate(e.target.value)} className="rounded-xl [color-scheme:dark]" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-sm font-medium block mb-1">שעת התחלה</label>
              <Input type="time" value={altStart} onChange={e => setAltStart(e.target.value)} className="rounded-xl [color-scheme:dark]" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">שעת סיום</label>
              <Input type="time" value={altEnd} onChange={e => setAltEnd(e.target.value)} className="rounded-xl [color-scheme:dark]" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">סיבה (אופציונלי)</label>
            <Input placeholder={g("למשל: עמוסה בשעות האלה...", "למשל: עמוס בשעות האלה...")} value={reason} onChange={e => setReason(e.target.value)} className="rounded-xl" />
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <Button onClick={submit} disabled={!altDate || saving} className="flex-1 rounded-xl">שליחת ההצעה</Button>
          <Button variant="outline" onClick={onClose} className="flex-1 rounded-xl">ביטול</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function InviteChat({ invite, me, tasks, settings, onInviteChanged }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [showProposeAlt, setShowProposeAlt] = useState(false);
  const bottomRef = useRef(null);
  const { createTask } = useTaskMutations();

  useEffect(() => {
    loadMessages();
    const unsub = api.entities.InviteMessage.subscribe((event) => {
      if (event.data?.invite_id === invite.id) loadMessages();
    });
    return unsub;
  }, [invite.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadMessages = async () => {
    const all = await api.entities.InviteMessage.filter({ invite_id: invite.id }, "created_date", 100);
    setMessages(all);
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    await api.entities.InviteMessage.create({
      invite_id: invite.id,
      sender_id: me.id,
      sender_name: me.full_name || me.email,
      content: text.trim(),
      message_type: "text",
    });
    setText("");
    setSending(false);
  };

  const accept = async () => {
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
      sender_id: me.id,
      sender_name: me.full_name || me.email,
      content: "✅ קיבלתי את ההזמנה!",
      message_type: "accept",
    });
    onInviteChanged?.();
  };

  const isInvitee = invite.invitee_id === me?.id;
  const isInviter = invite.inviter_id === me?.id;
  const isPending = invite.status === "pending";
  const hasAlternative = !!invite.alternative_date;

  return (
    <div className="flex flex-col h-full">
      {/* Proposed slot chip at top */}
      {invite.proposed_date && (
        <div className="px-3 pt-2">
          <div className="bg-primary/10 border border-primary/30 rounded-xl px-3 py-2 text-xs flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="text-primary font-medium">
              מועד מוצע: {invite.proposed_date} · {invite.proposed_start_time}–{invite.proposed_end_time}
            </span>
          </div>
        </div>
      )}

      {/* Impact panel for inviter when there's an alternative */}
      {isInviter && hasAlternative && (
        <ImpactPanel
          invite={invite}
          tasks={tasks}
          settings={settings}
          me={me}
          onAcceptAlt={async () => {
            // Accept the alternative: update proposed slot and re-accept
            await api.entities.TaskInvite.update(invite.id, {
              status: "accepted",
              proposed_date: invite.alternative_date,
              proposed_start_time: invite.alternative_start_time,
              proposed_end_time: invite.alternative_end_time,
              alternative_date: null,
              alternative_start_time: null,
              alternative_end_time: null,
            });
            await api.entities.InviteMessage.create({
              invite_id: invite.id,
              sender_id: me.id,
              sender_name: me.full_name || me.email,
              content: `✅ אישרתי את המועד החלופי: ${invite.alternative_date} ${invite.alternative_start_time}–${invite.alternative_end_time}`,
              message_type: "accept",
            });
            onInviteChanged?.();
          }}
          onCounterProposeAlt={() => setShowProposeAlt(true)}
        />
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
        <div className="text-center">
          <span className="text-xs bg-muted text-muted-foreground rounded-full px-3 py-1">
            זימון מ{invite.inviter_name} אל {invite.invitee_email} · "{invite.task_title}"
          </span>
        </div>
        {messages.map((msg) => {
          const isMe = msg.sender_id === me?.id;
          const isAlt = msg.message_type === "alternative";
          const isAccept = msg.message_type === "accept";
          return (
            <div key={msg.id} className={`flex ${isMe ? "justify-start" : "justify-end"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-line ${
                isAccept ? "bg-green-700/50 text-green-100" :
                isAlt ? "bg-yellow-700/40 text-yellow-100" :
                isMe ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-secondary text-foreground rounded-bl-sm"
              }`}>
                {!isMe && <div className="text-xs opacity-60 mb-0.5">{msg.sender_name}</div>}
                {msg.content}
                <div className="text-[10px] opacity-50 mt-0.5 text-left">
                  {msg.created_date ? format(new Date(msg.created_date), "HH:mm") : ""}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Actions */}
      {isInvitee && isPending && (
        <div className="flex gap-2 px-3 pb-2">
          <Button size="sm" onClick={accept}
            className="flex-1 h-8 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs">
            <Check className="w-3.5 h-3.5 ml-1" /> קבל
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowProposeAlt(true)}
            className="flex-1 h-8 rounded-xl text-xs border-yellow-600/50 text-yellow-300 hover:bg-yellow-900/20">
            <Clock className="w-3.5 h-3.5 ml-1" /> הצעת מועד אחר
          </Button>
        </div>
      )}
      {isInvitee && invite.status === "declined" && hasAlternative && (
        <div className="px-3 pb-2 text-xs text-center text-muted-foreground">
          ממתינים לתגובה על המועד החלופי שהוצע...
        </div>
      )}

      {/* Input */}
      <form onSubmit={sendMessage} className="flex gap-2 p-3 border-t border-border">
        <Input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="כתוב הודעה..."
          className="rounded-xl text-sm flex-1"
          dir="rtl"
        />
        <Button type="submit" size="icon" disabled={sending || !text.trim()} className="rounded-xl shrink-0">
          <Send className="w-4 h-4" />
        </Button>
      </form>

      <ProposeAlternativeDialog
        open={showProposeAlt}
        onClose={() => setShowProposeAlt(false)}
        invite={invite}
        me={me}
        onProposed={onInviteChanged}
      />
    </div>
  );
}

function InviteCard({ invite, me, tasks, settings, isOpen, onToggle, onInviteChanged, unreadCount }) {
  const isInvitee = invite.invitee_id === me?.id;
  const otherName = isInvitee ? invite.inviter_name : invite.invitee_email;
  const hasAlternative = invite.status === "declined" && invite.alternative_date;

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const deleteChat = async (e) => {
    e.stopPropagation();
    setShowDeleteConfirm(true);
  };

  const confirmDeleteChat = async () => {
    setShowDeleteConfirm(false);
    // Soft-delete: add current user to deleted_by array, keep data in DB
    const currentDeleted = invite.deleted_by || [];
    if (!currentDeleted.includes(me?.id)) {
      await api.entities.TaskInvite.update(invite.id, {
        deleted_by: [...currentDeleted, me?.id],
      });
    }
    onInviteChanged?.();
  };

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 p-4 text-right hover:bg-accent/20 transition-colors"
      >
        <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
          <UserPlus className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0 text-right">
          <div className="font-semibold text-sm truncate">"{invite.task_title}"</div>
          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
            <span>{isInvitee ? `מ: ${otherName}` : `אל: ${otherName}`}</span>
            {invite.proposed_date && (
              <span className="text-primary/70">· {invite.proposed_date} {invite.proposed_start_time}</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {hasAlternative && !isOpen && (
            <AlertTriangle className="w-4 h-4 text-yellow-400" title="יש מועד חלופי לבדיקה" />
          )}
          {unreadCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          )}
          {statusBadge(invite.status)}
          <button onClick={deleteChat} className="p-1 text-muted-foreground hover:text-destructive transition-colors" title="הסתר שיח">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          {isOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </button>

      {isOpen && (
        <div className="border-t border-border" style={{ height: "22rem" }}>
          <InviteChat invite={invite} me={me} tasks={tasks} settings={settings} onInviteChanged={onInviteChanged} />
        </div>
      )}

      {/* Delete confirmation dialog */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl" onClick={e => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="text-right">מחיקת שיח</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">השיח יוסתר מהרשימה שלך. המידע נשמר במערכת ולא יימחק לצמיתות.</p>
          <div className="flex gap-2 mt-2">
            <Button onClick={confirmDeleteChat} variant="destructive" className="flex-1 rounded-xl">כן, הסתר</Button>
            <Button onClick={() => setShowDeleteConfirm(false)} variant="outline" className="flex-1 rounded-xl">ביטול</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function Invites() {
  const [me, setMe] = useState(null);
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);
  const [unreadByInvite, setUnreadByInvite] = useState({});
  const { data: tasks = [] } = useTasks();
  const { data: settings } = useSettings();

  const loadInvites = async (u) => {
    const [asInvitee, asInviter] = await Promise.all([
      api.entities.TaskInvite.filter({ invitee_id: u.id }, "-created_date", 50),
      api.entities.TaskInvite.filter({ inviter_id: u.id }, "-created_date", 50),
    ]);
    const all = [...asInvitee, ...asInviter];
    const unique = Array.from(new Map(all.map(i => [i.id, i])).values());
    // Filter out soft-deleted entries for this user
    const visible = unique.filter(i => !i.deleted_by?.includes(u.id));
    visible.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    setInvites(visible);
    return visible;
  };

  useEffect(() => {
    api.auth.me().then(async (u) => {
      setMe(u);
      if (!u) return;
      const unique = await loadInvites(u);
      // Open first pending with alternative, then first pending, then first
      const firstAlt = unique.find(i => i.status === "declined" && i.alternative_date);
      const firstPending = unique.find(i => i.status === "pending");
      setOpenId((firstAlt || firstPending || unique[0])?.id || null);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!me) return;
    const unsub = api.entities.TaskInvite.subscribe(async () => {
      await loadInvites(me);
    });
    return unsub;
  }, [me]);

  // Track unread: new message arrives for a chat that's not currently open
  useEffect(() => {
    if (!me) return;
    const unsub = api.entities.InviteMessage.subscribe((event) => {
      if (event.type !== "create") return;
      const msg = event.data;
      if (!msg?.invite_id || msg.sender_id === me?.id) return;
      setUnreadByInvite(prev => {
        if (openId === msg.invite_id) return prev; // open — don't count
        return { ...prev, [msg.invite_id]: (prev[msg.invite_id] || 0) + 1 };
      });
    });
    return unsub;
  }, [me, openId]);

  const handleToggleInvite = (inviteId) => {
    setOpenId(prev => {
      const next = prev === inviteId ? null : inviteId;
      if (next === inviteId) {
        // Clear unread when opening
        setUnreadByInvite(u => { const n = { ...u }; delete n[inviteId]; return n; });
      }
      return next;
    });
  };

  const handleInviteChanged = async () => {
    if (me) await loadInvites(me);
  };

  const pending = invites.filter(i => i.status === "pending");
  const withAlt = invites.filter(i => i.status === "declined" && i.alternative_date && i.inviter_id === me?.id);
  const others = invites.filter(i => !(i.status === "pending") && !(i.status === "declined" && i.alternative_date && i.inviter_id === me?.id));

  return (
    <div className="space-y-5" dir="rtl">
      <h2 className="text-2xl font-bold font-heading flex items-center gap-2">
        <MessageCircle className="w-6 h-6 text-primary" /> תיאום קבוצתי
      </h2>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : invites.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <UserPlus className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>אין תיאומים קבוצתיים עדיין</p>
          <p className="text-xs mt-1">כשמישהו יזמין אותך למשימה, זה יופיע כאן</p>
        </div>
      ) : (
        <div className="space-y-4">
          {withAlt.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-yellow-400 px-1 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> ממתין לבדיקת מועד חלופי ({withAlt.length})
              </h3>
              {withAlt.map(invite => (
                <InviteCard key={invite.id} invite={invite} me={me} tasks={tasks} settings={settings}
                  isOpen={openId === invite.id} onToggle={() => handleToggleInvite(invite.id)}
                  onInviteChanged={handleInviteChanged} unreadCount={unreadByInvite[invite.id] || 0} />
              ))}
            </div>
          )}
          {pending.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground px-1">ממתינים לתשובה ({pending.length})</h3>
              {pending.map(invite => (
                <InviteCard key={invite.id} invite={invite} me={me} tasks={tasks} settings={settings}
                  isOpen={openId === invite.id} onToggle={() => handleToggleInvite(invite.id)}
                  onInviteChanged={handleInviteChanged} unreadCount={unreadByInvite[invite.id] || 0} />
              ))}
            </div>
          )}
          {others.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground px-1">היסטוריה ({others.length})</h3>
              {others.map(invite => (
                <InviteCard key={invite.id} invite={invite} me={me} tasks={tasks} settings={settings}
                  isOpen={openId === invite.id} onToggle={() => handleToggleInvite(invite.id)}
                  onInviteChanged={handleInviteChanged} unreadCount={unreadByInvite[invite.id] || 0} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}