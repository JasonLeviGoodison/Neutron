export function isInvalidRefreshError(err: any): boolean {
  try {
    const status = err?.response?.status;
    const code = err?.code;
    const apiError = err?.response?.data?.error;
    const description: string = err?.response?.data?.error_description || "";
    if (status === 400 || status === 401) {
      if (
        apiError === "invalid_grant" ||
        apiError === "invalid_request" ||
        apiError === "invalid_client"
      ) {
        return true;
      }
      if (/refresh token/i.test(description) && /(expired|revoked|invalid)/i.test(description)) {
        return true;
      }
    }
    if (!status && (apiError === "invalid_grant" || /invalid grant/i.test(String(err))))
      return true;
    if (code && /ECONNABORTED|ENOTFOUND|ECONNRESET|ETIMEDOUT/i.test(code)) return false;
  } catch {}
  return false;
}

export function isTransientError(err: any): boolean {
  try {
    const status = err?.response?.status;
    const code = err?.code;
    if (status && status >= 500) return true;
    if (code && /ECONNABORTED|ENOTFOUND|ECONNRESET|ETIMEDOUT/i.test(code)) return true;
  } catch {}
  return false;
}
