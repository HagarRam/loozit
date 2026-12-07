import React, { useState, useEffect } from "react";
import { api } from "@/api/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserPlus, X, AlertTriangle, CheckCircle2, Search, Loader2 } from "lucide-react";

export default function InviteUsersSection({ taskData, onInvitesSent, onUsersChanged }) {
  const [email, setEmail] = useState("");
  const [selectedUsers, setSelectedUsers] = useState([]); // {id, email, full_name, avail}
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState(null); // null | "not_found" | user object
  const [me, setMe] = useState(null);

  useEffect(() => {
    api.auth.me().then(setMe);
  }, []);

  const searchByEmail = async () => {
    if (!email.trim()) return;
    setSearching(true);
    setSearchResult(null);
    try {
      // חיפוש בשרת — מחזיר רק מזהה, אימייל ושם (בלי לחשוף את ההגדרות של המשתמש/ת)
      const found = await api.users.findByEmail(email.trim().toLowerCase());
      if (!found || found.id === me?.id) {
        setSearchResult("not_found");
      } else if (selectedUsers.find(u => u.id === found.id)) {
        setSearchResult("already_added");
      } else {
        setSearchResult({
          id: found.id,
          email: found.email,
          full_name: found.display_name || found.email,
        });
      }
    } catch {
      setSearchResult("not_found");
    } finally {
      setSearching(false);
    }
  };

  // Returns: "available" | "unavailable_soft" | "unavailable_hard"
  // hard = permanent constraint (cannot override), soft = day_hours/blocked_days (user can change)
  const checkAvailability = async (userId) => {
    if (!taskData?.deadline) return "available";
    try {
      // השרת בודק זמינות בלי לחשוף את הלוז של המשתמש/ת האחר/ת
      return await api.users.availability(userId, taskData.deadline);
    } catch {
      return "available";
    }
  };

  const addUser = async () => {
    if (!searchResult || searchResult === "not_found" || searchResult === "already_added") return;
    const avail = await checkAvailability(searchResult.id);
    const updated = [...selectedUsers, { ...searchResult, avail }];
    setSelectedUsers(updated);
    if (onUsersChanged) onUsersChanged(updated);
    setSearchResult(null);
    setEmail("");
  };

  const removeUser = (id) => {
    const updated = selectedUsers.filter(u => u.id !== id);
    setSelectedUsers(updated);
    if (onUsersChanged) onUsersChanged(updated);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <UserPlus className="w-4 h-4 text-primary" />
        הזמנת משתמשים לפי אימייל
      </div>

      {/* Email search */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute right-3 top-2.5 text-muted-foreground" />
          <Input
            placeholder="אימייל של המשתמש/ת..."
            value={email}
            onChange={e => setEmail(e.target.value)}
            onKeyDown={e => e.key === "Enter" && searchByEmail()}
            className="pr-9 rounded-xl"
          />
        </div>
        <Button type="button" size="sm" onClick={searchByEmail} disabled={searching || !email.trim()} className="rounded-xl">
          {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : "חיפוש"}
        </Button>
      </div>

      {/* Search result */}
      {searchResult === "not_found" && (
        <p className="text-xs text-destructive">לא נמצא משתמש עם אימייל זה</p>
      )}
      {searchResult === "already_added" && (
        <p className="text-xs text-muted-foreground">משתמש זה כבר נוסף</p>
      )}
      {searchResult && searchResult !== "not_found" && searchResult !== "already_added" && (
        <div className="flex items-center gap-3 px-3 py-2.5 border border-primary/30 rounded-xl bg-primary/5">
          <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary shrink-0">
            {(searchResult.full_name || searchResult.email || "?")[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium">{searchResult.full_name || searchResult.email}</div>
            {searchResult.full_name && <div className="text-xs text-muted-foreground">{searchResult.email}</div>}
          </div>
          <Button type="button" size="sm" onClick={addUser} className="rounded-xl h-7 px-3 text-xs">
            הוספה
          </Button>
        </div>
      )}

      {/* Selected users */}
      {selectedUsers.length > 0 && (
        <div className="space-y-2">
          {selectedUsers.map(user => (
            <div key={user.id} className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm
              ${user.avail === "unavailable_hard" ? "border-orange-400/50 bg-orange-500/10" :
                user.avail === "unavailable_soft" ? "border-yellow-400/50 bg-yellow-500/10" :
                "border-green-400/40 bg-green-500/10"}`}>
              <div className="flex-1 font-medium">{user.full_name || user.email}</div>
              {user.avail === "available" && (
                <span className="text-xs text-green-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> פנוי</span>
              )}
              {user.avail === "unavailable_soft" && (
                <span className="text-xs text-yellow-400 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> לא פנוי</span>
              )}
              {user.avail === "unavailable_hard" && (
                <span className="text-xs text-orange-400 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> אילוץ קבוע</span>
              )}
              <button onClick={() => removeUser(user.id)} className="text-muted-foreground hover:text-destructive">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          {selectedUsers.some(u => u.avail === "unavailable_hard") && (
            <p className="text-xs text-orange-400">🔒 יש משתמשים עם אילוץ קבוע בתאריך זה — ההזמנה תישלח והם יחליטו אם לשנות</p>
          )}
          {selectedUsers.some(u => u.avail === "unavailable_soft") && (
            <p className="text-xs text-yellow-400">⚠️ יש משתמשים שלא פנויים בתאריך זה — ההזמנה תישלח והם יחליטו</p>
          )}
          <p className="text-xs text-muted-foreground text-center">✉️ ההזמנות יישלחו אוטומטית עם הוספת המשימה</p>
        </div>
      )}
    </div>
  );
}