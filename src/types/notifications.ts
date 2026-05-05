export type Notification = {
  id: string;
  text: string;
  ttlMs?: number;
};

export type NotificationEvaluationContext = {
  now: Date;
  appName?: string;
  windowTitle?: string;
  isOnboardingVisible: boolean;
};

export type NotificationRule = {
  id: string;
  shouldShow: (ctx: NotificationEvaluationContext) => Promise<boolean> | boolean;
  build: (ctx: NotificationEvaluationContext) => Notification;
  storageKey?: string;
  cadenceDays?: number;
  cooldownMs?: number;
  probability?: number; // 0..1
  hourWindow?: { start: number; end: number };
};

export type NotificationMatch = {
  ruleId: string;
  notification: Notification;
};
