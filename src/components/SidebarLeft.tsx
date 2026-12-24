import { useState, type RefObject } from 'react';
import {
  Brain,
  Check,
  Download,
  GitBranch,
  Globe,
  LogIn,
  LogOut,
  Mail,
  MessageSquarePlus,
  Monitor,
  Moon,
  PanelLeftClose,
  Pencil,
  PhoneCall,
  Search,
  Shield,
  Sun,
  Trash2,
  UserCircle2,
  X,
} from 'lucide-react';
import type { AppView, Conversation } from '../types.ts';
import { groupConversationsByDate } from '../utils/storage.ts';

interface SidebarLeftProps {
  open: boolean;
  onClose: () => void;
  view: AppView;
  onChangeView: (view: AppView) => void;
  conversations: Conversation[];
  activeId: string | null;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  providerCount: number;
  readyCount: number;
  isAdmin: boolean;
  userEmail: string | null;
  userDisplayName: string | null;
  gmailConnected: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function SidebarLeft({
  open,
  onClose,
  view,
  onChangeView,
  conversations,
  activeId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onRenameConversation,
  searchQuery,
  onSearchChange,
  searchInputRef,
  theme,
  onToggleTheme,
  providerCount: _providerCount,
  readyCount: _readyCount,
  isAdmin,
  userEmail,
  userDisplayName,
  gmailConnected,
  onOpenAuth,
  onSignOut,
}: SidebarLeftProps) {
  void _providerCount;
  void _readyCount;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const filtered = searchQuery.trim()
    ? conversations.filter((c) => {
        const q = searchQuery.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.messages.some((m) => m.content.toLowerCase().includes(q))
        );
      })
    : conversations;

  const groups = groupConversationsByDate(filtered);

