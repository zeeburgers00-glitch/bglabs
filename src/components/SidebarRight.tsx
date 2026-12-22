import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Cpu,
  FileCode2,
  FilePlus2,
  FileText,
  Folder,
  Globe,
  KeyRound,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Conversation, ProviderInfo, WorkspaceArtifact } from '../types.ts';

interface SidebarRightProps {
  open: boolean;
  providers: ProviderInfo[];
  activeProviderId: string;
  onSelectProvider: (provider: ProviderInfo) => void;
  onOpenAllProviders: () => void;
  artifacts: WorkspaceArtifact[];
  onOpenArtifact: (artifact: WorkspaceArtifact) => void;
  onCreateNote: () => void;
  onDeleteArtifact: (id: string) => void;
  activeConversation: Conversation | null;
}

export function SidebarRight({
  open,
  providers,
  activeProviderId,
  onSelectProvider,
  onOpenAllProviders,
  artifacts,
  onOpenArtifact,
  onCreateNote,
  onDeleteArtifact,
  activeConversation,
}: SidebarRightProps) {
  const [snippetsExpanded, setSnippetsExpanded] = useState(true);
  const [notesExpanded, setNotesExpanded] = useState(true);

  if (!open) return null;

  const snippets = artifacts.filter((a) => a.folder === 'snippets');
  const notes = artifacts.filter((a) => a.folder === 'notes');

  const msgCount = activeConversation?.messages.length ?? 0;
  const estTokens =
    activeConversation?.messages.reduce(
      (sum, m) => sum + (m.estimatedTokens ?? Math.ceil(m.content.length / 4)),
      0,
    ) ?? 0;

  return (
    <aside
      aria-label="Workspace files and providers"
      className="flex flex-col gap-3 shrink-0 h-full w-[274px] min-h-0"
    >
      {/* Top Card: Workspace File Tree */}
      <section className="glass-panel rounded-2xl flex flex-col min-h-0 flex-[1.05] overflow-hidden">
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[13.5px] font-semibold text-slate-900 dark:text-white tracking-tight">
              Workspace
            </h2>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
              {artifacts.length} {artifacts.length === 1 ? 'file' : 'files'} · {msgCount} msgs · ~
              {estTokens.toLocaleString()} tok
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateNote}
            title="New note"
            aria-label="Create workspace note"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto prism-scroll px-2.5 pb-3 space-y-1">
          {/* Folder: snippets/ */}
          <div>
            <button
              type="button"
              onClick={() => setSnippetsExpanded((v) => !v)}
              className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
            >
              <ChevronRight
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  snippetsExpanded ? 'rotate-90' : ''
                }`}
              />
              <Folder className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              <span>snippets</span>
              <span className="ml-auto font-mono text-[11px] text-slate-400 tabular-nums">
                {snippets.length}
              </span>
            </button>

            {snippetsExpanded && (
              <div className="pl-5 mt-0.5 space-y-0.5">
                {snippets.length === 0 ? (
                  <p className="px-2 py-1.5 text-[11.5px] text-slate-400 dark:text-slate-500">
                    Save any code block to keep it here.
                  </p>
                ) : (
                  snippets.map((file) => (
                    <div
                      key={file.id}
                      className="group flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenArtifact(file)}
                        className="flex-1 min-w-0 flex items-center gap-2 text-left text-[12.5px] text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        <FileCode2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate font-mono text-[12px]">{file.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteArtifact(file.id)}
                        aria-label={`Delete ${file.name}`}
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Folder: notes/ */}
          <div>
            <button
              type="button"
              onClick={() => setNotesExpanded((v) => !v)}
              className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
            >
              <ChevronRight
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  notesExpanded ? 'rotate-90' : ''
                }`}
              />
              <Folder className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              <span>notes</span>
              <span className="ml-auto font-mono text-[11px] text-slate-400 tabular-nums">
                {notes.length}
              </span>
            </button>

            {notesExpanded && (
              <div className="pl-5 mt-0.5 space-y-0.5">
                {notes.map((file) => (
                  <div
                    key={file.id}
                    className="group flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenArtifact(file)}
                      className="flex-1 min-w-0 flex items-center gap-2 text-left text-[12.5px] text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate font-mono text-[12px]">{file.name}</span>
                    </button>
                    {file.id !== 'default-notes' && (
                      <button
                        type="button"
                        onClick={() => onDeleteArtifact(file.id)}
                        aria-label={`Delete ${file.name}`}
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Card: Free LLM Providers (inspired by Connectors panel) */}
      <section className="glass-panel rounded-2xl flex flex-col min-h-0 flex-[1.2] overflow-hidden">
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2 shrink-0">
          <h2 className="text-[13.5px] font-semibold text-slate-900 dark:text-white tracking-tight">
            Providers
          </h2>
          <button
            type="button"
            onClick={onOpenAllProviders}
            title="Browse full catalog"
            aria-label="Browse all providers"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto prism-scroll px-2.5 pb-3 space-y-0.5">
          {providers.map((provider) => {
            const isSelected = provider.id === activeProviderId;
            const icon =
              provider.id === 'gemini' ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : provider.keyless ? (
                <Globe className="w-3.5 h-3.5" />
              ) : provider.available ? (
                <Cpu className="w-3.5 h-3.5" />
              ) : (
                <KeyRound className="w-3.5 h-3.5" />
              );

            const statusLabel =
              provider.source === 'built-in'
                ? 'Built-in'
                : provider.source === 'keyless'
                  ? 'Keyless'
                  : provider.source === 'env'
                    ? 'Ready'
                    : 'Env';

            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => {
                  if (provider.available) {
                    onSelectProvider(provider);
                  } else {
                    onOpenAllProviders();
                  }
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl transition-colors cursor-pointer text-left ${
                  isSelected
                    ? 'glass-active text-slate-900 dark:text-white'
                    : 'hover:bg-slate-900/5 dark:hover:bg-white/6 text-slate-700 dark:text-slate-300'
                } ${!provider.available ? 'opacity-65 hover:opacity-95' : ''}`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-lg glass-surface flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                    {icon}
                  </span>
                  <span className="truncate text-[13px] font-medium">{provider.name}</span>
                </span>

                <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                  {isSelected && <Check className="w-3 h-3 text-slate-900 dark:text-white" />}
                  <span>{statusLabel}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
