import { useEffect, useState } from 'react';
import { Check, Copy, Download, Save, X } from 'lucide-react';
import type { WorkspaceArtifact } from '../types.ts';

interface ArtifactModalProps {
  artifact: WorkspaceArtifact | null;
  onClose: () => void;
  onUpdate: (id: string, name: string, content: string) => void;
}

export function ArtifactModal({ artifact, onClose, onUpdate }: ArtifactModalProps) {
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (artifact) {
      setName(artifact.name);
      setContent(artifact.content);
      setSaved(false);
      setCopied(false);
    }
  }, [artifact]);

  if (!artifact) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownload = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name.trim() || artifact.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSave = () => {
    onUpdate(artifact.id, name.trim() || artifact.name, content);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-view-fade"
      onClick={onClose}
    >
      <div
        className="glass-popover w-full max-w-2xl max-h-[82vh] rounded-2xl flex flex-col overflow-hidden animate-popover-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-900/8 dark:border-white/8">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-[12px] text-slate-400 font-mono">{artifact.folder}/</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-[13.5px] font-mono font-medium text-slate-900 dark:text-white outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] glass-btn-primary font-medium cursor-pointer whitespace-nowrap"
            >
              {saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saved ? 'Saved' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          spellCheck={false}
          className="flex-1 min-h-[340px] w-full p-4 bg-transparent font-mono text-[13px] leading-relaxed text-slate-800 dark:text-slate-100 outline-none resize-none prism-scroll"
        />
      </div>
    </div>
  );
}