  const startRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const commitRename = () => {
    if (editingId && editTitle.trim()) {
      onRenameConversation(editingId, editTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <aside
      aria-label="Workspace navigation"
      className={`glass-panel panel-transition flex flex-col shrink-0 h-full w-[258px] rounded-2xl overflow-hidden ${
        open ? 'opacity-100 translate-x-0' : 'hidden'
      }`}
    >
      {/* Top Brand & Collapse */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
        <button
          type="button"
          onClick={() => onChangeView('chat')}
          className="flex items-center gap-2.5 text-slate-900 dark:text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500/20 via-indigo-500/20 to-cyan-400/15 border border-sky-400/30 flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 24 24"
              className="w-4.5 h-4.5 text-sky-600 dark:text-sky-300"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 6h5a3 3 0 0 1 0 6H5V6z" />
              <path d="M5 12h6a3 3 0 0 1 0 6H5v-6z" />
              <path d="M19 8.5a4 4 0 0 0-3.2 4 4 4 0 0 0 3.2 4" />
              <path d="M19 12.5h-2" />
            </svg>
          </span>
          <span className="font-display text-[18px] font-bold tracking-[-0.02em] whitespace-nowrap shrink-0">
            BG <span className="text-sky-600 dark:text-sky-400">AI</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onClose}
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="px-3 space-y-1 shrink-0">
        <button
          type="button"
          onClick={onNewChat}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <MessageSquarePlus className="w-4 h-4 text-sky-500 shrink-0" />
          <span>New Chat</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView('desktop')}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            view === 'desktop'
              ? 'glass-active text-slate-900 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/8'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Monitor className="w-4 h-4 text-sky-500 shrink-0" />
            <span>Desktop Live</span>
          </span>
          <span className="font-mono text-[10px] font-semibold text-sky-600 dark:text-sky-400">
            NEW
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView('memory')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            view === 'memory'
              ? 'glass-active text-slate-900 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/8'
          }`}
        >
          <Brain className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Memory &amp; Flows</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView('gmail')}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            view === 'gmail'
              ? 'glass-active text-slate-900 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/8'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-sky-500 shrink-0" />
            <span>Gmail</span>
          </span>
          {gmailConnected && (
            <span className="w-2 h-2 rounded-full bg-emerald-400" title="Gmail connected" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onChangeView('toolkit')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            view === 'toolkit'
              ? 'glass-active text-slate-900 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/8'
          }`}
        >
          <PhoneCall className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Calls &amp; WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView('control')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            view === 'control'
              ? 'glass-active text-slate-900 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/8'
          }`}
        >
          <Globe className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          <span>Browser &amp; PC</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView('github')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            view === 'github'
              ? 'glass-active text-slate-900 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/8'
          }`}
        >
          <GitBranch className="w-4 h-4 text-indigo-500 dark:text-indigo-400 shrink-0" />
          <span>GitHub Lab</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onChangeView('admin')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              view === 'admin'
                ? 'glass-active text-slate-900 dark:text-white'
                : 'text-emerald-700 dark:text-emerald-400 hover:bg-slate-900/6 dark:hover:bg-white/8'
            }`}
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>Admin</span>
          </button>
        )}
      </div>

      {/* Live Search */}
      <div className="px-3 pt-3 pb-2 shrink-0">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 absolute left-3 text-slate-400 dark:text-slate-500 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search chats..."
            className="w-full pl-8 pr-7 py-1.5 rounded-xl text-[13px] glass-surface text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Conversation History */}
      <div className="flex-1 overflow-y-auto prism-scroll px-3 py-2 space-y-4">
        {groups.length === 0 ? (
          <div className="px-3 py-6 text-center text-[12.5px] text-slate-500 dark:text-slate-400">
            {searchQuery ? 'No matching chats.' : 'Your conversations will appear here.'}
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 mb-1.5 text-[11px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((conv) => {
                  const isActive = view === 'chat' && conv.id === activeId;
                  const isEditing = editingId === conv.id;

                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 transition-colors ${
                        isActive
                          ? 'glass-active text-slate-900 dark:text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/6'
                      }`}
                    >
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            commitRename();
                          }}
                          className="flex items-center gap-1 flex-1 min-w-0"
                        >
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            autoFocus
                            onBlur={commitRename}
                            className="flex-1 min-w-0 bg-transparent text-[13px] outline-none text-slate-900 dark:text-white"
                          />
                          <button
                            type="submit"
                            aria-label="Save title"
                            className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onSelectConversation(conv.id)}
                            className="flex-1 min-w-0 text-left text-[13px] truncate cursor-pointer"
                            title={conv.title}
                          >
                            {conv.title}
                          </button>
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startRename(conv);
                              }}
                              aria-label="Rename chat"
                              className="p-1 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteConversation(conv.id);
                              }}
                              aria-label="Delete chat"
                              className="p-1 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Advertised Desktop Download + Account & Theme Switch */}
      <div className="p-3 border-t border-slate-900/6 dark:border-white/7 shrink-0 space-y-2">
        <button
          type="button"
          onClick={() => onChangeView('desktop')}
          className="w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-sky-500/16 via-indigo-500/14 to-cyan-500/16 hover:from-sky-500/24 hover:to-cyan-500/24 border border-sky-400/30 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[12.5px] font-semibold text-slate-900 dark:text-white truncate">
              BG AI Desktop v3.5
            </div>
            <div className="text-[10.5px] text-slate-600 dark:text-slate-300 truncate">
              Full Installer · Pro Lab · QR
            </div>
          </div>
          <Download className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
        </button>

        {userEmail ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl glass-surface">
            <div className="flex items-center gap-2 min-w-0">
              <UserCircle2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[12.5px] font-medium text-slate-900 dark:text-white truncate">
                  {userDisplayName || userEmail.split('@')[0]}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {userEmail}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 dark:text-slate-400 cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl glass-btn-primary text-[12.5px] font-medium cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In / Register</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl glass-surface glass-surface-interactive cursor-pointer text-[13px]"
        >
          <span className="flex items-center gap-2.5 text-slate-800 dark:text-slate-100 font-medium">
            {theme === 'dark' ? (
              <Moon className="w-4 h-4 text-slate-300" />
            ) : (
              <Sun className="w-4 h-4 text-slate-600" />
            )}
            <span>{theme === 'dark' ? 'Dark Glass' : 'Light Glass'}</span>
          </span>
          <span className="text-[11.5px] text-slate-500 dark:text-slate-400">
            Switch
          </span>
        </button>
      </div>
    </aside>
  );
}
