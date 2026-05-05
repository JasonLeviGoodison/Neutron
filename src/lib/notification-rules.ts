import {
  Notification,
  NotificationEvaluationContext,
  NotificationMatch,
  NotificationRule,
} from "../types/notifications";

const LAST_SHOWN_KEY_PREFIX = "notifications.rule";

const getSettingNumber = async (key: string, fallback: number): Promise<number> => {
  const res = await window.electronAPI.getInternalSetting(key);
  const v = res?.value;
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : fallback;
};

export const getLastShownAt = async (ruleId: string): Promise<number | null> => {
  const key = `${LAST_SHOWN_KEY_PREFIX}.${ruleId}.lastShownAt`;
  const res = await window.electronAPI.getInternalSetting(key);
  const n = typeof res?.value === "number" ? res.value : Number(res?.value);
  return Number.isFinite(n) ? n : null;
};

export const setLastShownAt = async (ruleId: string, ts: number): Promise<void> => {
  const key = `${LAST_SHOWN_KEY_PREFIX}.${ruleId}.lastShownAt`;
  await window.electronAPI.setInternalSetting(key, ts);
};

export const isWithinHourWindow = (d: Date, startHour: number, endHour: number): boolean => {
  const h = d.getHours();
  return h >= startHour && h < endHour;
};

export const hasCadenceElapsed = (
  now: number,
  last: number | null,
  cadenceDays?: number
): boolean => {
  if (!cadenceDays) return true;
  if (last == null) return true;
  const ms = cadenceDays * 24 * 60 * 60 * 1000;
  return now - last >= ms;
};

export const hasCooldownElapsed = (
  now: number,
  last: number | null,
  cooldownMs?: number
): boolean => {
  if (!cooldownMs) return true;
  if (last == null) return true;
  return now - last >= cooldownMs;
};

export const rollProbability = (p: number): boolean => {
  if (p >= 1) return true;
  if (p <= 0) return false;
  return Math.random() < p;
};

export class NotificationRuleEngine {
  private rules: NotificationRule[];

  constructor(rules: NotificationRule[] = []) {
    this.rules = rules;
  }

  addRule(rule: NotificationRule): void {
    this.rules.push(rule);
  }

  async evaluate(ctx: NotificationEvaluationContext): Promise<NotificationMatch | null> {
    for (const rule of this.rules) {
      const ruleId = rule.id;

      if (rule.hourWindow) {
        const within = isWithinHourWindow(ctx.now, rule.hourWindow.start, rule.hourWindow.end);
        if (!within) continue;
      }

      const last = await getLastShownAt(ruleId);
      const cadenceDays = await getSettingNumber(
        `notifications.${ruleId}.cadenceDays`,
        rule.cadenceDays ?? 0
      );
      const probability = await getSettingNumber(
        `notifications.${ruleId}.probability`,
        rule.probability ?? 1
      );

      const nowTs = ctx.now.getTime();
      if (!hasCadenceElapsed(nowTs, last, cadenceDays)) continue;
      if (!hasCooldownElapsed(nowTs, last, rule.cooldownMs)) continue;
      if (!rollProbability(probability)) continue;

      const should = await rule.shouldShow(ctx);
      if (!should) continue;

      const notification = rule.build(ctx);
      return { ruleId, notification };
    }
    return null;
  }
}

export const defaultNotificationRules: NotificationRule[] = [
  {
    id: "intro-morning",
    hourWindow: { start: 9, end: 11 },
    cadenceDays: 1,
    probability: 1,
    shouldShow: ({ isOnboardingVisible }) => !isOnboardingVisible,
    build: () => ({
      id: "intro-morning",
      text: "Good morning! Let me know if I can help today",
      ttlMs: 6000,
    }),
  },
  {
    id: "chatgpt-reminder",
    cooldownMs: 30 * 60 * 1000,
    shouldShow: ({ windowTitle, isOnboardingVisible }) =>
      !isOnboardingVisible && (windowTitle || "").toLowerCase().includes("chatgpt"),
    build: () => ({ id: "chatgpt-reminder", text: "Hey! Don't forget I can help", ttlMs: 4000 }),
  },
];
