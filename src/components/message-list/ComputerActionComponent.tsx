import { ComputerAction, ComputerCallResponse } from "../../types";

interface ComputerActionComponentProps {
  computerCall: ComputerCallResponse;
}

export const ComputerActionComponent: React.FC<ComputerActionComponentProps> = ({
  computerCall,
}) => {
  const formatComputerAction = (action: ComputerAction) => {
    if (!action || !action.type) return "Unknown action";

    switch (action.type) {
      case "click":
      case "left_click":
        const clickCoord = action.coordinate || [action.x, action.y];
        return `Clicked at (${clickCoord[0] || action.x}, ${clickCoord[1] || action.y})`;
      case "right_click":
        const rightClickCoord = action.coordinate || [action.x, action.y];
        return `Right-clicked at (${rightClickCoord[0] || action.x}, ${
          rightClickCoord[1] || action.y
        })`;
      case "double_click":
        return `Double-clicked at (${action.x}, ${action.y})`;
      case "type":
        return `Typed: "${action.text}"`;
      case "key":
        return `Pressed key: ${action.text}`;
      case "keypress":
        return `Pressed keys: ${Array.isArray(action.keys) ? action.keys.join("+") : action.keys}`;
      case "scroll":
        const scrollCoord = action.coordinate || [action.x, action.y];
        return `Scrolled at (${scrollCoord[0] || action.x}, ${scrollCoord[1] || action.y})`;
      case "move":
        return `Moved cursor to (${action.x}, ${action.y})`;
      case "screenshot":
        return "Took screenshot";
      case "wait":
        const duration = formatTime(action);
        return `Waited ${duration}s`;
      case "drag":
        return "Performed drag action";
      default:
        return `${action.type} action`;
    }
  };

  const formatTime = (action: ComputerAction) => {
    const time = action.ms || action.duration || action.milliseconds || action.time || 1;
    return time > 1000 ? time / 1000 : time;
  };

  return (
    <div className="message-content computer-action">
      🖥️ {formatComputerAction(computerCall.action)}
    </div>
  );
};
