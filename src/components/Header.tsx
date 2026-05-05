import React, { useState, useEffect, useRef } from "react";
import { Settings, LogOut, Minus, Square, X } from "lucide-react";
import ModelSelectionModal from "./ModelSelectionModal";
import AutomationModal from "./AutomationModal";
import SettingsModal from "./SettingsModal";
import { useAgent } from "../contexts/AgentContext";
import { AIProvider } from "../requests/types";
import { useApp } from "../contexts/AppContext";

interface HeaderProps {}

const Header: React.FC<HeaderProps> = () => {
  const { isAgentRunning, currentProvider, setCurrentProvider, computerUseEnabled } = useAgent();
  const { isSidebarVisible } = useApp();
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [isMac, setIsMac] = useState<boolean>(false);
  const [showModelModal, setShowModelModal] = useState<boolean>(false);
  const [showAutomationModal, setShowAutomationModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);

  useEffect(() => {
    setIsMac(navigator.platform.toUpperCase().indexOf("MAC") >= 0);
  }, []);

  if (!isSidebarVisible) {
    return null;
  }

  const handleLogout = () => {
    if (window.electronAPI?.logOut) {
      window.electronAPI.logOut();
      setIsMenuOpen(false);
    }
  };

  const handleProviderChange = (provider: AIProvider) => {
    if (!isAgentRunning) {
      setCurrentProvider(provider);
      setIsMenuOpen(false);
    }
  };

  return (
    <>
      <header className="title-bar" data-overlay-interactive>
        {/* Traffic lights area for macOS */}
        {isMac && <div className="traffic-light-bar" />}

        {/* Windows controls area */}
        {!isMac && (
          <div className="window-controls">
            <button
              className="window-control-btn minimize-btn"
              //onClick={handleMinimize}
              title="Minimize"
            >
              <Minus size={14} />
            </button>
            <button
              className="window-control-btn maximize-btn"
              //onClick={handleMaximize}
              title="Maximize"
            >
              <Square size={12} />
            </button>
            <button
              className="window-control-btn close-btn" //onClick={handleClose}
              title="Close"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* macOS account/settings area */}
        {isMac && <div className="mac-account-bar" />}

        {/* Settings menu */}
        <div className={`settings-menu ${!isMac ? "windows-layout" : ""}`}>
          <div className="menu-container">
            <button
              className="settings-button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              title="Settings"
            >
              <Settings size={20} color="white" />
            </button>

            {isMenuOpen && (
              <div className="menu-dropdown">
                <div
                  className="menu-item"
                  onClick={() => {
                    console.log("Opening Model Modal");
                    setShowModelModal(true);
                    setIsMenuOpen(false);
                  }}
                  title="Select AI model"
                >
                  <span>AI Model</span>
                </div>

                <div
                  className="menu-item"
                  onClick={() => {
                    console.log("Opening Automation Modal");
                    setShowAutomationModal(true);
                    setIsMenuOpen(false);
                  }}
                  title="AI automation and agents"
                >
                  <span>AI Agents</span>
                </div>

                <div className="menu-item" onClick={handleLogout} title="Sign out of your account">
                  <span>Logout</span>
                  <LogOut size={16} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* No native window controls */}
      </header>

      {/* Model selection modal */}
      <ModelSelectionModal
        isOpen={showModelModal}
        onClose={() => setShowModelModal(false)}
        currentProvider={currentProvider}
        onProviderChange={handleProviderChange}
        isAgentRunning={isAgentRunning}
        computerUseEnabled={computerUseEnabled}
      />

      {/* Automation modal */}
      <AutomationModal isOpen={showAutomationModal} onClose={() => setShowAutomationModal(false)} />

      {/* Settings modal */}
      <SettingsModal isOpen={showSettingsModal} onClose={() => setShowSettingsModal(false)} />
    </>
  );
};

export default Header;
