// Open-source build: backend auth has been stripped out. AuthService is a
// local stub so the rest of the app keeps compiling while you wire it up to
// your own provider (or remove the call sites entirely).

const LOCAL_PROFILE = {
  sub: "local-user",
  name: "Local User",
  email: "",
};

class AuthService {
  constructor() {}

  public getAuthenticationURL(): string {
    return "";
  }

  public async loadTokens(_callbackURL: string): Promise<void> {}

  public async refreshTokens(): Promise<void> {}

  public getLogOutUrl(): string {
    return "";
  }

  public getAccessToken(): string | null {
    return null;
  }

  public getProfile(): typeof LOCAL_PROFILE {
    return LOCAL_PROFILE;
  }

  public async logout(): Promise<void> {}
}

const authService = new AuthService();

export default authService;
