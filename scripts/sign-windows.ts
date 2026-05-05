// Windows signing hook for Electron Forge using DigiCert Signing Manager (smctl)
// ESM/TypeScript version

import { execSync } from "child_process";

process.env.PATH += ";C:\\Program Files (x86)\\Windows Kits\\10\\bin\\10.0.22000.0\\x64\\"

export default async function signWindows(configuration: { path?: string }) {
  if (process.platform !== "win32") return;
  if (!configuration || !configuration.path) return;

  // Ensure environment variables are set for signing
  process.env.SM_HOST = process.env.SM_HOST || "https://clientauth.one.digicert.com";
  if (!process.env.SM_CLIENT_CERT_FILE) {
    console.warn("[smctl] SM_CLIENT_CERT_FILE not set; signing will likely fail.");
  }

  const keypairAlias = process.env.KEYPAIR_ALIAS;
  if (!keypairAlias) {
    console.warn("[smctl] KEYPAIR_ALIAS not set; skipping signing.");
    return;
  }
  const filePath = String(configuration.path);
  try {
    console.log(`[smctl] Signing ${filePath} with alias ${keypairAlias}`);
    console.log(`[smctl] Using certificate: ${process.env.SM_CLIENT_CERT_FILE}`);
    execSync(`smctl sign --keypair-alias="${keypairAlias}" --input "${filePath}"`, { 
      stdio: "inherit",
      env: { ...process.env } // Ensure all environment variables are passed
    });
    console.log(`[smctl] Successfully signed: ${filePath}`);
  } catch (err: any) {
    const isCI = process.env.CI === "true";
    if (isCI) throw err;
    console.warn(`[smctl] Signing failed for ${filePath}:`, err?.message ?? err);
    console.warn("Hint: Ensure 'smctl login' completed, keypair alias is correct, and try running the command manually:");
    console.warn(`    smctl sign --keypair-alias="${keypairAlias}" --input "${filePath}"`);
  }
}


