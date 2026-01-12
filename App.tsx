import React, { useState, useCallback, useRef } from 'react';
import { 
  AppMode, 
  ImageFile, 
  OcrSettings, 
  MnemonicGroupResult, 
  GeneralResult,
  LogEntry 
} from './types';
import { processMnemonicOCR, processGeneralOCR, clearOcrCache } from './services/ocrService';
import { 
  Upload, 
  Settings, 
  Play, 
  Trash2, 
  Copy, 
  FileText, 
  CheckCircle2, 
  XCircle,
  RefreshCw,
  Cpu,
} from 'lucide-react';

// --- Default Constants ---
const DEFAULT_SETTINGS: OcrSettings = {
  mode: AppMode.MNEMONIC,
  groupsCount: 1,
  imgsPerGroup: 2,
  rangeFrom: 1,
  rangeTo: 24,
};

// --- Translations ---
type Lang = 'en' | 'zh';

const TRANSLATIONS = {
  en: {
    title: "Mnemonic OCR Pro",
    desc: "AI-powered batch processor for recovery phrases.",
    status: "Status",
    ready: "Ready",
    processing: "Processing...",
    done: "Done",
    error: "Error",
    config: "Configuration",
    modeMnemonic: "Mnemonic",
    modeGeneral: "General Text",
    upload: "Upload Images",
    addedImages: "Added {n} images.",
    cleared: "Images cleared.",
    start: "Start Recognition",
    processingBtn: "AI Processing...",
    totalGroups: "Total Groups",
    imgsPerGroup: "Images per Group",
    numRange: "Number Range (Start - End)",
    perfectMatch: "Perfect match: {g} groups × {i} images.",
    mismatch: "Count mismatch: Have {n} images, expected {e}.",
    group: "Group",
    extra: "Extra",
    results: "Results",
    copyAll: "Copy All",
    copy: "Copy",
    noText: "No text detected",
    complete: "Complete",
    missing: "Missing: ",
    readyMsg: "Ready to process",
    systemLog: "System Log",
    alertUpload: "Please upload images first.",
    logStart: "Starting {m} task...",
    logDone: "Task completed.",
    logCopied: "Copied to clipboard."
  },
  zh: {
    title: "助记词 OCR 专业版",
    desc: "AI 驱动的批量助记词恢复处理工具。",
    status: "状态",
    ready: "就绪",
    processing: "处理中...",
    done: "完成",
    error: "错误",
    config: "配置",
    modeMnemonic: "助记词模式",
    modeGeneral: "通用文本",
    upload: "上传图片",
    addedImages: "已添加 {n} 张图片。",
    cleared: "图片已清空。",
    start: "开始识别",
    processingBtn: "AI 正在思考...",
    totalGroups: "分组总数",
    imgsPerGroup: "每组图片数",
    numRange: "编号范围 (起 - 止)",
    perfectMatch: "数量匹配：{g} 组 × {i} 张图片。",
    mismatch: "数量不匹配：当前 {n} 张，预期 {e} 张。",
    group: "第 {n} 组",
    extra: "额外",
    results: "结果",
    copyAll: "复制全部",
    copy: "复制",
    noText: "未检测到文本",
    complete: "完整",
    missing: "缺失：",
    readyMsg: "准备就绪，等待处理",
    systemLog: "系统日志",
    alertUpload: "请先上传图片。",
    logStart: "开始 {m} 任务...",
    logDone: "任务完成。",
    logCopied: "已复制到剪贴板。"
  }
};

