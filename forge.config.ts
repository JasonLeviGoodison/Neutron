import type { ForgeConfig } from "@electron-forge/shared-types";
import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerRpm } from "@electron-forge/maker-rpm";
import { AutoUnpackNativesPlugin } from "@electron-forge/plugin-auto-unpack-natives";
import { WebpackPlugin } from "@electron-forge/plugin-webpack";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { FuseV1Options, FuseVersion } from "@electron/fuses";
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import signWindows from "./scripts/sign-windows";
import { mainConfig } from "./webpack.main.config";
import { rendererConfig } from "./webpack.renderer.config";
import dotenv from "dotenv";

dotenv.config();

const {
  APPLE_ID = "",
  APPLE_ID_PASSWORD = "",
  TEAM_ID = "",
  AWS_ACCESS_KEY = "",
  AWS_SECRET_ACCESS_KEY = "",
  AWS_S3_BUCKET_NAME = "",
  AWS_REGION = "",
  MAC_SIGNING_IDENTITY = "",
  WIN_ICON_URL = "",
  APP_BUNDLE_ID = "com.neutron.app",
  APP_PROTOCOL_NAME = "Neutron",
  APP_PROTOCOL_SCHEME = "maccomputeruse",
  APP_S3_KEY_PREFIX = "neutron-ai",
} = process.env;

