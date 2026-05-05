export interface ClickEvent {
  x: number;
  y: number;
  timestamp: number; // milliseconds from recording start
  button: "left" | "right" | "middle";
  type: "mousedown" | "mouseup" | "click";
}

export interface ClickTrackingData {
  events: ClickEvent[];
  recordingDuration: number; // total recording time in milliseconds
  screenDimensions: {
    width: number;
    height: number;
  };
}

export interface SwiftAppResponse {
  success: boolean;
  result?: string;
  error?: string;
}
