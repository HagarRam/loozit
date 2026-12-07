import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { api } from "@/api/client";
import { DEFAULT_DAY_HOURS } from "@/lib/colors";
import { getGender, setGender } from "@/lib/gender";

export function useCategories(profileType) {
  return useQuery({
    queryKey: ["categories", profileType],
    queryFn: async () => {
      const all = await api.entities.Category.list();
      // Filter by profile
      const filtered = profileType
        ? all.filter(c => !c.profile_type || c.profile_type === profileType || c.profile_type === "all")
        : all;
      // Deduplicate by name (keep first occurrence)
      const seen = new Set();
      return filtered.filter(c => {
        if (seen.has(c.name)) return false;
        seen.add(c.name);
        return true;
      });
    },
    initialData: [],
  });
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => api.auth.me(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useTasks() {
  return useQuery({
    queryKey: ["tasks"],
    queryFn: async () => {
      const me = await api.auth.me();
      // Fetch tasks owned by this user (created_by_id) OR tasks where owner_id matches
      const owned = await api.entities.Task.filter({ created_by_id: me.id }, "-created_date", 200);
      return owned;
    },
    initialData: [],
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const me = await api.auth.me();
      const list = await api.entities.UserSettings.filter({ created_by_id: me.id });
      if (list.length > 0) {
        const s = list[0];
        if (s.gender) setGender(s.gender);
        // Ensure email, display_name and gender are saved (email is used for invite lookup)
        const needsName = !s.display_name || s.display_name === me.email?.split("@")[0] || s.display_name === me.email;
        if (!s.email || needsName || !s.gender) {
          const patch = {
            email: me.email,
            display_name: needsName ? (me.full_name || s.display_name || me.email) : s.display_name,
            gender: s.gender || getGender(),
          };
          await api.entities.UserSettings.update(s.id, patch);
          return { ...s, ...patch };
        }
        return s;
      }
      return api.entities.UserSettings.create({
        day_hours: DEFAULT_DAY_HOURS,
        constraints: [],
        email: me.email,
        display_name: me.full_name || me.email,
        profile_type: localStorage.getItem("loozit_profile_type") || "student",
        gender: getGender(),
      });
    },
  });
}

export function useTaskMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["tasks"] });
  const createTask = useMutation({
    mutationFn: (data) => api.entities.Task.create(data),
    onSuccess: invalidate,
  });
  const updateTask = useMutation({
    mutationFn: ({ id, data }) => api.entities.Task.update(id, data),
    onSuccess: invalidate,
  });
  const deleteTask = useMutation({
    mutationFn: (id) => api.entities.Task.delete(id),
    onSuccess: invalidate,
  });
  return { createTask, updateTask, deleteTask };
}