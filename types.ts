export enum AppMode {
  MNEMONIC = 'MNEMONIC',
  GENERAL = 'GENERAL'
}

export interface ImageFile {
  id: string;
  file: File;
  url: string;
}

export interface OcrSettings {
  // Logic
  mode: AppMode;
  
  // Mnemonic Specific
  groupsCount: number;
  imgsPerGroup: number;
  rangeFrom: number;
  rangeTo: number;
}

export interface MnemonicGroupResult {
  index: number;
  wordsText: string;
  missingNums: number[];
  countFound: number;
  totalExpected: number;
  imgNames: string[];
}

export interface GeneralResult {
  fileName: string;
  text: string;
}

export type LogType = 'info' | 'success' | 'error' | 'process';

export interface LogEntry {
  id: string;
  timestamp: number;
  message: string;
  type: LogType;
}