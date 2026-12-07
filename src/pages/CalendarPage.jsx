import React, { useState, useEffect, useRef } from "react";
import { format, startOfWeek, addDays } from "date-fns";
import { useTasks, useCategories, useSettings, useTaskMutations } from "@/hooks/useAppData";
import { buildSchedule, minToTime } from "@/lib/scheduler";
import { getColor, DAY_NAMES, URGENCY } from "@/lib/colors";
import { Lock, AlertTriangle, X, ChevronLeft, ChevronRight, CalendarDays, Clock, Paperclip, Bell, Users, Send, BookOpen, Plus, Check } from "lucide-react";
import { api } from "@/api/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { g } from "@/lib/gender";

const HOUR_PX = 56;
const DEFAULT_START_HOUR = 7;
const DEFAULT_END_HOUR = 23;

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDuration(minutes) {
  if (!minutes || minutes <= 0) return "—";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts = [];
  if (days > 0) parts.push(`${days} יום`);
  if (hours > 0) parts.push(`${hours} שע'`);
  if (mins > 0) parts.push(`${mins} ד'`);
  return parts.join(" ") || "—";
}

function NowLine({ startHour, endHour }) {
  const now = new Date();
  const min = now.getHours() * 60 + now.getMinutes();
  if (min < startHour * 60 || min > endHour * 60) return null;
  return (
    <div className="absolute w-full h-px bg-red-500 z-20 pointer-events-none" style={{ top: ((min - startHour * 60) / 60) * HOUR_PX }}>
      <div className="w-2 h-2 rounded-full bg-red-500 -mt-[3px]" />
    </div>
  );
}

function BlockText({ text, className, lines = 3 }) {
  if (!text) return null;
  return (
    <div className={className}
      style={{ display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden", wordBreak: "break-word" }}>
      {text}
    </div>
  );
}

// Lays out blocks that overlap in time side by side instead of on top of each other.
// Uses the block's drawn height (including the minimum height), so short blocks don't cover their neighbours.
function layoutLanes(blocks, minHeightPx) {
  const minMinutes = (minHeightPx / HOUR_PX) * 60;
  const items = blocks
    .map((b, idx) => ({ b, idx, s: b.startMin, e: Math.max(b.endMin, b.startMin + minMinutes) }))
    .sort((a, b) => a.s - b.s || b.e - a.e);
  const result = new Array(blocks.length);
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    const laneEnds = [];
    for (const it of cluster) {
      let lane = laneEnds.findIndex((end) => end <= it.s);
      if (lane === -1) { lane = laneEnds.length; laneEnds.push(it.e); } else laneEnds[lane] = it.e;
      it.lane = lane;
    }
    for (const it of cluster) result[it.idx] = { lane: it.lane, lanes: laneEnds.length };
    cluster = [];
  };
  for (const it of items) {
    if (cluster.length && it.s >= clusterEnd) { flush(); clusterEnd = -1; }
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.e);
  }
  if (cluster.length) flush();
  return result;
}

const laneStyle = ({ lane, lanes } = { lane: 0, lanes: 1 }, gap = 2) => ({
  right: `calc(${(lane / lanes) * 100}% + ${gap}px)`,
  width: `calc(${100 / lanes}% - ${gap * 2}px)`,
});

const WEEK_MIN_PX = 22;

function TaskBlock({ block, catById, onDragStart, dragging, onClick, startHour, lane }) {
  const top = ((block.startMin - startHour * 60) / 60) * HOUR_PX;
  const height = Math.max(WEEK_MIN_PX, ((block.endMin - block.startMin) / 60) * HOUR_PX - 1);
  const lines = Math.max(1, Math.floor((height - (height >= 44 ? 16 : 4)) / 13));
  const cat = block.type === "task" ? catById[block.task?.category_id] : null;

  let c;
  if (block.type === "timetable") c = getColor(block.constraint?.color || "blue");
  else if (block.type === "constraint") c = getColor(block.constraint?.color || "orange");
  else c = getColor(cat?.color);

  if (block.type === "constraint" || block.type === "timetable") {
    return (
      <div onClick={() => onClick(block)}
        className={`absolute ${c.bg} ${c.border} border rounded overflow-hidden cursor-pointer`}
        style={{ top, height, ...laneStyle(lane) }}>
        <div className="px-1 pt-0.5">
          <BlockText text={block.constraint?.name} lines={lines} className={`text-[11px] font-bold leading-[13px] ${c.text}`} />
          {height >= 44 && <div className={`text-[10px] opacity-75 ${c.text}`} dir="ltr" style={{ textAlign: "right" }}>{minToTime(block.startMin)}–{minToTime(block.endMin)}</div>}
        </div>
      </div>
    );
  }

  const label = block.task?.title || "";
  return (
    <div draggable onDragStart={(e) => onDragStart(e, block)} onClick={() => onClick(block)}
      className={`absolute ${c.bg} ${c.border} border rounded overflow-hidden cursor-pointer shadow-sm transition-opacity hover:opacity-90 active:opacity-60 ${dragging ? "opacity-40" : ""}`}
      style={{ top, height, ...laneStyle(lane) }}>
      <div className="px-1 pt-0.5">
        <BlockText text={label} lines={lines} className={`text-[11px] font-bold leading-[13px] ${c.text}`} />
        {height >= 44 && <div className={`text-[10px] opacity-75 ${c.text}`} dir="ltr" style={{ textAlign: "right" }}>{minToTime(block.startMin)}–{minToTime(block.endMin)}</div>}
      </div>
    </div>
  );
}

