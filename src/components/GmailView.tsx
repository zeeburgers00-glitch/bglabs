import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  FileEdit,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Reply,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from './AuthContext.tsx';
import {
  GmailAuthError,
  createGmailDraft,
  listGmailMessages,
  sendGmailMessage,
  type GmailMessageSummary,
} from '../utils/gmailClient.ts';

interface GmailViewProps {
  onSendToChat: (prompt: string) => void;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function GmailView({ onSendToChat }: GmailViewProps) {
  const { gmailAccessToken, gmailConnected, gmailEmail, connectGmail, disconnectGmail } = useAuth();

  const [connecting, setConnecting] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('in:inbox');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Compose & Draft state
  const [composeOpen, setComposeOpen] = useState(false);
  const [toInput, setToInput] = useState('');
  const [subjectInput, setSubjectInput] = useState('');
  const [bodyInput, setBodyInput] = useState('');
  const [replyThreadId, setReplyThreadId] = useState<string | undefined>(undefined);
  const [savingDraft, setSavingDraft] = useState(false);
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const selectedMessage = messages.find((m) => m.id === selectedId) ?? messages[0] ?? null;

  const loadInbox = useCallback(
    async (queryOverride?: string) => {
      if (!gmailAccessToken) return;
      setLoading(true);
      setError(null);
      try {
        const list = await listGmailMessages(gmailAccessToken, queryOverride ?? searchQuery, 15);
        setMessages(list);
        setSelectedId((curr) => (curr && list.some((m) => m.id === curr) ? curr : list[0]?.id ?? null));
      } catch (err) {
        if (err instanceof GmailAuthError) {
          disconnectGmail();
          setAuthNotice('Your Gmail session expired. Please connect again to continue.');
        } else {
          setError(err instanceof Error ? err.message : 'Could not load Gmail messages.');
        }
      } finally {
        setLoading(false);
      }
    },
    [disconnectGmail, gmailAccessToken, searchQuery],
  );

  useEffect(() => {
    if (gmailAccessToken) {
      void loadInbox('in:inbox');
    } else {
      setMessages([]);
      setSelectedId(null);
    }
  }, [gmailAccessToken, loadInbox]);

  const handleConnect = async () => {
    setConnecting(true);
    setAuthNotice(null);
    try {
      await connectGmail();
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Allow pop-ups and try again.',
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    void loadInbox(searchQuery);
  };

  const openReply = (msg: GmailMessageSummary) => {
    const emailMatch = msg.from.match(/<([^>]+)>/);
    setToInput(emailMatch ? emailMatch[1] : msg.from);
    setSubjectInput(msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`);
    setBodyInput('');
    setReplyThreadId(msg.threadId);
    setComposeOpen(true);
    setStatusMsg(null);
  };

  const handleSaveDraft = async () => {
    if (!gmailAccessToken || !toInput.trim()) return;
    setSavingDraft(true);
    setError(null);
    try {
      await createGmailDraft(gmailAccessToken, {
        to: toInput.trim(),
        subject: subjectInput.trim() || '(No subject)',
        body: bodyInput,
      });
      setStatusMsg('Saved to your Gmail Drafts.');
      setComposeOpen(false);
    } catch (err) {
      if (err instanceof GmailAuthError) {
        disconnectGmail();
        setAuthNotice('Your Gmail session expired. Please reconnect.');
      } else {
        setError(err instanceof Error ? err.message : 'Failed saving draft.');
      }
    } finally {
      setSavingDraft(false);
    }
  };

  const handleConfirmedSend = async () => {
    if (!gmailAccessToken || !toInput.trim()) return;
    setSending(true);
    setError(null);
    try {
      await sendGmailMessage(gmailAccessToken, {
        to: toInput.trim(),
        subject: subjectInput.trim() || '(No subject)',
        body: bodyInput,
        threadId: replyThreadId,
      });
      setConfirmSendOpen(false);
      setComposeOpen(false);
      setToInput('');
      setSubjectInput('');
      setBodyInput('');
      setReplyThreadId(undefined);
      setStatusMsg('Email sent via Gmail.');
      void loadInbox();
    } catch (err) {
      setConfirmSendOpen(false);
      if (err instanceof GmailAuthError) {
        disconnectGmail();
        setAuthNotice('Your Gmail session expired. Please reconnect.');
      } else {
        setError(err instanceof Error ? err.message : 'Failed sending email.');
      }
    } finally {
      setSending(false);
    }
  };

  // Signed-out / Gmail not connected landing state (NO mock data)
  if (!gmailConnected) {
    return (
      <div className="h-full overflow-y-auto prism-scroll flex items-center justify-center p-4 sm:p-8 animate-view-fade">
        <div className="glass-panel max-w-lg w-full rounded-3xl p-6 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl glass-active flex items-center justify-center mx-auto text-sky-500">
            <Mail className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-[22px] font-semibold tracking-tight text-slate-900 dark:text-white">
              Connect Gmail to BG AI
            </h1>
            <p className="text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400">
              Read and search your live inbox, summarize threads with Multi-Model Fusion, save reply drafts, and send emails with an explicit confirmation prompt before anything goes out.
            </p>
          </div>

          <button
            type="button"
            disabled={connecting}
            onClick={() => void handleConnect()}
            className="w-full h-12 px-5 rounded-xl bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 shadow-sm flex items-center justify-center gap-3 text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-60"
          >
            {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleMark />}
            <span>{connecting ? 'Connecting Gmail…' : 'Sign in with Google'}</span>
          </button>

          {authNotice && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[12.5px] text-rose-600 dark:text-rose-400 text-left flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authNotice}</span>
            </div>
          )}

          <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
            Access tokens stay in memory only and clear automatically when you disconnect or sign out.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col min-h-0 px-4 sm:px-6 py-4 sm:py-5 gap-4 animate-view-fade">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Inbox className="w-5 h-5 text-sky-500" />
            <span>Gmail Workspace</span>
          </h1>
          <p className="text-[12px] text-slate-500 dark:text-slate-400">
            Connected as <span className="font-mono text-slate-700 dark:text-slate-200">{gmailEmail || 'Google account'}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setToInput('');
              setSubjectInput('');
              setBodyInput('');
              setReplyThreadId(undefined);
              setComposeOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-btn-primary text-[12.5px] font-medium cursor-pointer"
          >
            <FileEdit className="w-3.5 h-3.5" />
            <span>Compose</span>
          </button>
          <button
            type="button"
            onClick={() => void loadInbox()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={disconnectGmail}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] text-rose-600 dark:text-rose-400 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Disconnect</span>
          </button>
        </div>
      </div>

      {/* Search bar */}
      <form onSubmit={handleSearch} className="flex gap-2 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Gmail (e.g. in:inbox, is:unread, from:youtube)..."
            className="w-full pl-10 pr-3.5 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-xl glass-surface glass-surface-interactive text-[13px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
        >
          Search
        </button>
      </form>

      {statusMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-[12.5px] text-emerald-700 dark:text-emerald-300 flex items-center justify-between shrink-0">
          <span className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5" />{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {error && (
        <div className="px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[12.5px] text-rose-600 dark:text-rose-400 flex items-center justify-between shrink-0">
          <span className="flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" />{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Split Inbox View */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
        {/* Message List */}
        <div className="lg:col-span-5 glass-surface rounded-2xl overflow-y-auto prism-scroll p-2 space-y-1">
          {loading ? (
            <div className="space-y-2 p-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-slate-900/6 dark:bg-white/6 animate-pulse" />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center text-[13px] text-slate-500 dark:text-slate-400">
              <Inbox className="w-6 h-6 mb-2 opacity-60" />
              <span>No messages found for “{searchQuery}”.</span>
            </div>
          ) : (
            messages.map((msg) => {
              const active = selectedMessage?.id === msg.id;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedId(msg.id)}
                  className={`w-full text-left p-3 rounded-xl transition-colors cursor-pointer space-y-1 ${
                    active ? 'glass-active' : 'hover:bg-slate-900/5 dark:hover:bg-white/6'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[12.5px] truncate ${msg.unread ? 'font-bold text-slate-900 dark:text-white' : 'font-medium text-slate-700 dark:text-slate-300'}`}>
                      {msg.from}
                    </span>
                    {msg.unread && <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />}
                  </div>
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                    {msg.subject}
                  </div>
                  <div className="text-[12px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    {msg.snippet}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Reading Pane */}
        <div className="lg:col-span-7 glass-surface rounded-2xl overflow-y-auto prism-scroll p-5">
          {!selectedMessage ? (
            <div className="h-full flex items-center justify-center text-[13px] text-slate-500 dark:text-slate-400">
              Select an email to read, summarize, or reply.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5 border-b border-slate-900/8 dark:border-white/10 pb-3">
                <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white">
                  {selectedMessage.subject}
                </h2>
                <div className="text-[12.5px] text-slate-600 dark:text-slate-300">
                  <strong>From:</strong> {selectedMessage.from}
                </div>
                {selectedMessage.date && (
                  <div className="text-[11.5px] font-mono text-slate-500 dark:text-slate-400">
                    {selectedMessage.date}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openReply(selectedMessage)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-btn-primary text-[12px] font-medium cursor-pointer"
                >
                  <Reply className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToChat(
                      `Summarize this email clearly in bullets and list any required action items:\n\nFrom: ${selectedMessage.from}\nSubject: ${selectedMessage.subject}\n\n${selectedMessage.body.slice(0, 5000)}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-surface glass-surface-interactive text-[12px] text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Summarize in Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToChat(
                      `Draft a polite, concise reply to this email. Keep it natural and ready to paste into Gmail:\n\nFrom: ${selectedMessage.from}\nSubject: ${selectedMessage.subject}\n\n${selectedMessage.body.slice(0, 4000)}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-surface glass-surface-interactive text-[12px] text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-sky-500" />
                  <span>AI Reply Draft</span>
                </button>
              </div>

              <pre className="whitespace-pre-wrap break-words font-sans text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200">
                {selectedMessage.body || selectedMessage.snippet || '(Empty message)'}
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* Compose / Reply Modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-slate-900 dark:text-white">
                {replyThreadId ? 'Reply via Gmail' : 'New Gmail Message'}
              </h3>
              <button type="button" onClick={() => setComposeOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-900/6 dark:hover:bg-white/8 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="email"
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
              placeholder="Recipient email"
              className="w-full px-3.5 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
            />
            <input
              type="text"
              value={subjectInput}
              onChange={(e) => setSubjectInput(e.target.value)}
              placeholder="Subject"
              className="w-full px-3.5 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
            />
            <textarea
              rows={7}
              value={bodyInput}
              onChange={(e) => setBodyInput(e.target.value)}
              placeholder="Write your message..."
              className="w-full px-3.5 py-2.5 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none resize-none"
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="px-3.5 py-2 rounded-xl glass-surface text-[12.5px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingDraft || !toInput.trim()}
                onClick={() => void handleSaveDraft()}
                className="px-3.5 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] font-medium cursor-pointer disabled:opacity-40"
              >
                {savingDraft ? 'Saving…' : 'Save Draft'}
              </button>
              <button
                type="button"
                disabled={!toInput.trim() || !bodyInput.trim()}
                onClick={() => setConfirmSendOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-[12.5px] font-medium cursor-pointer disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Email</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Explicit Confirmation Dialog before sending email */}
      {confirmSendOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="glass-panel w-full max-w-md rounded-3xl p-5 space-y-4">
            <h3 className="text-[16px] font-semibold text-slate-900 dark:text-white">
              Confirm &amp; Send Email?
            </h3>
            <div className="p-3 rounded-xl glass-surface text-[12.5px] space-y-1 text-slate-700 dark:text-slate-200">
              <div><strong>To:</strong> {toInput}</div>
              <div><strong>Subject:</strong> {subjectInput || '(No subject)'}</div>
              <div className="pt-1 text-slate-500 dark:text-slate-400 line-clamp-3">{bodyInput}</div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSendOpen(false)}
                className="px-4 py-2 rounded-xl glass-surface text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleConfirmedSend()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>{sending ? 'Sending…' : 'Confirm Send'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
