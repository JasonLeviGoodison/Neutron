import React from "react";
import PlainModal from "./PlainModal";
import Button from "./Button";
import { Check, Loader2, AlertTriangle, ShieldAlert, X } from "lucide-react";
import { useUserTier } from "../contexts/UserTierContext";
import { usePostHog } from "../lib/analytics";
import useDowngradeToFree from "../hooks/useDowngradeToFree";

interface UpgradePaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  source?: string;
}

type PlanKey = "pro" | "free";
interface PlanOption {
  key: PlanKey;
  title: string;
  price: string;
  billed: string;
  highlight: string;
  badge?: string;
  discount?: string;
  promo?: string;
}

const proBenefits = [
  "Up to 10,000 credits per month",
  "Access to advanced AI models",
  "Priority customer support",
  "Access to AI actions and automations",
  "Access to all voice features",
];

const downgradePlanOptions: PlanOption[] = [
  {
    key: "pro",
    title: "Premium",
    price: "$10 for first month",
    billed: "Billed monthly",
    highlight: "Full premium access",
    badge: "Most popular",
    discount: "50% off",
    promo: "50% off the first month",
  },
  {
    key: "free",
    title: "Free tier",
    price: "$0",
    billed: "Current plan",
    highlight: "Limited access",
  },
];

const footerLinks: { label: string; href: string }[] = [];

