import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import { useRunningApps } from "./RunningAppContext";
import { useApp } from "./AppContext";
import { Notification, NotificationMatch } from "../types/notifications";
import {
  NotificationRuleEngine,
  defaultNotificationRules,
  setLastShownAt,
} from "../lib/notification-rules";
import { usePostHog } from "../lib/analytics";

type NotificationContextValue = {
  notification: Notification | null;
  isShowing: boolean;
  dismiss: () => void;
  click: () => void;
};

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export const useNotification = (): NotificationContextValue => {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotification must be used within NotificationProvider");
  return ctx;
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { frontmost } = useRunningApps();
  const { isOnboardingVisible, toggleSidebar, isSidebarVisible } = useApp();
  const posthog = usePostHog();

  const [notification, setNotification] = useState<Notification | null>(null);
  const matchRef = useRef<NotificationMatch | null>(null);
  const timerRef = useRef<number | null>(null);
  const engineRef = useRef<NotificationRuleEngine>(
    new NotificationRuleEngine(defaultNotificationRules)
  );
  const openedViaRef = useRef<string | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const dismiss = useCallback(() => {
    clearTimer();
    setNotification(null);
    matchRef.current = null;
  }, []);

  const click = useCallback(() => {
    openedViaRef.current = "bubble";
    toggleSidebar();
    dismiss();
  }, [toggleSidebar, dismiss]);

  useEffect(() => {
    const evalRules = async () => {
      if (notification) return;

      const ctx = {
        now: new Date(),
        appName: frontmost?.appName,
        windowTitle: frontmost?.windowTitle,
        isOnboardingVisible,
      };
      const match = await engineRef.current.evaluate(ctx);
      if (!match) return;

      matchRef.current = match;
      setNotification(match.notification);

      await setLastShownAt(match.ruleId, Date.now());
      posthog?.capture("notification_shown", {
        ruleId: match.ruleId,
        notificationId: match.notification.id,
        textLength: match.notification.text?.length,
      });

      const ttl = match.notification.ttlMs ?? 4000;
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        dismiss();
      }, ttl);
    };

    evalRules();
  }, [frontmost, isOnboardingVisible, notification, dismiss, posthog]);

  useEffect(() => {
    if (isSidebarVisible && notification && matchRef.current) {
      const via = openedViaRef.current || "other";
      posthog?.capture("notification_sidebar_opened", {
        ruleId: matchRef.current.ruleId,
        notificationId: matchRef.current.notification.id,
        via,
      });
      openedViaRef.current = null;
    }
  }, [isSidebarVisible, notification, posthog]);

  const value: NotificationContextValue = useMemo(
    () => ({ notification, isShowing: !!notification, dismiss, click }),
    [notification, dismiss, click]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};
