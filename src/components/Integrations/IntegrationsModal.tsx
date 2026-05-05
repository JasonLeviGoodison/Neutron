import React, { useEffect, useState } from "react";
import Modal from "../Modal";
import IntegrationCard from "./IntegrationCard";
import { Calendar, ListChecks } from "lucide-react";
import { SETTINGS_KEYS } from "../../../shared/types/settings";
import { useApp } from "../../contexts/AppContext";

interface IntegrationsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const IntegrationsModal: React.FC<IntegrationsModalProps> = ({ isOpen, onClose }) => {
  const [osCalendarEnabled, setOsCalendarEnabled] = useState<boolean>(false);
  const [osRemindersEnabled, setOsRemindersEnabled] = useState<boolean>(false);
  const { isWindows } = useApp();

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;

    const load = async () => {
      const cal = await window.electronAPI.getInternalSetting(
        SETTINGS_KEYS.integrationsOSCalendarEnabled
      );
      const rem = await window.electronAPI.getInternalSetting(
        SETTINGS_KEYS.integrationsOSRemindersEnabled
      );
      if (!mounted) return;
      setOsCalendarEnabled(!!cal?.value);
      setOsRemindersEnabled(!!rem?.value);
    };

    load();

    return () => {
      mounted = false;
    };
  }, [isOpen]);

  const toggleCalendar = async (next: boolean) => {
    setOsCalendarEnabled(next);
    await window.electronAPI.setInternalSetting(SETTINGS_KEYS.integrationsOSCalendarEnabled, next);
  };

  const toggleReminders = async (next: boolean) => {
    setOsRemindersEnabled(next);
    await window.electronAPI.setInternalSetting(SETTINGS_KEYS.integrationsOSRemindersEnabled, next);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Integrations">
      <div className="space-y-4">
        <IntegrationCard
          icon={<Calendar size={16} />}
          name={isWindows ? "Windows Calendar" : "Apple Calendar"}
          description={
            isWindows
              ? "Create and list events in Windows Calendar."
              : "Create and list events in Apple Calendar."
          }
          enabled={osCalendarEnabled}
          onToggle={toggleCalendar}
        />
        {!isWindows && (
          <IntegrationCard
            icon={<ListChecks size={16} />}
            name="Apple Reminders"
            description="Add and fetch reminders in Apple Reminders."
            enabled={osRemindersEnabled}
            onToggle={toggleReminders}
          />
        )}
      </div>
    </Modal>
  );
};

export default IntegrationsModal;
