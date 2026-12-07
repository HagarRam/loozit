import React, { useState, useEffect } from "react";
import { useTasks, useCategories, useSettings } from "@/hooks/useAppData";
import { api } from "@/api/client";
import TaskCard from "@/components/tasks/TaskCard";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClipboardList } from "lucide-react";
import { g } from "@/lib/gender";

export default function Tasks() {
  const { data: tasks } = useTasks();
  const { data: settings } = useSettings();
  const { data: categories } = useCategories(settings?.profile_type);
  const [status, setStatus] = useState("pending");
  const [catFilter, setCatFilter] = useState("all");
  const [userId, setUserId] = useState(null);
  useEffect(() => { api.auth.me().then(u => setUserId(u?.id)); }, []);

  const safeTasks = (tasks || []).filter(t => t && t.id && t.title);
  const safeCategories = categories || [];
  const catById = Object.fromEntries(safeCategories.map((c) => [c.id, c]));
  const filtered = safeTasks
    .filter((t) => (status === "all" ? true : status === "done" ? t.status === "done" : t.status !== "done"))
    .filter((t) => catFilter === "all" || t.category_id === catFilter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-2xl font-bold font-heading">📋 המשימות שלי</h2>
        <div className="flex gap-2 items-center flex-wrap">
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="w-40 rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל הקטגוריות</SelectItem>
              {safeCategories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.emoji} {c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Tabs value={status} onValueChange={setStatus}>
            <TabsList>
              <TabsTrigger value="pending">פתוחות</TabsTrigger>
              <TabsTrigger value="done">הושלמו</TabsTrigger>
              <TabsTrigger value="all">הכל</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground bg-card rounded-3xl border border-border">
          <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-40" />
          אין משימות כאן. {g("לחצי", "לחץ")} על "משימה חדשה" למעלה ✨
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((task) => (
            <TaskCard key={task.id} task={task} category={catById[task.category_id]} userId={userId} />
          ))}
        </div>
      )}
    </div>
  );
}