import React, { useEffect, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { getProfileDbName } from '../../utils/userProfiles';

type FolderKey = 'inbox' | 'outbox' | 'sent' | 'drafts' | 'deleted';

interface MailMessage {
  id: string;
  folder: FolderKey;
  from: string;
  to: string;
  subject: string;
  date: string;
  body: string;
  unread?: boolean;
}

interface Contact {
  id: string;
  name: string;
  email: string;
}

const MAIL_DB = 'Win98OutlookDB';
const MAIL_STORE = 'state';

const SEED_MAIL: MailMessage[] = [
  {
    id: 'm1',
    folder: 'inbox',
    from: 'Windows 98 Team <welcome@local.net>',
    to: 'user@win98-pc',
    subject: 'Welcome to Outlook Express!',
    date: 'Jun 25, 1998 9:00 AM',
    unread: true,
    body: `Hello!\n\nWelcome to Outlook Express inside Windows 98 Web Edition.\n\nMessages and contacts are persisted locally inside your browser using IndexedDB. This is an offline mailbox simulator and does not send emails externally.\n\nEnjoy exploring the desktop!`,
  },
  {
    id: 'm2',
    folder: 'inbox',
    from: 'Retro Gaming Club <games@local.net>',
    to: 'user@win98-pc',
    subject: 'Weekend Minesweeper & Pinball Challenge',
    date: 'Jun 24, 1998 4:15 PM',
    body: `Hey!\n\nTry chord-clicking in Minesweeper, dragging cards in Solitaire, and hitting the slingshots and drop targets in 3D Pinball!\n\nGood luck!`,
  },
  {
    id: 'm3',
    folder: 'drafts',
    from: 'user@win98-pc',
    to: 'friend@example.net',
    subject: 'Check out my new desktop wallpaper',
    date: 'Jun 23, 1998 7:40 PM',
    body: `Draft note: Remember to open Control Panel > Display Properties to try Meadow Bliss and Deep Space, plus the optional CRT scanlines filter!`,
  },
];

const SEED_CONTACTS: Contact[] = [
  { id: 'c1', name: 'Windows 98 Team', email: 'welcome@local.net' },
  { id: 'c2', name: 'Retro Gaming Club', email: 'games@local.net' },
  { id: 'c3', name: 'Alex Morgan', email: 'alex@example.net' },
];

async function openMailDB(): Promise<IDBDatabase | null> {
  try {
    return await new Promise((resolve, reject) => {
      const req = indexedDB.open(getProfileDbName(MAIL_DB), 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(MAIL_STORE)) {
          req.result.createObjectStore(MAIL_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function loadMailState(): Promise<{ messages: MailMessage[]; contacts: Contact[] } | null> {
  const db = await openMailDB();
  if (!db) return null;
  return new Promise((resolve) => {
    const tx = db.transaction(MAIL_STORE, 'readonly');
    const req = tx.objectStore(MAIL_STORE).get('mailbox');
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
}

async function saveMailState(messages: MailMessage[], contacts: Contact[]) {
  const db = await openMailDB();
  if (!db) return;
  const tx = db.transaction(MAIL_STORE, 'readwrite');
  tx.objectStore(MAIL_STORE).put({ messages, contacts }, 'mailbox');
}

export const OutlookExpressApp: React.FC<{ win: WindowInstance }> = () => {
  const [messages, setMessages] = useState<MailMessage[]>(SEED_MAIL);
  const [contacts, setContacts] = useState<Contact[]>(SEED_CONTACTS);
  const [loaded, setLoaded] = useState(false);
  const [folder, setFolder] = useState<FolderKey>('inbox');
  const [selectedId, setSelectedId] = useState<string | null>('m1');
  const [composing, setComposing] = useState(false);
  const [draftTo, setDraftTo] = useState('');
  const [draftSubj, setDraftSubj] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [addingContact, setAddingContact] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');

  useEffect(() => {
    loadMailState().then((saved) => {
      if (saved) {
        setMessages(saved.messages);
        setContacts(saved.contacts);
      }
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (loaded) saveMailState(messages, contacts);
  }, [messages, contacts, loaded]);

  const visible = messages.filter((m) => m.folder === folder);
  const activeMsg = messages.find((m) => m.id === selectedId);

  const sendLocal = (targetFolder: 'sent' | 'drafts') => {
    const newMsg: MailMessage = {
      id: `m-${Date.now()}`,
      folder: targetFolder,
      from: 'user@win98-pc',
      to: draftTo || 'recipient@local.net',
      subject: draftSubj || '(No subject)',
      date: new Date().toLocaleString(),
      body: draftBody,
    };
    setMessages((prev) => [newMsg, ...prev]);
    setComposing(false);
    setDraftTo('');
    setDraftSubj('');
    setDraftBody('');
    setFolder(targetFolder);
    setSelectedId(newMsg.id);
  };

  const addContact = () => {
    if (!newContactName.trim() || !newContactEmail.trim()) return;
    setContacts((c) => [
      ...c,
      { id: `c-${Date.now()}`, name: newContactName.trim(), email: newContactEmail.trim() },
    ]);
    setNewContactName('');
    setNewContactEmail('');
    setAddingContact(false);
  };

  const folders: Array<{ key: FolderKey; label: string }> = [
    { key: 'inbox', label: 'Inbox' },
    { key: 'outbox', label: 'Outbox' },
    { key: 'sent', label: 'Sent Items' },
    { key: 'drafts', label: 'Drafts' },
    { key: 'deleted', label: 'Deleted Items' },
  ];

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0">
      <AppMenuBar
        sections={[
          {
            label: 'File',
            items: [
              { label: 'New Message', onClick: () => setComposing(true) },
              { label: 'New Contact...', onClick: () => setAddingContact(true) },
            ],
          },
          {
            label: 'Edit',
            items: [
              {
                label: 'Delete Message',
                disabled: !activeMsg,
                onClick: () => {
                  if (!activeMsg) return;
                  if (activeMsg.folder === 'deleted') {
                    setMessages((prev) => prev.filter((m) => m.id !== activeMsg.id));
                  } else {
                    setMessages((prev) =>
                      prev.map((m) => (m.id === activeMsg.id ? { ...m, folder: 'deleted' } : m))
                    );
                  }
                  setSelectedId(null);
                },
              },
            ],
          },
        ]}
      />

      <div className="flex items-center gap-1 px-1.5 py-1 border-b border-[var(--win-shadow)] shrink-0">
        <button type="button" className="win98-btn px-2.5 py-1 flex items-center gap-1" onClick={() => setComposing(true)}>
          <Win98Icon name="mail" size={14} /> New Mail
        </button>
        <button
          type="button"
          className="win98-btn px-2.5 py-1"
          disabled={!activeMsg}
          onClick={() => {
            if (!activeMsg) return;
            setComposing(true);
            setDraftTo(activeMsg.from);
            setDraftSubj(`Re: ${activeMsg.subject}`);
            setDraftBody(`\n\n--- Original Message ---\n${activeMsg.body}`);
          }}
        >
          Reply
        </button>
        <button
          type="button"
          className="win98-btn px-2.5 py-1"
          disabled={!activeMsg}
          onClick={() => {
            if (!activeMsg) return;
            if (activeMsg.folder === 'deleted') {
              setMessages((prev) => prev.filter((m) => m.id !== activeMsg.id));
            } else {
              setMessages((prev) =>
                prev.map((m) => (m.id === activeMsg.id ? { ...m, folder: 'deleted' } : m))
              );
            }
            setSelectedId(null);
          }}
        >
          Delete
        </button>
        <div className="flex-1 text-right text-[10px] text-[#505050] pr-1">
          Saved in IndexedDB (Offline)
        </div>
      </div>

      <div className="flex-1 flex min-h-0 gap-[2px] p-[2px]">
        <div className="w-[172px] shrink-0 flex flex-col gap-[2px] hidden sm:flex">
          <div className="win98-sunken bg-white flex-1 overflow-auto p-1">
            <div className="font-bold text-[10px] text-[#808080] px-1 mb-1">Local Folders</div>
            {folders.map((f) => {
              const count = messages.filter((m) => m.folder === f.key).length;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setFolder(f.key);
                    setComposing(false);
                  }}
                  className={`w-full flex items-center justify-between px-1.5 py-[3px] text-left ${
                    folder === f.key ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Win98Icon name="folder" size={14} />
                    {f.label}
                  </span>
                  {count > 0 && <span className="text-[10px] tabular-nums">({count})</span>}
                </button>
              );
            })}
          </div>
          <div className="win98-sunken bg-white h-[140px] overflow-auto p-1 flex flex-col">
            <div className="flex items-center justify-between px-1 mb-1">
              <span className="font-bold text-[10px] text-[#808080]">Contacts</span>
              <button type="button" className="text-[10px] underline text-[#000080]" onClick={() => setAddingContact(!addingContact)}>
                {addingContact ? 'Cancel' : '+ Add'}
              </button>
            </div>
            {addingContact && (
              <div className="space-y-1 p-1 bg-[#f4f4f4] mb-1 border border-[#ccc]">
                <input value={newContactName} onChange={(e) => setNewContactName(e.target.value)} placeholder="Name" className="win98-sunken bg-white w-full px-1 py-0.5 text-[10px]" />
                <input value={newContactEmail} onChange={(e) => setNewContactEmail(e.target.value)} placeholder="email@local.net" className="win98-sunken bg-white w-full px-1 py-0.5 text-[10px]" />
                <button type="button" className="win98-btn w-full py-0.5 text-[10px]" onClick={addContact}>Save</button>
              </div>
            )}
            {contacts.map((c) => (
              <div key={c.id} className="flex items-center justify-between group">
                <button
                  type="button"
                  className="flex-1 text-left px-1 py-0.5 truncate hover:bg-[var(--win-select)] hover:text-[var(--win-select-text)]"
                  onClick={() => {
                    setDraftTo(c.email);
                    setComposing(true);
                  }}
                >
                  {c.name}
                </button>
                <button
                  type="button"
                  title="Delete contact"
                  className="px-1 text-[10px] text-[#800000] opacity-60 hover:opacity-100"
                  onClick={() => setContacts((prev) => prev.filter((x) => x.id !== c.id))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        {composing ? (
          <div className="flex-1 flex flex-col gap-1.5 p-2 bg-[var(--win-face)] min-h-0">
            <div className="grid grid-cols-[56px_1fr] gap-1.5 items-center">
              <label>To:</label>
              <input value={draftTo} onChange={(e) => setDraftTo(e.target.value)} className="win98-sunken bg-white px-1.5 py-0.5" placeholder="name@local.net" />
              <label>Subject:</label>
              <input value={draftSubj} onChange={(e) => setDraftSubj(e.target.value)} className="win98-sunken bg-white px-1.5 py-0.5" placeholder="Message subject" />
            </div>
            <textarea
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              className="win98-sunken flex-1 bg-white p-2 resize-none outline-none"
              placeholder="Write your message (persisted locally in IndexedDB)..."
            />
            <div className="flex justify-end gap-2">
              <button type="button" className="win98-btn px-3 py-1" onClick={() => sendLocal('sent')}>Save to Sent (Local)</button>
              <button type="button" className="win98-btn px-3 py-1" onClick={() => sendLocal('drafts')}>Save Draft</button>
              <button type="button" className="win98-btn px-3 py-1" onClick={() => setComposing(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-[2px] min-h-0 min-w-0">
            <div className="win98-sunken bg-white h-[140px] overflow-auto shrink-0">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--win-face)] sticky top-0">
                    <th className="win98-raised-thin px-2 py-[2px] font-normal">From</th>
                    <th className="win98-raised-thin px-2 py-[2px] font-normal">Subject</th>
                    <th className="win98-raised-thin px-2 py-[2px] font-normal">Received</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((m) => (
                    <tr
                      key={m.id}
                      onClick={() => {
                        setSelectedId(m.id);
                        setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, unread: false } : x)));
                      }}
                      className={`cursor-default ${m.unread ? 'font-bold' : ''} ${
                        selectedId === m.id ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : ''
                      }`}
                    >
                      <td className="px-2 py-[2px] truncate max-w-[140px]">{m.from}</td>
                      <td className="px-2 py-[2px] truncate max-w-[180px]">{m.subject}</td>
                      <td className="px-2 py-[2px] whitespace-nowrap">{m.date}</td>
                    </tr>
                  ))}
                  {visible.length === 0 && (
                    <tr><td colSpan={3} className="p-3 text-[#808080]">No messages in this folder.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="win98-sunken flex-1 bg-white overflow-auto p-3">
              {activeMsg ? (
                <>
                  <div className="border-b border-[#c0c0c0] pb-2 mb-2 text-[11px] space-y-0.5 bg-[#f4f4f4] p-2">
                    <div><strong>From:</strong> {activeMsg.from}</div>
                    <div><strong>To:</strong> {activeMsg.to}</div>
                    <div><strong>Subject:</strong> {activeMsg.subject}</div>
                    <div><strong>Date:</strong> {activeMsg.date}</div>
                  </div>
                  <div className="whitespace-pre-wrap text-[12px] leading-relaxed">{activeMsg.body}</div>
                </>
              ) : (
                <div className="text-[#808080]">Select a message to read it.</div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="win98-sunken-thin px-2 py-[2px] text-[11px] shrink-0">
        {visible.length} message(s) · Persisted in IndexedDB
      </div>
    </div>
  );
};

export default OutlookExpressApp;
