import React, { useState, useEffect, useRef, Suspense } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { api } from "@/api/client";
import SplashScreen from "@/components/SplashScreen";
import PageTransition from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Zap, Calendar, ClipboardList, ListChecks, BarChart3, Settings, LogOut, Menu, MessageCircle, BookOpen, GraduationCap } from "lucide-react";
import NewTaskModal from "@/components/tasks/NewTaskModal";
import TourGuide from "@/components/TourGuide";
import FeedbackModal from "@/components/FeedbackModal";
import { g } from "@/lib/gender";

const navItems = [
  { to: "/", label: "עכשיו", icon: Zap },
  { to: "/calendar", label: "לוח", icon: Calendar },
  { to: "/tasks", label: "משימות", icon: ClipboardList },
  { to: "/todos", label: "תזכורות", icon: ListChecks },
  { to: "/settings", label: "הגדרות", icon: Settings },
];


export default function Layout() {
  const navigate = useNavigate();
  const [showSplash, setShowSplash] = useState(() => !sessionStorage.getItem("splash_done_v2"));
  const [showNewTask, setShowNewTask] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showHelpMenu, setShowHelpMenu] = useState(false);
  const helpMenuRef = useRef(null);
  const navRef = useRef(null);
  const [userName, setUserName] = useState("");
  const [userId, setUserId] = useState(null);
  const [profileType, setProfileType] = useState("student");

  useEffect(() => {
    api.auth.me().then(async (u) => {
      let name = "";
      // 1. Try auth full_name
      const fullName = u?.full_name || "";
      if (fullName && !fullName.includes("@")) {
        name = fullName.split(" ")[0];
      }
      // 2. Fallback: localStorage stored during registration
      if (!name) {
        const storedName = localStorage.getItem("loozit_full_name") || "";
        if (storedName && !storedName.includes("@")) {
          name = storedName.split(" ")[0];
          // Try to sync it to auth profile if missing
          api.auth.updateMe({ full_name: storedName }).catch(() => {});
        }
      }
      // 3. Fallback: UserSettings display_name
      if (!name) {
        const settings = await api.entities.UserSettings.filter({ created_by_id: u.id }).catch(() => []);
        const dn = settings?.[0]?.display_name || "";
        if (dn && !dn.includes("@")) {
          name = dn.split(" ")[0];
        }
      }
      setUserName(name);
      setUserId(u?.id || null);

      // Detect profile type from settings for tour
      const allSettings = await api.entities.UserSettings.filter({ created_by_id: u.id }).catch(() => []);
      const pt = allSettings?.[0]?.profile_type || localStorage.getItem("loozit_profile_type") || "student";
      setProfileType(pt);

      // Show tour automatically only for returning users (not new_user flow — handled in Home.jsx)
      const isNewUser = new URLSearchParams(window.location.search).get("new_user") === "1";
      if (!isNewUser) {
        const uid = u?.id || "guest";
        const tourKey = `loozit_tour_done_${uid}`;
        // Only show if tour was already marked as done once (meaning onboarding already ran)
        // New users go through onboarding → tour via Home.jsx, so don't show here
        if (localStorage.getItem(tourKey) === "manual") {
          // never auto-show; only via help button
        }
      }
    }).catch(() => {});
  }, []);

  // Mouse wheel → horizontal scroll on nav bar
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const handler = (e) => {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, []);

  // Close help menu on outside click
  useEffect(() => {
    if (!showHelpMenu) return;
    const handler = (e) => {
      if (helpMenuRef.current && !helpMenuRef.current.contains(e.target)) {
        setShowHelpMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => { document.removeEventListener("mousedown", handler); document.removeEventListener("touchstart", handler); };
  }, [showHelpMenu]);

  return (
    <div dir="rtl" className="min-h-screen bg-background font-body">
      {showSplash && <SplashScreen onDone={() => { sessionStorage.setItem("splash_done_v2", "1"); setShowSplash(false); }} />}
      <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-lg border-b border-border">
        <div className="max-w-5xl mx-auto px-5">
          {/* Top row: logo+greeting on RIGHT, actions on LEFT */}
          <div className="flex items-center justify-between py-3">
            {/* LEFT: logo + greeting */}
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Loozit"
                className="w-8 h-8 rounded-xl object-contain" />
              

            </div>
            {/* RIGHT: action buttons */}
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setShowNewTask(true)}
                className="rounded-xl h-8 px-3 bg-purple-500 hover:bg-purple-600 text-white border border-purple-400 text-sm font-semibold gap-1.5 shadow-sm"
                variant="ghost"
                title="משימה חדשה">
                
                <Plus className="w-4 h-4" />
                משימה חדשה
              </Button>
              <button
                onClick={() => setShowLogoutConfirm(true)}
                className="flex items-center justify-center text-stone-600 hover:text-stone-800 bg-stone-200 hover:bg-stone-300 border border-stone-300 rounded-xl w-8 h-8 transition-all"
                title="התנתקות">
                
                <LogOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => navigate("/results")}
                className="flex items-center justify-center text-stone-600 hover:text-stone-800 bg-stone-200 hover:bg-stone-300 border border-stone-300 rounded-xl w-8 h-8 transition-all"
                title="תוצאות"
                aria-label="תוצאות">
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
              {/* Help dropdown */}
              <div className="relative" ref={helpMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowHelpMenu(v => !v)}
                  title="תפריט"
                  aria-label="תפריט"
                  className="flex items-center justify-center text-stone-600 hover:text-stone-800 bg-stone-200 hover:bg-stone-300 border border-stone-300 rounded-xl w-8 h-8 transition-all relative z-10">
                  <Menu className="w-4 h-4" />
                </button>
                {showHelpMenu && (
                  <div className="absolute left-0 top-10 z-50 min-w-[180px] bg-card border border-border rounded-2xl shadow-lg py-1 overflow-hidden">
                    <button onClick={() => { setShowFeedback(true); setShowHelpMenu(false); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-accent transition-colors text-right">
                      <MessageCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      בקשות ותקלות
                    </button>
                    <button onClick={() => { setShowTour(true); setShowHelpMenu(false); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-accent transition-colors text-right">
                      <BookOpen className="w-4 h-4 text-purple-500 shrink-0" />
                      הדרכה
                    </button>
                    <div className="border-t border-border my-1" />
                    <button onClick={() => { navigate("/invites"); setShowHelpMenu(false); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-accent transition-colors text-right">
                      <GraduationCap className="w-4 h-4 text-green-500 shrink-0" />
                      תיאום קבוצתי
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* Nav — horizontally scrollable on mobile */}
          <nav
            ref={navRef}
            className="-mb-px"
            style={{
              display: "flex",
              overflowX: "auto",
              overflowY: "visible",
              scrollBehavior: "smooth",
              WebkitOverflowScrolling: "touch",
              gap: "2px",
              paddingBottom: "4px",
              scrollbarWidth: "thin",
              scrollbarColor: "hsl(var(--border)) transparent",
            }}>
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                    isActive
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`
                }>
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
            {/* Trailing spacer so last tab doesn't hug the edge */}
            <span style={{ flexShrink: 0, width: "12px" }} />
          </nav>
        </div>
      </header>
      <main
        className="max-w-5xl mx-auto px-4 py-6">
        <AnimatePresence mode="wait">
          <PageTransition>
            <Suspense fallback={<div className="flex justify-center py-20"><div className="w-7 h-7 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>}>
              <Outlet />
            </Suspense>
          </PageTransition>
        </AnimatePresence>
      </main>
      <NewTaskModal open={showNewTask} onClose={() => setShowNewTask(false)} />
      <TourGuide open={showTour} onClose={() => setShowTour(false)} userId={userId} profileType={profileType} />
      <FeedbackModal open={showFeedback} onClose={() => setShowFeedback(false)} />

      <Dialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <DialogContent dir="rtl" className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-right">התנתקות</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{g("בטוחה שרוצה להתנתק?", "בטוח שרוצה להתנתק?")}</p>
          <div className="flex gap-2 mt-2">
            <Button onClick={() => api.auth.logout("/login")} variant="destructive" className="flex-1 rounded-xl">
              כן, להתנתק
            </Button>
            <Button onClick={() => setShowLogoutConfirm(false)} variant="outline" className="flex-1 rounded-xl">
              ביטול
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>);

}