function DayColumn({ date, blocks, catById, isToday, onDrop, onDragOver, onDragStart, draggingId, onBlockClick, dragOverInfo, draggingBlock, startHour, endHour }) {
  const dateStr = format(date, "yyyy-MM-dd");
  const isGhostDate = dragOverInfo?.dateStr === dateStr && draggingBlock;
  const ghostTop = isGhostDate ? ((dragOverInfo.startMin - startHour * 60) / 60) * HOUR_PX : null;
  const ghostHeight = isGhostDate ? Math.max(12, ((draggingBlock.task?.estimated_minutes || 60) / 60) * HOUR_PX - 1) : null;
  const totalHours = endHour - startHour;

  return (
    <div className="flex-1 relative border-l border-border/50 first:border-l-0"
      style={{ height: totalHours * HOUR_PX }}
      onDrop={(e) => onDrop(e, date)} onDragOver={(e) => onDragOver(e, date)}>
      {Array.from({ length: totalHours }).map((_, i) => (
        <div key={i} className="absolute w-full border-t border-border/50" style={{ top: i * HOUR_PX }} />
      ))}
      {(() => { const lanes = layoutLanes(blocks, WEEK_MIN_PX); return blocks.map((b, i) => (
        <TaskBlock key={i} block={b} lane={lanes[i]} catById={catById} onDragStart={onDragStart}
          dragging={b.type === "task" && b.task?.id === draggingId}
          onClick={onBlockClick} startHour={startHour} />
      )); })()}
      {isGhostDate && (
        <div className="absolute right-0.5 left-0.5 bg-primary/30 border border-primary/60 border-dashed rounded pointer-events-none z-10"
          style={{ top: ghostTop, height: ghostHeight }} />
      )}
      {isToday && <NowLine startHour={startHour} endHour={endHour} />}
    </div>
  );
}

function DailyView({ date, blocks, catById, onDrop, onDragOver, onDragStart, draggingId, onBlockClick, dragOverInfo, draggingBlock, startHour, endHour }) {
  const isToday = date.toDateString() === new Date().toDateString();
  const dateStr = format(date, "yyyy-MM-dd");
  const isGhostDate = dragOverInfo?.dateStr === dateStr && draggingBlock;
  const ghostTop = isGhostDate ? ((dragOverInfo.startMin - startHour * 60) / 60) * HOUR_PX : null;
  const ghostHeight = isGhostDate ? Math.max(20, ((draggingBlock.task?.estimated_minutes || 60) / 60) * HOUR_PX - 1) : null;
  const totalHours = endHour - startHour;

  return (
    <div className="flex" dir="rtl">
      <div className="w-10 shrink-0 border-r border-border/50">
        <div className="relative" style={{ height: totalHours * HOUR_PX }}>
          {Array.from({ length: totalHours }).map((_, i) => (
            <div key={i} className="absolute text-[11px] text-muted-foreground w-full text-center leading-none" style={{ top: i * HOUR_PX - 4 }}>
              {String(startHour + i).padStart(2,"0")}:00
            </div>
          ))}
        </div>
      </div>
      <div className="flex-1 relative" style={{ height: totalHours * HOUR_PX }}
        onDrop={(e) => onDrop(e, date)} onDragOver={(e) => onDragOver(e, date)}>
        {Array.from({ length: totalHours }).map((_, i) => (
          <div key={i} className="absolute w-full border-t border-dashed border-border/30" style={{ top: i * HOUR_PX }} />
        ))}
        {(() => { const lanes = layoutLanes(blocks, 26); return blocks.map((b, i) => {
          const top = ((b.startMin - startHour * 60) / 60) * HOUR_PX;
          const height = Math.max(26, ((b.endMin - b.startMin) / 60) * HOUR_PX - 1);
          const cat = b.type === "task" ? catById[b.task?.category_id] : null;
          let c;
          if (b.type === "timetable") c = getColor(b.constraint?.color || "blue");
          else if (b.type === "constraint") c = getColor(b.constraint?.color || "orange");
          else c = getColor(cat?.color);
          const label = b.type === "task" ? (b.task?.title || "") : (b.constraint?.name || "");
          return (
            <div key={i} draggable={b.type === "task"}
              onDragStart={(e) => b.type === "task" && onDragStart(e, b)}
              onClick={() => onBlockClick(b)}
              className={`absolute ${c.bg} ${c.border} border rounded-lg px-2 py-1 overflow-hidden cursor-pointer hover:opacity-80 shadow-sm ${b.type === "task" && b.task?.id === draggingId ? "opacity-40" : ""}`}
              style={{ top, height, ...laneStyle(lanes[i], 4) }}>
              <BlockText text={label} lines={height >= 44 ? 2 : 1} className={`text-[13px] font-bold leading-[16px] ${c.text}`} />
              {height >= 40 && <div className={`text-[11px] opacity-75 ${c.text} mt-0.5`} dir="ltr" style={{ textAlign: "right" }}>{minToTime(b.startMin)} – {minToTime(b.endMin)}</div>}
            </div>
          );
        }); })()}
        {isGhostDate && (
          <div className="absolute right-1 left-1 bg-primary/30 border border-primary/60 border-dashed rounded-lg pointer-events-none z-10"
            style={{ top: ghostTop, height: ghostHeight }} />
        )}
        {isToday && <NowLine startHour={startHour} endHour={endHour} />}
      </div>
    </div>
  );
}

