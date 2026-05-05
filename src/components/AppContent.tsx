import React, { useContext, useEffect } from "react";
import { ConversationRole } from "../types";
import { useAgent } from "../contexts/AgentContext";
import Sidebar from "./Sidebar";
import SidebarToggle from "./SidebarToggle";
import TransparentPane from "./TransparentPane";
import ScreenLock from "./ScreenLock";
import RecordingIndicator from "./RecordingIndicator";
import FloatingScreenshotPreviews from "./FloatingScreenshotPreviews";
import { useApp } from "../contexts/AppContext";
import { AnimatePresence, motion } from "framer-motion";
import RiveBackground from "./RiveBackground";
import { SparklesCore } from "./ui/sparkles";
import ActionKeyMigrationModal from "./ActionKeyMigrationModal";
import { useScreenshot } from "../contexts/ScreenshotContext";
import { AuthContext } from "../contexts/AuthContext";
import UpgradePaywallModal from "./UpgradePaywallModal";

const AppContent: React.FC = () => {
  const {
    isAgentRunning,
    isSystemLocked,
    computerUseEnabledRef,
    handleEmergencyUnlock,
    startSystemLock,
    stopSystemLock,
    messages,
    sendMessage,
    handleNewChat,
  } = useAgent();

  const { isSidebarVisible, isWindows, isRainbowBackgroundEnabled } = useApp();
  const [showMigrationModal, setShowMigrationModal] = React.useState(false);

  useEffect(() => {
    const onLegacyToggle = () => {
      setShowMigrationModal(true);
    };
    window.addEventListener("legacy-action-toggle", onLegacyToggle as EventListener);
    return () =>
      window.removeEventListener("legacy-action-toggle", onLegacyToggle as EventListener);
  }, []);

  const handleCloseMigration = () => setShowMigrationModal(false);
  const handleFinishMigration = async () => {
    setShowMigrationModal(false);
    await window.electronAPI.focusWindow();
  };
  const { screenshotPreviews, addScreenshot, removeScreenshot, clearAllScreenshots } =
    useScreenshot();

  const { isUpgradePaywallOpen, closeUpgradePaywall, upgradePaywallSource } =
    useContext(AuthContext);

  const permissionOnly = new URLSearchParams(window.location.search).get("permissionOnly");

  useEffect(() => {
    if (!isAgentRunning) {
      stopSystemLock();
      return;
    } else if (
      messages[messages.length - 1]?.role === ConversationRole.User &&
      computerUseEnabledRef.current
    ) {
      startSystemLock();
    }
  }, [messages, isAgentRunning, computerUseEnabledRef.current]);

  const handleSendMessage = async (message: string, additionalScreenshots?: string[]) => {
    const allScreenshots = [...screenshotPreviews, ...(additionalScreenshots || [])];
    clearAllScreenshots();
    await sendMessage(message, allScreenshots);
  };

  if (permissionOnly) {
    return null;
  }

  return (
    <div id="app" className="relative">
      <main
        className={`main relative z-10 ${isAgentRunning ? "expanded" : "sidebar-only"} ${
          !isSidebarVisible ? "sidebar-hidden" : ""
        }`}
      >
        {isAgentRunning && <TransparentPane isSystemLocked={isSystemLocked} />}
        <AnimatePresence>
          {isSidebarVisible && isRainbowBackgroundEnabled && (
            <motion.div
              key="sparkles"
              className="absolute inset-0 pointer-events-none"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="h-full w-full">
                {isWindows ? (
                  <SparklesCore
                    className="h-full w-full"
                    background="transparent"
                    particleDensity={10}
                  />
                ) : (
                  <RiveBackground
                    className="h-full w-full"
                    isEnabled={isRainbowBackgroundEnabled}
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {isSidebarVisible && (
            <motion.div
              key="sidebar"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
            >
              <Sidebar
                messages={messages}
                onSendMessage={handleSendMessage}
                onNewChat={handleNewChat}
              />
            </motion.div>
          )}
        </AnimatePresence>
        <SidebarToggle />
        <FloatingScreenshotPreviews
          screenshots={screenshotPreviews}
          onRemoveScreenshot={removeScreenshot}
          onClearAllScreenshots={clearAllScreenshots}
          onAddScreenshot={addScreenshot}
          isAgentRunning={isAgentRunning}
          isSidebarVisible={isSidebarVisible}
        />
      </main>
      <ScreenLock isLocked={isSystemLocked} onEmergencyUnlock={handleEmergencyUnlock} />
      <UpgradePaywallModal
        isOpen={isUpgradePaywallOpen}
        onClose={closeUpgradePaywall}
        source={upgradePaywallSource}
      />
      <RecordingIndicator />
      <ActionKeyMigrationModal
        isOpen={showMigrationModal}
        onClose={handleCloseMigration}
        onFinish={handleFinishMigration}
        isWindows={!!isWindows}
        youtubeId={"e0_0sbjTkCw"}
      />
    </div>
  );
};

export default AppContent;