const UpgradePaywallModal: React.FC<UpgradePaywallModalProps> = ({ isOpen, onClose, source }) => {
  const [isLoading, setIsLoading] = React.useState(false);
  const [selectedPlan, setSelectedPlan] = React.useState<PlanKey>("pro");
  const { isFreeTrial } = useUserTier();
  const isDowngrade = source === "rate_limit" && isFreeTrial;
  const downgradeMutation = useDowngradeToFree();
  const posthog = usePostHog();

  React.useEffect(() => {
    setSelectedPlan("pro");
  }, [isDowngrade]);

  const handleSelectPlan = React.useCallback(
    (planKey: PlanKey) => {
      setSelectedPlan(planKey);
      posthog?.capture("upgrade_plan_selected", { plan: planKey, source });
    },
    [posthog, source]
  );

  const handleUpgrade = React.useCallback(() => {
    setIsLoading(true);
    const action = async () => {
      posthog?.capture("upgrade_option_clicked", { source, plan: selectedPlan });
      onClose();
    };
    action().finally(() => {
      setIsLoading(false);
    });
  }, [onClose, posthog, selectedPlan, source]);

  const handleDowngrade = React.useCallback(() => {
    downgradeMutation.mutate(
      {},
      {
        onSettled: () => {
          posthog?.capture("downgrade_to_free_clicked");
          onClose();
        },
      }
    );
  }, [downgradeMutation, onClose, posthog]);

  const handleFooterLink = React.useCallback((url: string) => {
    window.electronAPI?.openExternal?.(url);
  }, []);
  const isFreePlanSelected = selectedPlan === "free";
  const primaryPending =
    isDowngrade && isFreePlanSelected ? downgradeMutation.isPending : isLoading;
  const primaryDisabled = primaryPending;
  const primaryAction = React.useCallback(() => {
    if (isDowngrade && isFreePlanSelected) {
      handleDowngrade();
      return;
    }
    handleUpgrade();
  }, [handleDowngrade, handleUpgrade, isDowngrade, isFreePlanSelected]);

  const primaryCtaLabel = React.useMemo(() => {
    if (isDowngrade) {
      if (isFreePlanSelected) {
        return downgradeMutation.isPending ? "Downgrading..." : "Downgrade to Free tier";
      }
      return isLoading ? "Opening checkout..." : "Upgrade to Pro";
    }
    return isLoading ? "Opening checkout..." : "Upgrade to Pro";
  }, [downgradeMutation.isPending, isDowngrade, isFreePlanSelected, isLoading]);

  return (
    <PlainModal isOpen={isOpen} onClose={onClose}>
      <div className="relative mx-auto max-w-[640px]">
        <div className="relative overflow-hidden rounded-[32px] border border-white/60 bg-gradient-to-b from-white via-white to-zinc-100 px-8 py-8 shadow-[0_40px_120px_-60px_rgba(15,23,42,0.25)] sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -top-16 right-6 h-44 w-44 rounded-full bg-rose-200/50 blur-[120px]" />
          <div className="pointer-events-none absolute bottom-[-70px] left-[-60px] h-48 w-48 rounded-full bg-sky-200/50 blur-[110px]" />
          <button
            type="button"
            onClick={onClose}
            className="absolute right-6 top-6 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white/70 text-zinc-600 transition hover:bg-white hover:text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-400/60"
            aria-label="Close"
          >
            <X className="h-4 w-4 pointer-events-none" />
          </button>
          <div className="relative space-y-8 text-zinc-900">
            <div className="pt-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-zinc-500">
              {"Upgrade to Premium"}
            </div>
            {isDowngrade ? (
              <div className="space-y-6 text-zinc-900">
                <div className="space-y-3 text-center">
                  <h1 className="text-2xl font-black tracking-tight text-zinc-900">
                    You've hit the free trial limit
                  </h1>
                  <p className="text-sm text-zinc-500">
                    Choose how you want to continue with Neutron.
                  </p>
                </div>
                <div className="space-y-5">
                  <div className="rounded-[28px] border border-zinc-200 bg-white/80 p-6 shadow-[0_12px_40px_-24px_rgba(15,23,42,0.35)] backdrop-blur-md">
                    <div className="grid gap-4">
                      {downgradePlanOptions.map((plan) => {
                        const isActive = plan.key === selectedPlan;
                        return (
                          <button
                            key={plan.key}
                            type="button"
                            onClick={() => handleSelectPlan(plan.key)}
                            className={`relative overflow-visible rounded-[24px] border px-6 py-5 text-left transition focus:outline-none focus:ring-2 focus:ring-sky-300/60 ${
                              isActive
                                ? "border-sky-400/70 bg-sky-100/40 shadow-[0_24px_60px_-30px_rgba(14,165,233,0.65)]"
                                : "border-zinc-200 bg-white/70 hover:border-zinc-300 hover:bg-white"
                            }`}
                          >
                            {plan.discount ? (
                              <span className="absolute -top-4 right-6 rounded-full bg-sky-600 text-xs font-semibold uppercase tracking-[0.2em] text-white shadow-[0_10px_30px_-18px_rgba(2,132,199,0.6)]">
                                <span className="inline-block px-4 py-1.5">{plan.discount}</span>
                              </span>
                            ) : null}
                            <div className="flex flex-col gap-4">
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex flex-wrap items-baseline gap-2 text-lg font-semibold text-zinc-900 sm:flex-nowrap">
                                  <span>{plan.title}</span>
                                  <span className="text-zinc-500 whitespace-nowrap">
                                    – {plan.price}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center justify-end gap-3 text-sm">
                                  <span
                                    className={`font-semibold ${
                                      isActive ? "text-sky-700" : "text-zinc-400"
                                    }`}
                                  >
                                    {plan.highlight}
                                  </span>
                                  {plan.badge ? (
                                    <span className="rounded-full bg-sky-500/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-sky-700">
                                      {plan.badge}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              <p className="text-sm text-zinc-500">
                                {plan.promo ? `${plan.promo} · ${plan.billed}` : plan.billed}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {isFreePlanSelected ? (
                    <div className="space-y-3 rounded-[28px] border border-amber-200 bg-amber-50 p-5">
                      <div className="flex items-start gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500">
                          <AlertTriangle className="h-4 w-4 text-white" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-base font-semibold text-zinc-900">
                            Model access is limited
                          </h3>
                          <p className="text-sm text-zinc-600">
                            You'll use limited AI models with reduced quality on the Free tier.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500">
                          <ShieldAlert className="h-4 w-4 text-white" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-base font-semibold text-zinc-900">
                            Privacy settings changed
                          </h3>
                          <p className="text-sm text-zinc-600">
                            Your data may be used for training on the Free tier. Pro restores
                            privacy.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-[28px] border border-sky-200 bg-sky-50 p-6">
                      {proBenefits.map((benefit) => (
                        <div key={benefit} className="flex items-start gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white shadow-[0_12px_32px_-26px_rgba(14,165,233,0.6)] ring-1 ring-sky-200/70">
                            <Check className="h-4 w-4 text-sky-600" />
                          </div>
                          <span className="text-sm text-zinc-600">{benefit}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <Button
                    onClick={primaryAction}
                    className={`w-full h-12 rounded-2xl font-semibold transition ${
                      isDowngrade && isFreePlanSelected
                        ? "bg-zinc-900/90 text-white hover:bg-zinc-900"
                        : "bg-zinc-900 text-white hover:bg-zinc-800"
                    }`}
                    size="lg"
                    disabled={primaryDisabled}
                  >
                    {primaryPending ? (
                      <span className="flex items-center justify-center gap-2 text-sm text-white">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        {primaryCtaLabel}
                      </span>
                    ) : (
                      primaryCtaLabel
                    )}
                  </Button>
                  <p className="text-center text-xs text-zinc-400">
                    Cancel anytime. No hidden fees.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-10">
                <div className="space-y-6 text-center">
                  <div className="space-y-2">
                    <h1 className="text-3xl font-black tracking-tight text-zinc-900">
                      Neutron Pro
                    </h1>
                    <p className="text-sm text-zinc-500">
                      Unlock the full experience and make your videos look pro.
                    </p>
                  </div>
                </div>
                <div className="space-y-6">
                  <div className="relative space-y-6 overflow-visible rounded-[28px] border border-zinc-200 bg-white/85 p-8 shadow-[0_18px_60px_-30px_rgba(15,23,42,0.3)] backdrop-blur-md">
                    <span className="absolute -top-4 right-6 rounded-full bg-sky-600 text-xs font-semibold uppercase tracking-[0.2em] text-white shadow-[0_10px_30px_-18px_rgba(2,132,199,0.6)]">
                      <span className="inline-block px-4 py-1.5">50% off</span>
                    </span>
                    <div className="space-y-4 text-center">
                      <div className="flex items-end justify-center gap-3">
                        <span className="text-lg font-semibold text-zinc-400 line-through">
                          $20
                        </span>
                        <span className="text-5xl font-black text-zinc-900">$10</span>
                        <span className="text-sm font-medium text-zinc-500">for first month</span>
                      </div>
                      <p className="text-sm text-zinc-500">50% off the first month</p>
                    </div>
                    <div className="space-y-3">
                      {proBenefits.map((benefit) => (
                        <div key={benefit} className="flex items-start gap-3">
                          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-500/10">
                            <Check className="h-4 w-4 text-sky-600" />
                          </div>
                          <span className="text-sm text-zinc-600">{benefit}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Button
                    onClick={primaryAction}
                    className="w-full h-12 rounded-2xl bg-zinc-900 font-semibold text-white transition hover:bg-zinc-800"
                    size="lg"
                    disabled={primaryDisabled}
                  >
                    {primaryPending ? (
                      <span className="flex items-center justify-center gap-2 text-sm text-white">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        {primaryCtaLabel}
                      </span>
                    ) : (
                      primaryCtaLabel
                    )}
                  </Button>
                  <p className="text-center text-sm text-zinc-400">7-day trial, cancel anytime.</p>
                  <div className="flex justify-center gap-6 text-xs text-zinc-400">
                    {footerLinks.map((link) => (
                      <button
                        key={link.label}
                        type="button"
                        onClick={() => handleFooterLink(link.href)}
                        className="transition hover:text-zinc-900"
                      >
                        {link.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PlainModal>
  );
};

export default UpgradePaywallModal;
