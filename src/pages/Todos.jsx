import React, { useState, useEffect } from "react";
import { api } from "@/api/client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, X, Bell } from "lucide-react";

export default function Todos() {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    api.auth.me().then(u => setUserId(u?.id || null)).catch(() => {});
  }, []);

  const { data: todos } = useQuery({
    queryKey: ["todos", userId],
    queryFn: () => userId ? api.entities.Todo.filter({ created_by_id: userId }, "-created_date") : [],
    initialData: [],
    enabled: !!userId,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["todos"] });
  const create = useMutation({ mutationFn: (title) => api.entities.Todo.create({ title }), onSuccess: invalidate });
  const toggle = useMutation({ mutationFn: ({ id, done }) => api.entities.Todo.update(id, { done }), onSuccess: invalidate });
  const remove = useMutation({ mutationFn: (id) => api.entities.Todo.delete(id), onSuccess: invalidate });

  const add = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    create.mutate(text.trim());
    setText("");
  };

  const done = todos.filter((t) => t.done);
  const pending = todos.filter((t) => !t.done);

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="bg-card rounded-3xl border border-border p-5 shadow-sm">
        <h2 className="text-xl font-bold font-heading mb-4 flex items-center gap-2">
          <Bell className="w-5 h-5 text-primary" /> תזכורות
        </h2>
        <form onSubmit={add} className="flex gap-2">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="תזכורת חדשה... (Enter לשמירה)" className="rounded-xl" />
          <Button type="submit" size="icon" className="rounded-xl shrink-0">
            <Plus className="w-4 h-4" />
          </Button>
        </form>
      </div>

      {pending.length > 0 && (
        <div className="space-y-2">
          {pending.map((todo) => (
            <div key={todo.id} className="bg-card border border-border rounded-2xl px-4 py-3 flex items-center gap-3">
              <Checkbox checked={false} onCheckedChange={() => toggle.mutate({ id: todo.id, done: true })} />
              <span className="flex-1">{todo.title}</span>
              <button onClick={() => remove.mutate(todo.id)} className="text-muted-foreground hover:text-destructive">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {pending.length === 0 && (
        <div className="text-center py-8 text-muted-foreground text-sm">אין תזכורות 🎉</div>
      )}

      {done.length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground mb-2 px-1">הושלמו ({done.length})</p>
          <div className="space-y-1.5">
            {done.map((todo) => (
              <div key={todo.id} className="bg-card border border-border rounded-2xl px-4 py-2.5 flex items-center gap-3 opacity-50">
                <Checkbox checked={true} onCheckedChange={() => toggle.mutate({ id: todo.id, done: false })} />
                <span className="flex-1 line-through text-muted-foreground text-sm">{todo.title}</span>
                <button onClick={() => remove.mutate(todo.id)} className="text-muted-foreground hover:text-destructive">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}