const config: ForgeConfig = {
  packagerConfig: {
    asar: {
      // Ensure native modules are unpacked so their .node binaries work in production
      unpack:
        "{node_modules/robotjs/**/*,node_modules/faiss-node/**/*,node_modules/better-sqlite3/**/*}",
    },
    extraResource: [
      "subprocess/",
      "subprocess/mac_subprocess_x86_64",
      "subprocess/mac_subprocess_arm64",
    ],
    icon:
      process.platform === "darwin" ? "src/assets/icons/icon.icns" : "src/assets/icons/icon.ico",
    appBundleId: APP_BUNDLE_ID,
    protocols: [
      {
        name: APP_PROTOCOL_NAME,
        schemes: [APP_PROTOCOL_SCHEME],
      },
    ],
    osxSign: {
      optionsForFile: () => ({
        entitlements: "./subprocess/entitlements.plist",
        hardenedRuntime: true,
        gatekeeperAssess: false,
      }),
      ...(MAC_SIGNING_IDENTITY ? { identity: MAC_SIGNING_IDENTITY } : {}),
    },

    osxNotarize: {
      appleId: APPLE_ID,
      appleIdPassword: APPLE_ID_PASSWORD,
      teamId: TEAM_ID,
    },
  },
  rebuildConfig: {
    force: true,
  },
  makers: [
    {
      name: "@electron-forge/maker-zip",
      config: (arch: string) => ({
        ...(AWS_S3_BUCKET_NAME && AWS_REGION
          ? {
              macUpdateManifestBaseUrl: `https://${AWS_S3_BUCKET_NAME}.s3.${AWS_REGION}.amazonaws.com/${APP_S3_KEY_PREFIX}/darwin/${arch}`,
            }
          : {}),
      }),
    },
    {
      name: "@electron-forge/maker-squirrel",
      config: () => ({
        ...(WIN_ICON_URL ? { iconUrl: WIN_ICON_URL } : {}),
        setupIcon: "src/assets/icons/icon.ico",
      }),
    },
    new MakerRpm({}),
    new MakerDeb({}),
    {
      name: "@electron-forge/maker-dmg",
      config: {
        format: "ULFO",
        icon: "src/assets/icons/icon.icns",
      },
    },
  ],
  plugins: [
    new AutoUnpackNativesPlugin({
      // Explicitly include native modules that need unpacking
      modules: ["robotjs", "faiss-node", "better-sqlite3"],
    }),
    new WebpackPlugin({
      mainConfig,
      renderer: {
        config: rendererConfig,
        entryPoints: [
          {
            html: "./src/index.html",
            js: "./src/renderer.tsx",
            name: "main_window",
            preload: {
              js: "./src/preload.ts",
            },
          },
        ],
      },
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: false,
    }),
  ],
  hooks: {
    // Ensure libomp.dylib is bundled into Contents/Frameworks so @rpath resolves on fresh machines
    packageAfterCopy: async (_config, buildPath, _electronVersion, platform, _arch) => {
      try {
        // macOS: copy libomp for faiss
        if (platform === "darwin") {
          const candidates = [
            "/opt/homebrew/opt/libomp/lib/libomp.dylib", // Apple Silicon default
            "/usr/local/opt/libomp/lib/libomp.dylib", // Intel default
          ];
          const src = candidates.find((p) => fs.existsSync(p));
          if (!src) {
            console.warn(
              "libomp.dylib not found on build host. Install with 'brew install libomp' so it can be bundled."
            );
          } else {
            // buildPath points to .../Contents/Resources/app
            const frameworksDir = path.resolve(buildPath, "..", "..", "Frameworks");
            await fs.promises.mkdir(frameworksDir, { recursive: true });
            const dest = path.join(frameworksDir, "libomp.dylib");
            await fs.promises.copyFile(src, dest);
            // Ensure lib is writable so ShipIt can remove quarantine xattr during update install
            try {
              await fs.promises.chmod(dest, 0o644);
            } catch (e) {
              console.warn(`[forge] Failed to chmod 644 ${dest}:`, e);
            }
            console.log(`[forge] Copied libomp.dylib to ${dest}`);

            // Attempt to retarget faiss native addon to the bundled lib using @loader_path
            const addonCandidates = [
              path.join(buildPath, "node_modules/faiss-node/build/Release/faiss-node.node"),
              path.join(buildPath, "node_modules/faiss-node/build/Release/faiss.node"),
            ];
            const addon = addonCandidates.find((p) => fs.existsSync(p));
            if (addon) {
              const newRef = "@loader_path/../../../../../../Frameworks/libomp.dylib"; // 6 levels up to Contents/Frameworks
              const oldRefs = [
                "/opt/homebrew/opt/libomp/lib/libomp.dylib",
                "/usr/local/opt/libomp/lib/libomp.dylib",
                "libomp.dylib",
              ];
              for (const oldRef of oldRefs) {
                const res = spawnSync("install_name_tool", ["-change", oldRef, newRef, addon]);
                if (res.status === 0) {
                  console.log(
                    `[forge] install_name_tool -change ${oldRef} -> ${newRef} on ${addon}`
                  );
                }
              }
            } else {
              console.warn("[forge] faiss-node addon not found to retarget libomp reference.");
            }
          }
        }

        // Windows: build and bundle ForegroundAppInfo helper (include required runtime files)
        if (platform === "win32") {
          try {
            const projectDir = path.resolve(__dirname, "subprocess", "ForegroundAppInfo");
            const publishDir = path.join(
              projectDir,
              "bin",
              "Release",
              "net8.0-windows",
              "win-x64",
              "publish"
            );
            const publishedExe = path.join(publishDir, "ForegroundAppInfo.exe");
            const prebuiltExe = path.join(projectDir, "ForegroundAppInfo.exe");

            // Always attempt to publish a self-contained build so all deps are co-located
            try {
              const publish = spawnSync(
                "dotnet",
                [
                  "publish",
                  "-c",
                  "Release",
                  "-r",
                  "win-x64",
                  "--self-contained",
                  "true",
                  "-p:PublishSingleFile=false",
                ],
                { cwd: projectDir, stdio: "inherit" }
              );
              if (publish.status !== 0) {
                console.warn(
                  "[forge] dotnet publish failed for ForegroundAppInfo (status)",
                  publish.status
                );
              }
            } catch (e) {
              console.warn("[forge] dotnet publish threw:", e);
            }

            // Helper to copy an entire directory recursively
            async function copyDirRecursive(src: string, dest: string) {
              await fs.promises.mkdir(dest, { recursive: true });
              const entries = await fs.promises.readdir(src, { withFileTypes: true });
              for (const entry of entries) {
                const srcPath = path.join(src, entry.name);
                const destPath = path.join(dest, entry.name);
                if (entry.isDirectory()) {
                  await copyDirRecursive(srcPath, destPath);
                } else if (entry.isFile()) {
                  await fs.promises.copyFile(srcPath, destPath);
                }
              }
            }

            const destDir = path.resolve(buildPath, "..", "subprocess", "ForegroundAppInfo");

            if (fs.existsSync(publishedExe)) {
              // Copy the whole publish folder to ensure any .dlls are present
              await copyDirRecursive(publishDir, destDir);
              console.log(`[forge] Bundled ForegroundAppInfo publish folder -> ${destDir}`);
            } else if (fs.existsSync(prebuiltExe)) {
              // Fallback: copy the prebuilt exe (may require adjacent dlls)
              await fs.promises.mkdir(destDir, { recursive: true });
              const exeDest = path.join(destDir, "ForegroundAppInfo.exe");
              await fs.promises.copyFile(prebuiltExe, exeDest);
              console.warn(
                "[forge] Using prebuilt ForegroundAppInfo.exe without publish folder. If runtime DLLs are required, build with 'dotnet publish'."
              );
            } else {
              console.warn(
                "[forge] ForegroundAppInfo not found after build. Frontmost app detection will be disabled."
              );
            }
          } catch (e) {
            console.warn("[forge] Failed to bundle ForegroundAppInfo:", e);
          }
        }
      } catch (err) {
        console.warn("Failed in packageAfterCopy hook:", err);
      }
    },
    // After make, sign Windows artifacts (Setup.exe, exe, nupkg) using smctl hook
    postMake: async (_forgeConfig, makeResults) => {
      if (process.platform !== "win32") return;
      for (const result of makeResults) {
        if (result.platform !== "win32") continue;
        for (const artifact of result.artifacts) {
          // Sign .exe and .nupkg produced by Squirrel
          if (artifact.endsWith(".exe") || artifact.endsWith(".nupkg")) {
            await signWindows({ path: artifact });
          }
        }
      }
    },
  },
  publishers: [
    {
      name: "@electron-forge/publisher-s3",
      config: {
        bucket: AWS_S3_BUCKET_NAME,
        public: true,
        accessKeyId: AWS_ACCESS_KEY,
        secretAccessKey: AWS_SECRET_ACCESS_KEY,
        region: AWS_REGION,
      },
    },
  ],
};

export default config;
