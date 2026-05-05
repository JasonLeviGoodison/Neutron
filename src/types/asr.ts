export type ASRTranscript = {
  text: string;
  isFinal: boolean;
  confidence?: number;
};

export type DeepgramAlternative = {
  transcript: string;
  confidence?: number;
};

export type DeepgramResultsMessage = {
  type?: string;
  channel?: {
    alternatives: DeepgramAlternative[];
  };
  is_final?: boolean;
  speech_final?: boolean;
};
