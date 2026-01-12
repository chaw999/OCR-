import { GoogleGenAI, Type } from "@google/genai";
import { AppMode, OcrSettings, MnemonicGroupResult, GeneralResult, ImageFile } from '../types';

// --- Configuration ---

// Use the environment variable as per strict guidelines
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const TEXT_MODEL = 'gemini-3-flash-preview';

// --- Utilities ---

// Convert File to Base64 string (without data:image/... prefix)
async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// --- Main Logic ---

type ProgressCallback = (msg: string) => void;
type LogCallback = (msg: string, type?: 'info' | 'error' | 'success' | 'process') => void;

export async function clearOcrCache() {
  // No-op for API version, but kept for interface compatibility if needed
}

export async function processMnemonicOCR(
  images: ImageFile[],
  settings: OcrSettings,
  onProgress: ProgressCallback,
  onLog: LogCallback
): Promise<MnemonicGroupResult[]> {
  
  const { groupsCount, imgsPerGroup, rangeFrom, rangeTo } = settings;
  const requiredPerGroup = (rangeTo - rangeFrom + 1);
  
  const results: MnemonicGroupResult[] = [];

  for (let g = 1; g <= groupsCount; g++) {
    onProgress(`Processing Group ${g}/${groupsCount}...`);
    
    // Get images for this group
    const startIdx = (g - 1) * imgsPerGroup;
    const groupImgs = images.slice(startIdx, startIdx + imgsPerGroup);
    
    if (groupImgs.length === 0) continue;

    const imgParts: any[] = [];
    const imgNames: string[] = [];

    // Prepare images for API
    for (const imgObj of groupImgs) {
      onLog(`[G${g}] Preparing ${imgObj.file.name}`, 'info');
      try {
        const b64 = await fileToBase64(imgObj.file);
        imgParts.push({
          inlineData: {
            data: b64,
            mimeType: imgObj.file.type || 'image/png'
          }
        });
        imgNames.push(imgObj.file.name);
      } catch (e: any) {
        onLog(`Failed to read file ${imgObj.file.name}`, 'error');
      }
    }

    if (imgParts.length === 0) continue;

    // Call Gemini
    onLog(`[G${g}] Sending to AI Model...`, 'process');
    
    try {
      const response = await ai.models.generateContent({
        model: TEXT_MODEL,
        contents: {
          parts: [
            ...imgParts,
            { text: `Identify the numbered words in these images. These are part of a BIP39 mnemonic recovery phrase. 
                     Return a strict JSON array of objects, where each object has an "index" (integer) and a "word" (string).
                     Ensure the words are lowercased and corrected against the standard BIP39 wordlist if they appear slightly misspelled due to OCR noise (e.g., 'vear' -> 'year').
                     Sort by index.` }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                index: { type: Type.INTEGER },
                word: { type: Type.STRING }
              }
            }
          }
        }
      });

      const jsonText = response.text;
      if (!jsonText) throw new Error("Empty response from AI");

      const parsedData = JSON.parse(jsonText) as Array<{index: number, word: string}>;
      
      // Map results to the expected range
      const groupPairs: Record<number, string> = {};
      parsedData.forEach(item => {
        if (item.index >= rangeFrom && item.index <= rangeTo && item.word) {
          groupPairs[item.index] = item.word.toLowerCase().trim();
        }
      });

      // Compile Group Result
      const words: string[] = [];
      const missing: number[] = [];
      for (let k = rangeFrom; k <= rangeTo; k++) {
        if (groupPairs[k]) words.push(groupPairs[k]);
        else missing.push(k);
      }

      const countFound = words.length;
      onLog(`[G${g}] Found ${countFound} words.`, countFound === requiredPerGroup ? 'success' : 'info');

      results.push({
        index: g,
        wordsText: words.join(" "),
        missingNums: missing,
        countFound,
        totalExpected: requiredPerGroup,
        imgNames
      });

    } catch (err: any) {
      onLog(`AI Error Group ${g}: ${err.message}`, 'error');
    }
  }
  
  return results;
}


export async function processGeneralOCR(
  images: ImageFile[],
  settings: OcrSettings,
  onProgress: ProgressCallback,
  onLog: LogCallback
): Promise<GeneralResult[]> {
  
  if (images.length === 0) throw new Error("No images provided");
  const results: GeneralResult[] = [];

  for (let i = 0; i < images.length; i++) {
    const imgObj = images[i];
    onProgress(`Processing ${i+1}/${images.length}: ${imgObj.file.name}`);
    
    try {
      const b64 = await fileToBase64(imgObj.file);
      
      const response = await ai.models.generateContent({
        model: TEXT_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                data: b64,
                mimeType: imgObj.file.type || 'image/png'
              }
            },
            { text: "Extract all text from this image. Preserve the original layout and line breaks as much as possible." }
          ]
        }
      });

      const text = response.text || "[No Text Found]";
      
      results.push({
        fileName: imgObj.file.name,
        text: text
      });
      
      onLog(`[General] Processed ${imgObj.file.name}`, 'success');

    } catch (err: any) {
      onLog(`Error processing ${imgObj.file.name}: ${err.message}`, 'error');
      results.push({ fileName: imgObj.file.name, text: `[Error: ${err.message}]` });
    }
  }
  
  return results;
}