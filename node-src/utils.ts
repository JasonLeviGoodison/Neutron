import { BrowserWindow, nativeImage } from "electron";
import { ApiMessage, ConversationRole } from "../src/types";
import { ContextFile } from "../src/types/context";
import * as path from "path";
import fs from "fs";
import mime from "mime-types";
import { calculateDownsampledSize } from "../src/utils/image";
import Logger from "electron-log/src";

export const isWindowAlive = (win?: BrowserWindow | null) => {
  return !!win && !win.isDestroyed() && !win.webContents.isDestroyed();
};

export const safeWebContentsSend = (
  win: BrowserWindow | null | undefined,
  channel: string,
  ...args: any[]
) => {
  try {
    if (isWindowAlive(win)) {
      (win as BrowserWindow).webContents.send(channel, ...args);
      return true;
    }
  } catch {}
  return false;
};

export const broadcastToWindows = (
  channel: string,
  payload: any,
  mainWindow?: BrowserWindow | null
) => {
  try {
    const deliveredIds = new Set<number>();

    if (isWindowAlive(mainWindow)) {
      safeWebContentsSend(mainWindow as BrowserWindow, channel, payload);
      deliveredIds.add((mainWindow as BrowserWindow).id);
    }

    const windows = BrowserWindow.getAllWindows();
    for (const w of windows) {
      if (isWindowAlive(w) && !deliveredIds.has(w.id)) {
        safeWebContentsSend(w, channel, payload);
      }
    }

    return deliveredIds.size > 0 || windows.length > 0;
  } catch {
    Logger.error(`Failed to broadcast to windows: ${channel}`, { payload });
  }
  return false;
};

export const readFileAsBase64 = (filePath: string): string => {
  const buf = fs.readFileSync(filePath);
  return Buffer.isBuffer(buf)
    ? buf.toString("base64")
    : Buffer.from(String(buf)).toString("base64");
};

export const getMimeTypeFromPath = (filePath: string): string | undefined => {
  const ext = path.extname(filePath);
  const detected = mime.lookup(ext) || false;
  return typeof detected === "string" ? detected : undefined;
};

export const buildImageMessageFromPath = (file: ContextFile): ApiMessage => {
  const img = nativeImage.createFromPath(file.path);
  if (!img.isEmpty()) {
    const { width, height } = img.getSize();
    const [w, h] = calculateDownsampledSize(width, height, 1920);
    const resized = img.resize({ width: w, height: h });
    const pngBase64 = resized.toPNG().toString("base64");
    return {
      role: ConversationRole.User,
      response: {
        type: "image",
        content: file.name || "Image attachment",
        imageUrl: `data:image/png;base64,${pngBase64}`,
      },
    };
  }
  return null;
};

export const buildInputFileMessage = (
  file: ContextFile,
  base64: string,
  mimeType?: string
): ApiMessage => ({
  role: ConversationRole.User,
  response: {
    type: "input_file",
    filename: file.path,
    file_data: base64,
    mime_type: mimeType,
  },
});

export const buildInputFileMessages = (file: ContextFile): ApiMessage | null => {
  try {
    const mimeType = getMimeTypeFromPath(file.path);

    if (mimeType && mimeType.startsWith("image/")) {
      return buildImageMessageFromPath(file);
    }

    const base64 = readFileAsBase64(file.path);
    return buildInputFileMessage(file, base64, mimeType);
  } catch (e) {
    return null;
  }
};