// ── Shift only FUTURE tasks — start_time of current task is IMMUTABLE ──
async function shiftFutureTasks(dateStr, currentTaskId, afterEndMin, shiftMinutes) {
  const todayTasks = await api.entities.Task.filter({ scheduled_date: dateStr });
  const futures = (todayTasks || []).filter(
    t => t.id !== currentTaskId && t.status !== "done" && t.scheduled_start_time != null
  );
  for (const t of futures) {
    const [h, m] = t.scheduled_start_time.split(":").map(Number);
    const startMin = h * 60 + m;
    if (startMin >= afterEndMin) {
      const newMin = startMin + shiftMinutes;
      await api.entities.Task.update(t.id, {
        scheduled_start_time: `${String(Math.floor(newMin / 60)).padStart(2,"0")}:${String(newMin % 60).padStart(2,"0")}`,
      });
    }
  }
}

// ── Task detail modal with manual extend ──
function TaskDetailModal({ block, catById, open, onClose }) {
  const qc = useQueryClient();
  const [customMinutes, setCustomMinutes] = useState("");
  const [extending, setExtending] = useState(false);
  const [extendDone, setExtendDone] = useState(false);

  // Reset state when modal opens on a new block
  useEffect(() => {
    if (open) { setCustomMinutes(""); setExtendDone(false); }
  }, [open, block?.task?.id]);

  if (!block) return null;

  if (block.type === "constraint" || block.type === "timetable") {
    const c = getColor(block.constraint?.color || (block.type === "timetable" ? "blue" : "orange"));
    const Icon = block.type === "timetable" ? BookOpen : Lock;
    return (
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right flex items-center gap-2">
              <Icon className={`w-4 h-4 ${c.text}`} />
              <span>{block.constraint?.name}</span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <Badge variant="outline" className={`${c.bg} ${c.text} ${c.border} text-xs`}>
              {block.type === "timetable" ? "מערכת שעות" : "אילוץ קבוע"}
            </Badge>
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <Clock className="w-3.5 h-3.5" />
              {minToTime(block.startMin)} – {minToTime(block.endMin)}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const task = block.task;
  if (!task) return null;
  const cat = catById[task?.category_id];
  const c = getColor(cat?.color);
  const isDone = task?.status === "done";
  const overdue = !isDone && task?.deadline && new Date(task.deadline) < new Date(new Date().toDateString());

  const fileLinks = [];
  const noteText = task?.notes ? task.notes.replace(/\[קובץ מצורף\]\((.*?)\)/g, (_, url) => {
    fileLinks.push(url);
    return "";
  }).trim() : "";

  const doExtend = async (minutes) => {
    if (extending) return;
    setExtending(true);
    // Update only estimated_minutes (stretch end time) — start_time is IMMUTABLE
    const newEstimated = (task.estimated_minutes || 0) + minutes;
    await api.entities.Task.update(task.id, { estimated_minutes: newEstimated });
    // The new end of the current task = its start + new duration
    const taskStartMin = block.startMin; // anchor — never changes
    const newEndMin = taskStartMin + newEstimated;
    // Shift only future tasks whose start is at or after the new end
    const dateStr = task.scheduled_date || todayStr();
    await shiftFutureTasks(dateStr, task.id, newEndMin, minutes);
    qc.invalidateQueries({ queryKey: ["tasks"] });
    setExtending(false);
    setExtendDone(true);
    setTimeout(() => setExtendDone(false), 2000);
  };

  const handleCustomExtend = () => {
    const mins = parseInt(customMinutes, 10);
    if (!mins || mins <= 0 || mins > 480) return;
    doExtend(mins);
    setCustomMinutes("");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-right flex items-center gap-2">
            {cat && <span className={`text-base ${c.text}`}>{cat.emoji}</span>}
            <span>{task?.title}</span>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-1.5">
            {cat && (
              <Badge variant="outline" className={`${c.bg} ${c.text} ${c.border} text-xs`}>
                {cat.emoji} {cat.name}
              </Badge>
            )}
            <Badge variant="outline" className="gap-1 text-xs">
              <Clock className="w-3 h-3" /> {formatDuration(task?.estimated_minutes)}
            </Badge>
            {task?.deadline && (
              <Badge variant="outline" className={`gap-1 text-xs ${overdue ? "text-destructive border-destructive/40" : ""}`}>
                <CalendarDays className="w-3 h-3" /> {format(new Date(task.deadline), "d/M/yyyy")}
              </Badge>
            )}
            <Badge variant="outline" className="text-xs">{URGENCY[task?.urgency || "medium"]?.label}</Badge>
            {isDone && task?.actual_minutes > 0 && (
              <Badge className="bg-green-900/30 text-green-400 border-green-600/40 text-xs" variant="outline">
                בפועל: {formatDuration(task.actual_minutes)}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 text-muted-foreground text-xs">
            <Clock className="w-3.5 h-3.5" />
            {minToTime(block.startMin)} – {minToTime(block.endMin)}
          </div>
          {noteText && (
            <div className="bg-secondary/40 rounded-xl p-3">
              <div className="text-xs font-semibold text-muted-foreground mb-1">הערות</div>
              <p className="text-sm">{noteText}</p>
            </div>
          )}
          {fileLinks.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-muted-foreground">קבצים מצורפים</div>
              {fileLinks.map((url, i) => (
                <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-primary hover:underline bg-primary/5 rounded-xl px-3 py-2 border border-primary/20">
                  <Paperclip className="w-3.5 h-3.5" /> קובץ מצורף {i + 1}
                </a>
              ))}
            </div>
          )}
          {task?.reminder && (
            <div className="flex items-center gap-2 text-xs text-amber-400 bg-amber-900/20 rounded-xl px-3 py-2 border border-amber-600/30">
              <Bell className="w-3.5 h-3.5" /> {task.reminder}
            </div>
          )}
          {task?.completed_date && (
            <div className="text-xs text-green-400">✓ הושלם: {format(new Date(task.completed_date), "d/M/yyyy HH:mm")}</div>
          )}

          {/* ── Manual extend section — only for pending tasks ── */}
          {!isDone && (
            <div className="border-t border-border pt-3 space-y-2">
              <div className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" /> הארכת משך המשימה
              </div>
              {extendDone ? (
                <div className="flex items-center gap-1.5 text-green-500 text-sm font-medium">
                  <Check className="w-4 h-4" /> הלוז עודכן!
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    {[15, 30, 60].map(m => (
                      <button key={m} onClick={() => doExtend(m)} disabled={extending}
                        className="flex-1 py-1.5 rounded-xl border border-border text-xs font-semibold hover:bg-accent disabled:opacity-50 transition-colors">
                        +{m} ד'
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 items-center">
                    <input
                      type="number" min="1" max="480" placeholder="דקות..." value={customMinutes}
                      onChange={e => setCustomMinutes(e.target.value)}
                      className="flex-1 h-8 rounded-xl border border-border px-3 text-sm bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <button onClick={handleCustomExtend} disabled={extending || !customMinutes}
                      className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors">
                      אישור
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function CalendarPage() {
  const { data: tasks } = useTasks();
  const { data: settings } = useSettings();
  const { data: categories } = useCategories(settings?.profile_type);
  const { updateTask } = useTaskMutations();
  const [view, setView] = useState("week");
  const [weekOffset, setWeekOffset] = useState(0);
  const [dayOffset, setDayOffset] = useState(0);
  const [draggingBlock, setDraggingBlock] = useState(null);
  const [dragOverInfo, setDragOverInfo] = useState(null);
  const [manualAlert, setManualAlert] = useState(null);
  const [deadlineBlockAlert, setDeadlineBlockAlert] = useState(null);
  const [selectedBlock, setSelectedBlock] = useState(null);
  const [groupMoveAlert, setGroupMoveAlert] = useState(null);
  const [sendingGroupInvites, setSendingGroupInvites] = useState(false);
  const [violationAlert, setViolationAlert] = useState(null);

  const safeTasks = (tasks || []).filter(t => t && t.id && t.title);
  const safeCategories = categories || [];
  const catById = Object.fromEntries(safeCategories.map((c) => [c.id, c]));
  const { blocks: scheduleBlocks, unscheduled } = buildSchedule(safeTasks, settings, 14);

  const dayHoursMap = settings?.day_hours || {};
  const activeDayHours = Object.values(dayHoursMap).filter(d => d?.active && d?.start && d?.end);
  const toH = (t) => parseInt(t.split(":")[0], 10);
  const startHour = activeDayHours.length > 0 ? Math.max(0, Math.min(...activeDayHours.map(d => toH(d.start))) - 1) : DEFAULT_START_HOUR;
  const endHour = activeDayHours.length > 0 ? Math.min(24, Math.max(...activeDayHours.map(d => toH(d.end))) + 1) : DEFAULT_END_HOUR;

  const timetableEntries = settings?.timetable || [];
  const constraintEntries = settings?.constraints || [];
  const today2 = new Date();
  const repeatingBlocks = [];
  for (let d = -7; d < 28; d++) {
    const date = new Date(today2.getFullYear(), today2.getMonth(), today2.getDate() + d);
    const dow = date.getDay();
    timetableEntries.filter(t => Number(t.day) === dow).forEach(t => {
      const [sh, sm] = (t.start_time || "08:00").split(":").map(Number);
      const [eh, em] = (t.end_time || "09:00").split(":").map(Number);
      repeatingBlocks.push({ type: "timetable", date, startMin: sh * 60 + sm, endMin: eh * 60 + em, constraint: t });
    });
    constraintEntries.filter(c => Number(c.day) === dow).forEach(c => {
      const [sh, sm] = (c.start_time || "08:00").split(":").map(Number);
      const [eh, em] = (c.end_time || "09:00").split(":").map(Number);
      repeatingBlocks.push({ type: "constraint", date, startMin: sh * 60 + sm, endMin: eh * 60 + em, constraint: c });
    });
  }
  // Merge: scheduleBlocks already contain constraint/timetable for first 14 days — deduplicate by keeping only task blocks from schedule
  const taskOnlyScheduleBlocks = scheduleBlocks.filter(b => b.type === "task");
  const blocks = [...taskOnlyScheduleBlocks, ...repeatingBlocks];
  const today = new Date();

  const weekStart = addDays(startOfWeek(today, { weekStartsOn: 0 }), weekOffset * 7);
  const days = Array.from({ length: 7 }).map((_, d) => {
    const date = addDays(weekStart, d);
    return { date, blocks: blocks.filter((b) => b.date.toDateString() === date.toDateString()) };
  });
  const weekLabel = `${format(weekStart, "d/M")} – ${format(addDays(weekStart, 6), "d/M")}`;
  const currentDay = addDays(today, dayOffset);
  const dayBlocks = blocks.filter((b) => b.date.toDateString() === currentDay.toDateString());

  const handleDragStart = (e, block) => { setDraggingBlock(block); e.dataTransfer.effectAllowed = "move"; };

  const handleDragOver = (e, targetDate) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!draggingBlock) return;
    const colRect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - colRect.top;
    const clampedMin = Math.max(0, Math.min(relY, (endHour - startHour) * HOUR_PX));
    const rawMin = startHour * 60 + (clampedMin / HOUR_PX) * 60;
    const newStartMin = Math.round(rawMin / 15) * 15;
    setDragOverInfo({ dateStr: format(targetDate, "yyyy-MM-dd"), startMin: newStartMin });
  };

  const handleDrop = async (e, targetDate) => {
    e.preventDefault();
    if (!draggingBlock || draggingBlock.type !== "task") return;
    const colRect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - colRect.top;
    const clampedMin = Math.max(0, Math.min(relY, (endHour - startHour) * HOUR_PX));
    const rawMin = startHour * 60 + (clampedMin / HOUR_PX) * 60;
    const newStartMin = Math.round(rawMin / 15) * 15;
    const task = draggingBlock.task;
    const newDateStr = format(targetDate, "yyyy-MM-dd");
    setDraggingBlock(null);
    setDragOverInfo(null);

    if (task.deadline && newDateStr > task.deadline) {
      setDeadlineBlockAlert({ taskTitle: task.title, deadline: task.deadline, targetDate: newDateStr });
      return;
    }

    const dow = targetDate.getDay();
    const dayHours = settings?.day_hours || {};
    const dh = dayHours[dow] || dayHours[String(dow)];
    const taskDur = task.estimated_minutes || 60;
    const newEndMin = newStartMin + taskDur;

    if (dh && dh.active) {
      const dayStartMin = dh.start ? (Number(dh.start.split(":")[0]) * 60 + Number(dh.start.split(":")[1])) : startHour * 60;
      const dayEndMin = dh.end ? (Number(dh.end.split(":")[0]) * 60 + Number(dh.end.split(":")[1])) : endHour * 60;
      if (newStartMin < dayStartMin || newEndMin > dayEndMin) {
        const altStart = Math.max(dayStartMin, Math.min(newStartMin, dayEndMin - taskDur));
        const altStartStr = `${String(Math.floor(altStart / 60)).padStart(2,"00")}:${String(altStart % 60).padStart(2,"0")}`;
        const altEndStr = `${String(Math.floor((altStart + taskDur) / 60)).padStart(2,"0")}:${String((altStart + taskDur) % 60).padStart(2,"0")}`;
        setViolationAlert({
          taskTitle: task.title,
          message: newStartMin < dayStartMin
            ? `שעת ההתחלה (${String(Math.floor(newStartMin/60)).padStart(2,"0")}:${String(newStartMin%60).padStart(2,"0")}) לפני תחילת יום העבודה (${dh.start}).`
            : `המשימה מסתיימת ב-${String(Math.floor(newEndMin/60)).padStart(2,"0")}:${String(newEndMin%60).padStart(2,"0")}, אחרי סוף יום העבודה (${dh.end}).`,
          suggestion: `חלון חלופי מוצע: ${altStartStr}–${altEndStr}`,
        });
        return;
      }
    } else if (!dh || !dh.active) {
      setViolationAlert({
        taskTitle: task.title,
        message: `יום זה (${["ראשון","שני","שלישי","רביעי","חמישי","שישי","שבת"][dow]}) אינו יום עבודה פעיל בהגדרותיך.`,
        suggestion: g("עברי ליום עבודה אחר בלוח.", "עבור ליום עבודה אחר בלוח."),
      });
      return;
    }

    const fromDay = draggingBlock.date.getDay();
    const fromTime = minToTime(draggingBlock.startMin);
    const isGroup = (task.invited_user_ids?.length ?? 0) > 0;

    const dropEndMin = newStartMin + (task.estimated_minutes || 60);
    const constraintOverlap = blocks.find(
      b => (b.type === "constraint" || b.type === "timetable") &&
        b.date.toDateString() === targetDate.toDateString() &&
        newStartMin < b.endMin && dropEndMin > b.startMin
    );
    if (constraintOverlap) {
      setViolationAlert({
        taskTitle: task.title,
        message: `המשימה מתנגשת עם אילוץ קבוע: "${constraintOverlap.constraint.name}" (${minToTime(constraintOverlap.startMin)}–${minToTime(constraintOverlap.endMin)}).`,
        suggestion: `${g("בחרי", "בחר")} שעה לפני ${minToTime(constraintOverlap.startMin)} או אחרי ${minToTime(constraintOverlap.endMin)}.`,
      });
      return;
    }

    await updateTask.mutateAsync({ id: task.id, data: { scheduled_date: newDateStr, scheduled_start_time: minToTime(newStartMin) } });
    if (isGroup) {
      setGroupMoveAlert({ task, newDate: newDateStr, newStartMin });
    } else {
      setManualAlert({ taskTitle: task.title, from: `${DAY_NAMES[fromDay]} ${fromTime}`, to: `${DAY_NAMES[targetDate.getDay()]} ${minToTime(newStartMin)}` });
    }
  };

  const sendGroupRescheduleInvites = async () => {
    if (!groupMoveAlert) return;
    setSendingGroupInvites(true);
    const me = await api.auth.me();
    const { task, newDate, newStartMin } = groupMoveAlert;
    const newEndMin = newStartMin + (task.estimated_minutes || 60);
    for (const userId of task.invited_user_ids) {
      const invite = await api.entities.TaskInvite.create({
        task_title: task.title, task_deadline: task.deadline, task_estimated_minutes: task.estimated_minutes,
        task_category_id: task.category_id, task_notes: task.notes, inviter_id: me?.id,
        inviter_name: me?.full_name || me?.email, invitee_id: userId, invitee_email: "", status: "pending",
        proposed_date: newDate, proposed_start_time: minToTime(newStartMin), proposed_end_time: minToTime(newEndMin),
      });
      await api.entities.InviteMessage.create({
        invite_id: invite.id, sender_id: me?.id, sender_name: me?.full_name || me?.email,
        content: `🔄 המשימה "${task.title}" הוזזה למועד חדש: ${newDate} ${minToTime(newStartMin)}–${minToTime(newEndMin)}`,
        message_type: "alternative",
      });
    }
    setSendingGroupInvites(false);
    setGroupMoveAlert(null);
  };

  // ── Swipe gesture state ──
  const swipeRef = useRef(null);
  const touchStartX = useRef(null);
  const [slideDir, setSlideDir] = useState(0); // -1 = slide left, 1 = slide right
  const [slideKey, setSlideKey] = useState(0);

  const handleTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 50) return; // ignore tiny swipes
    // RTL: swipe right (dx > 0) = go back; swipe left (dx < 0) = go forward
    if (dx > 0) {
      // go back
      setSlideDir(1);
      setSlideKey(k => k + 1);
      if (view === "week") setWeekOffset(w => w - 1);
      else setDayOffset(d => d - 1);
    } else {
      // go forward
      setSlideDir(-1);
      setSlideKey(k => k + 1);
      if (view === "week") setWeekOffset(w => w + 1);
      else setDayOffset(d => d + 1);
    }
  };

  const hebrewDays = ["א'","ב'","ג'","ד'","ה'","ו'","ש'"];
  const blockedDaysSet = new Set((settings?.blocked_days || []).map(b => b.date));

  return (
    <div className="bg-background rounded-3xl border border-border shadow-sm overflow-hidden" dir="rtl">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <h2 className="font-bold font-heading text-sm flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.6)]" />
        </h2>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl overflow-hidden border border-border text-xs">
            <button onClick={() => setView("day")} className={`px-3 py-1 font-medium transition-colors ${view === "day" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>יומי</button>
            <button onClick={() => setView("week")} className={`px-3 py-1 font-medium transition-colors ${view === "week" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>שבועי</button>
          </div>
          {view === "week" ? (
            <div className="flex items-center gap-1">
              <button onClick={() => setWeekOffset(w => w - 1)} className="p-1 rounded-lg hover:bg-accent"><ChevronRight className="w-4 h-4" /></button>
              <span className="text-xs font-medium px-1">{weekLabel}</span>
              <button onClick={() => setWeekOffset(w => w + 1)} className="p-1 rounded-lg hover:bg-accent"><ChevronLeft className="w-4 h-4" /></button>
              {weekOffset !== 0 && <button onClick={() => setWeekOffset(0)} className="text-xs text-primary px-2 py-0.5 rounded-lg bg-primary/10">היום</button>}
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button onClick={() => setDayOffset(d => d - 1)} className="p-1 rounded-lg hover:bg-accent"><ChevronRight className="w-4 h-4" /></button>
              <span className="text-xs font-medium px-1">{hebrewDays[currentDay.getDay()]} · {format(currentDay, "d/M/yyyy")}</span>
              <button onClick={() => setDayOffset(d => d + 1)} className="p-1 rounded-lg hover:bg-accent"><ChevronLeft className="w-4 h-4" /></button>
              {dayOffset !== 0 && <button onClick={() => setDayOffset(0)} className="text-xs text-primary px-2 py-0.5 rounded-lg bg-primary/10">היום</button>}
            </div>
          )}
        </div>
      </div>

      {manualAlert && (
        <div className="mx-2 mt-1.5 px-2.5 py-1.5 border rounded-xl text-[11px] flex items-start gap-1.5 bg-amber-950/50 border-amber-600/40 text-amber-300">
          <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
          <div className="flex-1"><span className="font-semibold">{manualAlert.taskTitle}</span> הוזז ידנית מ-{manualAlert.from} ל-{manualAlert.to}.</div>
          <button onClick={() => setManualAlert(null)}><X className="w-3 h-3" /></button>
        </div>
      )}

      <Dialog open={!!deadlineBlockAlert} onOpenChange={(o) => !o && setDeadlineBlockAlert(null)}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl border-red-600/50 bg-red-950/90">
          <DialogHeader>
            <DialogTitle className="text-right flex items-center gap-2 text-red-300">
              <AlertTriangle className="w-6 h-6 text-red-400" /> לא ניתן להזיז!
            </DialogTitle>
          </DialogHeader>
          {deadlineBlockAlert && (
            <div className="space-y-3 text-sm">
              <p className="text-red-200 text-base font-semibold">"{deadlineBlockAlert.taskTitle}"</p>
              <p className="text-red-300">לא ניתן לקבוע משימה ל-<span className="font-bold text-white">{deadlineBlockAlert.targetDate}</span> — תאריך זה אחרי הדד-ליין <span className="font-bold text-white">{deadlineBlockAlert.deadline}</span>.</p>
              <p className="text-red-400 text-xs">המשימה לא הוזזה. {g("בחרי", "בחר")} תאריך לפני הדד-ליין.</p>
              <button onClick={() => setDeadlineBlockAlert(null)} className="w-full bg-red-600 hover:bg-red-700 text-white rounded-xl py-2.5 font-semibold transition-colors">הבנתי</button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!violationAlert} onOpenChange={(o) => !o && setViolationAlert(null)}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl border-amber-600/50 bg-amber-950/90">
          <DialogHeader>
            <DialogTitle className="text-right flex items-center gap-2 text-amber-300">
              <AlertTriangle className="w-6 h-6 text-amber-400" /> הפרת שעות עבודה
            </DialogTitle>
          </DialogHeader>
          {violationAlert && (
            <div className="space-y-3 text-sm">
              <p className="text-amber-200 font-semibold">"{violationAlert.taskTitle}"</p>
              <p className="text-amber-300">{violationAlert.message}</p>
              <div className="bg-amber-900/40 border border-amber-600/30 rounded-xl px-3 py-2 text-amber-200 text-sm font-medium">💡 {violationAlert.suggestion}</div>
              <button onClick={() => setViolationAlert(null)} className="w-full bg-amber-600 hover:bg-amber-700 text-white rounded-xl py-2.5 font-semibold transition-colors">הבנתי</button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!groupMoveAlert} onOpenChange={(o) => !o && setGroupMoveAlert(null)}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-400" /> משימה קבוצתית הוזזה
            </DialogTitle>
          </DialogHeader>
          {groupMoveAlert && (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground"><span className="font-semibold text-foreground">"{groupMoveAlert.task.title}"</span> הוזזה ל-<span className="font-semibold text-primary"> {groupMoveAlert.newDate} {minToTime(groupMoveAlert.newStartMin)}</span>.</p>
              <p className="text-muted-foreground">יש <span className="font-semibold text-foreground">{groupMoveAlert.task.invited_user_ids.length}</span> משתתפים — האם לשלוח להם הזמנה חדשה לאישור המועד?</p>
              <div className="flex gap-2 pt-1">
                <button onClick={sendGroupRescheduleInvites} disabled={sendingGroupInvites}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2 font-semibold text-sm disabled:opacity-50 transition-colors">
                  <Send className="w-4 h-4" /> {sendingGroupInvites ? "שולח..." : "שליחת הזמנות"}
                </button>
                <button onClick={() => setGroupMoveAlert(null)} className="flex-1 border border-border rounded-xl py-2 text-sm text-muted-foreground hover:bg-accent transition-colors">דלג</button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {unscheduled.length > 0 && (
        <div className="px-3 py-1 bg-yellow-950/40 text-yellow-300 text-[10px] border-b border-yellow-700/40">
          ⚠️ {unscheduled.length} משימות לא נכנסו ללוז
        </div>
      )}

      <div
        ref={swipeRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="overflow-x-hidden overflow-y-auto"
        style={{ maxHeight: "80vh" }}>
        <div
          key={slideKey}
          style={{
            animation: slideKey > 0
              ? `slide-in-${slideDir > 0 ? "right" : "left"} 0.22s ease-out`
              : undefined,
          }}>
        {view === "week" ? (
          <div className="flex" dir="rtl">
            <div className="w-9 shrink-0 pt-9 border-l border-border/50">
              <div className="relative" style={{ height: (endHour - startHour) * HOUR_PX }}>
                {Array.from({ length: endHour - startHour }).map((_, i) => (
                  <div key={i} className="absolute text-[11px] text-muted-foreground w-full text-center leading-none" style={{ top: i * HOUR_PX - 4 }}>
                    {String(startHour + i).padStart(2,"0")}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flex: 1, minWidth: 0 }}>
              {days.map(({ date, blocks: dayBlks }) => {
                const isToday = date.toDateString() === today.toDateString();
                const dow = date.getDay();
                const dateStr = format(date, "yyyy-MM-dd");
                const isBlocked = blockedDaysSet.has(dateStr);
                const blockedReason = isBlocked ? (settings?.blocked_days || []).find(b => b.date === dateStr)?.reason : null;
                return (
                  <div key={date.toISOString()} style={{ flex: 1, minWidth: 0, overflow: "hidden", position: "relative" }}>
                    <div className={`text-center h-9 flex flex-col justify-center border-b border-border ${isToday ? "bg-primary/10" : isBlocked ? "bg-stone-300/40" : ""}`}>
                      <div className={`text-[12px] font-bold ${isToday ? "text-primary" : isBlocked ? "text-stone-400" : "text-foreground"}`}>{hebrewDays[dow]}</div>
                      <div className={`text-[11px] ${isToday ? "text-primary" : "text-muted-foreground"}`}>{format(date, "d/M")}</div>
                      {isBlocked && <div className="text-[9px] text-stone-400 leading-none">🚫</div>}
                    </div>
                    {isBlocked && (
                      <div className="absolute inset-0 top-9 pointer-events-none z-10"
                        style={{ background: "repeating-linear-gradient(135deg, rgba(0,0,0,0.03) 0px, rgba(0,0,0,0.03) 4px, transparent 4px, transparent 12px)" }}>
                        <div className="absolute inset-x-0 top-2 flex items-center justify-center">
                          <span style={{ fontSize: "11px", color: "#a8a29e", writingMode: "vertical-rl", transform: "rotate(180deg)", lineHeight: 1.2 }}>
                            {blockedReason || "חסום"}
                          </span>
                        </div>
                      </div>
                    )}
                    <DayColumn date={date} blocks={isBlocked ? [] : dayBlks} catById={catById} isToday={isToday}
                      onDrop={isBlocked ? (e) => e.preventDefault() : handleDrop}
                      onDragOver={isBlocked ? (e) => e.preventDefault() : handleDragOver}
                      onDragStart={handleDragStart}
                      draggingId={draggingBlock?.task?.id} onBlockClick={setSelectedBlock}
                      dragOverInfo={dragOverInfo} draggingBlock={draggingBlock}
                      startHour={startHour} endHour={endHour} />
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div>
            <div className={`text-center py-2 border-b border-border ${currentDay.toDateString() === today.toDateString() ? "bg-primary/10" : ""}`}>
              <span className="font-bold text-sm">
                {["ראשון","שני","שלישי","רביעי","חמישי","שישי","שבת"][currentDay.getDay()]} · {format(currentDay, "d/M/yyyy")}
              </span>
              {dayBlocks.length === 0 && <span className="text-xs text-muted-foreground mr-2">— אין משימות</span>}
            </div>
            <DailyView date={currentDay} blocks={dayBlocks} catById={catById}
              onDrop={handleDrop} onDragOver={handleDragOver} onDragStart={handleDragStart}
              draggingId={draggingBlock?.task?.id} onBlockClick={setSelectedBlock}
              dragOverInfo={dragOverInfo} draggingBlock={draggingBlock}
              startHour={startHour} endHour={endHour} />
          </div>
        )}
        </div>{/* end slide wrapper */}
      </div>

      <div className="flex flex-wrap gap-3 px-3 py-2 border-t border-border/50 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-violet-500/40 border border-violet-400/60 inline-block" /> משימה</span>
        <span className="flex items-center gap-1"><Lock className="w-2.5 h-2.5 text-orange-400" /> אילוץ קבוע</span>
        <span className="flex items-center gap-1"><BookOpen className="w-2.5 h-2.5 text-blue-400" /> מערכת שעות</span>
      </div>

      <TaskDetailModal
        block={selectedBlock}
        catById={catById}
        open={!!selectedBlock}
        onClose={() => setSelectedBlock(null)}
      />
    </div>
  );
}