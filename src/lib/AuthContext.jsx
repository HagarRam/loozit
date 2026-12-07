import React, { createContext, useState, useContext, useEffect, useCallback } from "react";
import { api, supabase } from "@/api/client";
import { queryClientInstance } from "@/lib/query-client";

const AuthContext = createContext();

const toUser = (u) =>
  u && {
    id: u.id,
    email: u.email,
    full_name: u.user_metadata?.full_name || "",
    role: u.app_metadata?.role || "user",
  };

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(toUser(session?.user));
      setIsLoadingAuth(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(toUser(session?.user));
      setIsLoadingAuth(false);
      if (event === "SIGNED_OUT") queryClientInstance.clear();
    });
    return () => subscription.unsubscribe();
  }, []);

  const logout = useCallback((shouldRedirect = true) => {
    api.auth.logout(shouldRedirect ? "/login" : undefined);
  }, []);

  const navigateToLogin = useCallback(() => api.auth.redirectToLogin(), []);
  const checkUserAuth = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(toUser(session?.user));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoadingAuth,
        isLoadingPublicSettings: false,
        authChecked: !isLoadingAuth,
        authError: null,
        logout,
        navigateToLogin,
        checkUserAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