export default function App() {
  const [images, setImages] = useState<ImageFile[]>([]);
  const [settings, setSettings] = useState<OcrSettings>(DEFAULT_SETTINGS);
  const [lang, setLang] = useState<Lang>('zh');
  
  // Results
  const [mnemonicResults, setMnemonicResults] = useState<MnemonicGroupResult[]>([]);
  const [generalResults, setGeneralResults] = useState<GeneralResult[]>([]);
  
  // Status
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState(TRANSLATIONS[lang].ready);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  
  const logContainerRef = useRef<HTMLDivElement>(null);

  const t = TRANSLATIONS[lang];

  // --- Handlers ---

  const addLog = useCallback((message: string, type: LogEntry['type'] = 'info') => {
    setLogs(prev => [...prev, { id: Date.now().toString() + Math.random(), timestamp: Date.now(), message, type }]);
    setTimeout(() => {
      if (logContainerRef.current) {
        logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
      }
    }, 50);
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newImages: ImageFile[] = Array.from(e.target.files).map((f: File) => ({
        id: Math.random().toString(36).substr(2, 9),
        file: f,
        url: URL.createObjectURL(f)
      }));
      setImages(prev => [...prev, ...newImages]);
      addLog(t.addedImages.replace('{n}', newImages.length.toString()), 'info');
    }
    e.target.value = ''; // reset input
  };

  const clearImages = () => {
    images.forEach(i => URL.revokeObjectURL(i.url));
    setImages([]);
    clearOcrCache();
    setMnemonicResults([]);
    setGeneralResults([]);
    addLog(t.cleared, 'info');
  };

  const removeImage = (id: string) => {
    setImages(prev => {
      const target = prev.find(i => i.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter(i => i.id !== id);
    });
    clearOcrCache();
  };

  const runTask = async () => {
    // Validation
    if (images.length === 0) return alert(t.alertUpload);
    
    setIsProcessing(true);
    setLogs([]);
    setMnemonicResults([]);
    setGeneralResults([]);
    
    addLog(t.logStart.replace('{m}', settings.mode), 'process');
    setProgressText(t.processing);

    try {
      if (settings.mode === AppMode.MNEMONIC) {
        const results = await processMnemonicOCR(
          images, settings, (msg) => setProgressText(msg), (msg, type) => addLog(msg, type)
        );
        setMnemonicResults(results);
      } else if (settings.mode === AppMode.GENERAL) {
        const results = await processGeneralOCR(
          images, settings, (msg) => setProgressText(msg), (msg, type) => addLog(msg, type)
        );
        setGeneralResults(results);
      }

      setProgressText(t.done);
      addLog(t.logDone, 'success');
    } catch (e: any) {
      addLog(`Error: ${e.message}`, 'error');
      setProgressText(t.error);
    } finally {
      setIsProcessing(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    addLog(t.logCopied, 'success');
  };

  const copyAll = () => {
    let text = "";
    if (settings.mode === AppMode.MNEMONIC) {
      text = mnemonicResults.map(r => r.wordsText).join("\n\n");
    } else if (settings.mode === AppMode.GENERAL) {
      text = generalResults.map(r => `--- ${r.fileName} ---\n${r.text}`).join("\n\n");
    }
      
    if (!text) return;
    copyToClipboard(text);
  };

  return (
    <div className="min-h-screen text-sm font-sans pb-12">
      {/* Header */}
      <header className="max-w-7xl mx-auto pt-8 pb-6 px-4 flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-success mb-2">
            {t.title}
          </h1>
          <p className="text-muted text-xs max-w-md leading-relaxed">
            {t.desc}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
           <div className="flex bg-surface border border-border rounded-lg p-1">
              <button 
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded text-xs transition-colors ${lang === 'en' ? 'bg-primary/20 text-white' : 'text-muted hover:text-white'}`}
              >
                EN
              </button>
              <button 
                onClick={() => setLang('zh')}
                className={`px-2 py-1 rounded text-xs transition-colors ${lang === 'zh' ? 'bg-primary/20 text-white' : 'text-muted hover:text-white'}`}
              >
                中文
              </button>
           </div>
           
           <div className="flex items-center gap-3 bg-surface border border-border px-4 py-2 rounded-full backdrop-blur-md">
            <span className="text-muted text-xs uppercase tracking-wider font-semibold">{t.status}</span>
            <span className={`font-mono font-bold ${isProcessing ? 'text-warning animate-pulse' : 'text-success'}`}>
              {progressText}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Controls */}
        <div className="lg:col-span-5 space-y-6">
          
          <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-2xl backdrop-blur-sm">
            <div className="p-4 border-b border-border bg-surfaceHover flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-primary" />
                <span className="font-semibold">{t.config}</span>
              </div>
              
              {/* Mode Switcher */}
              <div className="flex bg-black/20 p-1 rounded-lg">
                <button 
                  onClick={() => setSettings(s => ({...s, mode: AppMode.MNEMONIC}))}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${settings.mode === AppMode.MNEMONIC ? 'bg-primary text-white shadow-lg' : 'text-muted hover:text-white'}`}
                >
                  {t.modeMnemonic}
                </button>
                <button 
                  onClick={() => setSettings(s => ({...s, mode: AppMode.GENERAL}))}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${settings.mode === AppMode.GENERAL ? 'bg-primary text-white shadow-lg' : 'text-muted hover:text-white'}`}
                >
                  {t.modeGeneral}
                </button>
              </div>
            </div>

            <div className="p-5 space-y-6">
              
              {/* Upload UI */}
              <div className="flex gap-3">
                  <label className="flex-1 btn-secondary flex justify-center items-center gap-2 cursor-pointer bg-surfaceHover hover:bg-white/10 border border-border rounded-xl py-2.5 transition-all text-white font-medium">
                    <Upload className="w-4 h-4" />
                    <span>{t.upload}</span>
                    <input type="file" multiple accept="image/*" className="hidden" onChange={handleFileUpload} disabled={isProcessing} />
                  </label>
                  <button 
                    onClick={clearImages} 
                    disabled={images.length === 0 || isProcessing}
                    className="px-3 border border-border rounded-xl hover:bg-error/20 hover:border-error/50 hover:text-error transition-all disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
              </div>

              <button 
                onClick={runTask}
                disabled={isProcessing || images.length === 0}
                className="w-full bg-gradient-to-r from-primary to-indigo-600 hover:to-indigo-500 text-white font-bold py-3 rounded-xl shadow-lg shadow-primary/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-current" />}
                {isProcessing ? t.processingBtn : t.start}
              </button>

              <div className="h-px bg-border" />

              {/* Mode Specific Settings (Mnemonic Only) */}
              {settings.mode === AppMode.MNEMONIC && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted">{t.totalGroups}</label>
                    <input 
                      type="number" min="1" 
                      className="w-full bg-black/20 border border-border rounded-lg px-3 py-2 text-white focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/50"
                      value={settings.groupsCount}
                      onChange={e => setSettings({...settings, groupsCount: parseInt(e.target.value) || 1})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted">{t.imgsPerGroup}</label>
                    <input 
                      type="number" min="1" 
                      className="w-full bg-black/20 border border-border rounded-lg px-3 py-2 text-white focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/50"
                      value={settings.imgsPerGroup}
                      onChange={e => setSettings({...settings, imgsPerGroup: parseInt(e.target.value) || 1})}
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="text-xs text-muted">{t.numRange}</label>
                    <div className="flex gap-2 items-center">
                      <input 
                        type="number" className="w-full bg-black/20 border border-border rounded-lg px-3 py-2 text-white focus:border-primary focus:outline-none"
                        value={settings.rangeFrom}
                        onChange={e => setSettings({...settings, rangeFrom: parseInt(e.target.value) || 1})}
                      />
                      <span className="text-muted">-</span>
                      <input 
                        type="number" className="w-full bg-black/20 border border-border rounded-lg px-3 py-2 text-white focus:border-primary focus:outline-none"
                        value={settings.rangeTo}
                        onChange={e => setSettings({...settings, rangeTo: parseInt(e.target.value) || 24})}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Thumbnails */}
          {images.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {images.map((img, idx) => {
                let groupLabel = "?";
                if (settings.mode === AppMode.MNEMONIC && settings.imgsPerGroup > 0) {
                   const gIdx = Math.floor(idx / settings.imgsPerGroup) + 1;
                   groupLabel = gIdx <= settings.groupsCount ? t.group.replace('{n}', gIdx.toString()) : t.extra;
                }

                return (
                  <div key={img.id} className="relative group aspect-square rounded-xl overflow-hidden border border-border bg-black/20">
                    <img src={img.url} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" alt="preview" />
                    {settings.mode === AppMode.MNEMONIC && (
                      <div className="absolute top-1 left-1 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-mono border border-white/10">
                        {groupLabel}
                      </div>
                    )}
                    <button 
                      onClick={() => removeImage(img.id)}
                      className="absolute top-1 right-1 p-1 bg-red-500/80 text-white rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <div className="absolute bottom-0 w-full bg-gradient-to-t from-black/90 to-transparent p-2">
                       <p className="text-[10px] truncate text-muted">{img.file.name}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Results & Logs */}
        <div className="lg:col-span-7 space-y-6">
          
          <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-2xl backdrop-blur-sm min-h-[500px] flex flex-col">
            <div className="p-4 border-b border-border bg-surfaceHover flex justify-between items-center">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <span className="font-semibold">{t.results}</span>
              </div>
              <div className="flex gap-2">
                 <button 
                  onClick={copyAll}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 transition-all text-xs"
                 >
                   <Copy className="w-3.5 h-3.5" />
                   {t.copyAll}
                 </button>
              </div>
            </div>

            <div className="flex-1 p-5 bg-[#08090b]/50 overflow-y-auto max-h-[600px]">
              
              {/* Empty State */}
              {!mnemonicResults.length && !generalResults.length && (
                <div className="h-full flex flex-col items-center justify-center text-muted opacity-40">
                  <Cpu className="w-16 h-16 mb-4 stroke-1" />
                  <p>{t.readyMsg}</p>
                </div>
              )}

              {/* Mnemonic Results */}
              {settings.mode === AppMode.MNEMONIC && mnemonicResults.map((res) => (
                    <div key={res.index} className="border border-border bg-white/5 rounded-xl p-4 mb-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="font-bold text-sm text-primary">{t.group.replace('{n}', res.index.toString())}</h3>
                          <p className="text-[10px] text-muted mt-0.5">
                            {res.imgNames.length} Images • Found {res.countFound}/{res.totalExpected}
                          </p>
                        </div>
                        <button 
                          onClick={() => copyToClipboard(res.wordsText)}
                          className="text-xs text-muted hover:text-white flex items-center gap-1 bg-white/5 px-2 py-1 rounded hover:bg-white/10 transition-colors"
                        >
                          <Copy className="w-3 h-3" /> {t.copy}
                        </button>
                      </div>
                      
                      <div className="bg-black/30 rounded-lg p-3 font-mono text-sm break-words leading-relaxed border border-white/5 text-gray-300">
                        {res.wordsText || <span className="text-muted italic opacity-50">{t.noText}</span>}
                      </div>

                      <div className="mt-3 flex gap-2 items-center text-xs">
                        {res.missingNums.length === 0 ? (
                           <span className="text-success flex items-center gap-1 bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
                             <CheckCircle2 className="w-3 h-3" /> {t.complete}
                           </span>
                        ) : (
                           <span className="text-error flex items-center gap-1 bg-error/10 px-2 py-0.5 rounded-full border border-error/20">
                             <XCircle className="w-3 h-3" /> {t.missing} {res.missingNums.join(', ')}
                           </span>
                        )}
                      </div>
                    </div>
               ))}

              {/* General Results */}
              {settings.mode === AppMode.GENERAL && generalResults.map((res, idx) => (
                     <div key={idx} className="border border-border bg-white/5 rounded-xl p-4 mb-4">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-xs font-mono text-muted bg-white/5 px-2 py-0.5 rounded">{res.fileName}</span>
                          <button 
                            onClick={() => copyToClipboard(res.text)}
                            className="text-muted hover:text-white"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <pre className="whitespace-pre-wrap font-mono text-xs text-gray-300 bg-black/30 p-3 rounded-lg border border-white/5">
                          {res.text || `[${t.noText}]`}
                        </pre>
                     </div>
              ))}

            </div>
          </div>

          {/* Logs */}
          <div className="bg-black/40 border border-border rounded-xl p-3 h-48 flex flex-col font-mono text-[11px]">
             <div className="text-muted mb-2 uppercase tracking-wider font-semibold text-[10px]">{t.systemLog}</div>
             <div ref={logContainerRef} className="flex-1 overflow-y-auto space-y-1 pr-2">
               {logs.map((log) => (
                 <div key={log.id} className="flex gap-2">
                   <span className="text-gray-600">[{new Date(log.timestamp).toLocaleTimeString().split(' ')[0]}]</span>
                   <span className={`
                     ${log.type === 'error' ? 'text-error' : ''}
                     ${log.type === 'success' ? 'text-success' : ''}
                     ${log.type === 'process' ? 'text-primary' : ''}
                     ${log.type === 'info' ? 'text-gray-400' : ''}
                   `}>
                     {log.message}
                   </span>
                 </div>
               ))}
             </div>
          </div>

        </div>
      </main>
    </div>
  );
}