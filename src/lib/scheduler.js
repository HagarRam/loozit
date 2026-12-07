import { DEFAULT_DAY_HOURS } from "./colors";

const toMin = (t) => {
  const [h, m] = (t || "00:00").split(":").map(Number);
  return h * 60 + m;
};

// Score: higher = more urgent. Combines urgency weight & deadline proximity.
function score(task) {
  const w = { low: 1, medium: 2, high: 3 }[task.urgency || "medium"];
  let deadlineScore = 0;
  if (task.deadline) {
    const days = Math.max(0, (new Date(task.deadline) - new Date()) / 86400000);
    deadlineScore = 10 / (days + 1);
  }
  return w * 2 + deadlineScore;
}

/**
 * Calculates total free minutes available from today until (and including) deadline date.
 * Used for deadline validation in task creation.
 */
export function calcFreeMinutesUntilDeadline(settings, deadlineStr, numDays = 60) {
  const dayHours = settings?.day_hours || DEFAULT_DAY_HOURS;
  const allConstraints = [
    ...(settings?.constraints || []),
    ...(settings?.timetable || []),
  ];
  const blockedDays = (settings?.blocked_days || []).map((b) => b.date);
  const breakMinutes = settings?.break_minutes || 0;

  const now = new Date();
  const deadline = new Date(deadlineStr + "T23:59:59");
  let totalFree = 0;

  for (let d = 0; d < numDays; d++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    if (date > deadline) break;
    const dateStr = date.toISOString().slice(0, 10);
    if (blockedDays.includes(dateStr)) continue;
    const dow = date.getDay();
    const dh = dayHours[dow] || dayHours[String(dow)];
    if (!dh || !dh.active) continue;

    let dayStart = toMin(dh.start);
    const dayEnd = toMin(dh.end);
    if (d === 0) {
      const nowMin = now.getHours() * 60 + now.getMinutes();
      dayStart = Math.max(dayStart, Math.ceil(nowMin / 15) * 15);
    }

    // Busy intervals from constraints + timetable
    const busy = allConstraints
      .filter((c) => Number(c.day) === dow)
      .map((c) => ({ start: toMin(c.start_time), end: toMin(c.end_time) }))
      .sort((a, b) => a.start - b.start);

    let freeMinutes = dayEnd - dayStart;
    for (const b of busy) {
      const overlapStart = Math.max(b.start, dayStart);
      const overlapEnd = Math.min(b.end, dayEnd);
      if (overlapEnd > overlapStart) freeMinutes -= (overlapEnd - overlapStart);
    }

    totalFree += Math.max(0, freeMinutes - breakMinutes);
  }

  return totalFree;
}

/**
 * Builds a smart schedule for the next `numDays` days.
 * Supports auto-split: if a task doesn't fit in a slot, it splits across days.
 * Constraints and timetable entries are hard-blocked — no tasks ever overlap them.
 * Returns array of blocks: { type: 'task'|'constraint'|'timetable', date, startMin, endMin, task?, constraint?, isSplit?, splitPart? }
 */
export function buildSchedule(tasks, settings, numDays = 7) {
  const dayHours = settings?.day_hours || DEFAULT_DAY_HOURS;
  const allConstraints = [
    ...(settings?.constraints || []).map(c => ({ ...c, _source: "constraint" })),
    ...(settings?.timetable || []).map(c => ({ ...c, _source: "timetable" })),
  ];
  const blockedDays = (settings?.blocked_days || []).map((b) => b.date);
  const breakMinutes = settings?.break_minutes || 0;
  const blocks = [];

  const now = new Date();

  const validTasks = (tasks || []).filter((t) => t && t.id && t.title);
  const pinned = validTasks.filter(
    (t) => t.status !== "done" && t.estimated_minutes > 0 && t.scheduled_date
  );
  const unpinned = validTasks
    .filter((t) => t.status !== "done" && t.estimated_minutes > 0 && !t.scheduled_date)
    .sort((a, b) => score(b) - score(a));

  for (const task of pinned) {
    const [y, mo, d] = task.scheduled_date.split("-").map(Number);
    const date = new Date(y, mo - 1, d);
    const dow = date.getDay();
    const dh = dayHours[dow] || dayHours[String(dow)];
    let startMin;
    if (task.scheduled_start_time) {
      startMin = toMin(task.scheduled_start_time);
    } else {
      startMin = (dh && dh.active) ? toMin(dh.start) : 8 * 60;
    }
    // Use actual_minutes if it exceeds estimated (user extended the task)
    const dur = Math.round(Math.max(task.estimated_minutes, task.actual_minutes || 0));
    blocks.push({ type: "task", date, startMin, endMin: startMin + dur, task });
  }

  // Auto-split queue: each entry has { task, remainingMinutes }
  const queue = unpinned.map(t => ({ task: t, remaining: Math.round(t.estimated_minutes) }));

  for (let d = 0; d < numDays; d++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    const dateStr = date.toISOString().slice(0, 10);
    if (blockedDays.includes(dateStr)) continue;
    const dow = date.getDay();
    const dh = dayHours[dow] || dayHours[String(dow)];
    if (!dh || !dh.active) continue;

    let dayStart = toMin(dh.start);
    const dayEnd = toMin(dh.end);
    if (d === 0) {
      const nowMin = now.getHours() * 60 + now.getMinutes();
      dayStart = Math.max(dayStart, Math.ceil(nowMin / 15) * 15);
    }

    const busy = allConstraints
      .filter((c) => Number(c.day) === dow)
      .map((c) => ({ start: toMin(c.start_time), end: toMin(c.end_time), c }))
      .sort((a, b) => a.start - b.start);

    busy.forEach(({ start, end, c }) => {
      blocks.push({
        type: c._source === "timetable" ? "timetable" : "constraint",
        date,
        startMin: start,
        endMin: end,
        constraint: c,
      });
    });

    const slots = [];
    let cursor = dayStart;
    for (const b of busy) {
      if (b.start > cursor) slots.push({ start: cursor, end: Math.min(b.start, dayEnd) });
      cursor = Math.max(cursor, b.end);
    }
    if (cursor < dayEnd) slots.push({ start: cursor, end: dayEnd });

    for (const slot of slots) {
      let pos = slot.start;
      let i = 0;
      while (i < queue.length && pos < slot.end) {
        const entry = queue[i];
        const slotAvail = slot.end - pos;

        if (slotAvail <= 0) break;

        if (entry.remaining <= slotAvail) {
          // Fits entirely
          const isSplit = entry.remaining < Math.round(entry.task.estimated_minutes);
          blocks.push({
            type: "task",
            date,
            startMin: pos,
            endMin: pos + entry.remaining,
            task: entry.task,
            isSplit,
          });
          pos += entry.remaining + breakMinutes;
          queue.splice(i, 1);
        } else {
          // Partial fit — split: fill the slot, carry remainder to next day
          blocks.push({
            type: "task",
            date,
            startMin: pos,
            endMin: slot.end,
            task: entry.task,
            isSplit: true,
          });
          entry.remaining -= slotAvail;
          pos = slot.end; // slot exhausted
          i++;
        }
      }
    }
  }

  return { blocks, unscheduled: queue.map(e => e.task) };
}

export const minToTime = (m) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;