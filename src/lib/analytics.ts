type AnalyticsClient = {
  capture: (_event: string, _props?: Record<string, unknown>) => void;
  identify: (_id: string) => void;
};

const noopClient: AnalyticsClient = {
  capture: () => {},
  identify: () => {},
};

export function usePostHog(): AnalyticsClient {
  return noopClient;
}
