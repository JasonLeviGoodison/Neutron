import { UpdateSourceType } from "update-electron-app";
import { updateElectronApp } from "update-electron-app";
import { autoUpdater } from "electron";
import log from "electron-log";
import { broadcastToWindows } from "../node-src/utils";

let hasAnnouncedDownload = false;

async function checkForUpdates() {
  const baseUrl = process.env.UPDATE_SERVER_URL || "";
  if (!baseUrl) {
    log.info("UPDATE_SERVER_URL not set; skipping auto-update setup");
    return;
  }

  try {
    log.info("🔄 Attempting to initialize auto-updater");
    autoUpdater.on("update-not-available", () => {
      log.info(`update-not-available: current`);
    });

    autoUpdater.on(
      "update-downloaded",
      (
        _event: Electron.Event,
        _releaseNotes: string,
        releaseName: string,
        _releaseDate: Date,
        _updateURL: string
      ) => {
        if (hasAnnouncedDownload) return;
        hasAnnouncedDownload = true;
        log.info("✅ Update downloaded (electron-updater)");
        broadcastToWindows("update-downloaded", { version: releaseName });
      }
    );

    await updateElectronApp({
      updateSource: {
        type: UpdateSourceType.StaticStorage,
        baseUrl,
      },
      logger: log,
      notifyUser: false,
    });
    log.info("✅ Auto-updater initialized successfully");
  } catch (error) {
    log.warn("⚠️ Auto-updater initialization failed (non-critical):", error);
  }
}

function restartToUpdate() {
  autoUpdater.quitAndInstall();
}

export { checkForUpdates, restartToUpdate };
