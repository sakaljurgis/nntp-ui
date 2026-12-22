import { useSyncExternalStore } from 'react';

/** What was in a thread when it was last opened in this browser */
interface ReadThread {
  replies: number;
  /** When the server has received the newest message */
  newest: string;
}

type ReadThreads = { [threadId: string]: ReadThread };

const storageKey = 'readThreads';
const maxThreads = 3000; // The ones that weren't opened for the longest time are forgotten.

function load(): ReadThreads {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '{}') as ReadThreads;
  } catch (error) {
    console.error('Unable to read the list of read threads: ', error);
    return {};
  }
}

let threads = load();
const listeners = new Set<() => void>();

function update(newThreads: ReadThreads) {
  threads = newThreads;
  listeners.forEach((listener) => listener());
}

// Changed in another tab.
window.addEventListener('storage', (event) => {
  if (event.key === storageKey || event.key === null) update(load());
});

export function getReadThread(threadId: string): ReadThread | undefined {
  return threads[threadId];
}

export function markThreadRead(threadId: string, replies: number, newest: string) {
  const { [threadId]: previous, ...others } = load();
  if (previous?.replies === replies && previous.newest === newest) return;
  const entries = [...Object.entries(others), [threadId, { replies, newest }]].slice(-maxThreads);
  const newThreads = Object.fromEntries(entries) as ReadThreads;
  try {
    localStorage.setItem(storageKey, JSON.stringify(newThreads));
  } catch (error) {
    console.error('Unable to save the list of read threads: ', error);
  }
  update(newThreads);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The number of replies since the thread was last opened, null if it never was */
export function useNewReplies(threadId: string, replies: number) {
  const read = useSyncExternalStore(subscribe, () => threads[threadId]);
  return read ? Math.max(0, replies - read.replies) : null;
}
