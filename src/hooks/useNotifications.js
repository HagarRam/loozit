// 5-minute popup mechanism REMOVED per user request.
// This file is kept for the useNotificationPermission export only.

export function useNotificationPermission() {
  const requestPermission = async () => {
    if (!("Notification" in window)) return false;
    if (Notification.permission === "granted") return true;
    const result = await Notification.requestPermission();
    return result === "granted";
  };
  return {
    requestPermission,
    permission: typeof window !== "undefined" && "Notification" in window ? Notification.permission : "denied",
  };
}