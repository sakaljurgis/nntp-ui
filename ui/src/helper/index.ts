import { Image } from '../serverTypes';

export function stringCount(
  num: number,
  onlyName = false,
  thingName = 'point',
  thingNameMultiple?: string
) {
  let s = onlyName ? '' : `${num} `;
  if (thingNameMultiple) {
    s += num === 1 ? thingName : thingNameMultiple;
  } else {
    s += thingName;
    if (num !== 1) s += 's';
  }
  return s;
}

export function timeAgo(date: string | Date, suffix = ' ago', justNow = true, short = false) {
  if (!(date instanceof Date)) {
    // eslint-disable-next-line no-param-reassign
    date = new Date(date);
  }

  const ms = (Date.now() - date.valueOf()) / 1000;

  if (ms < 60) {
    if (justNow) {
      return short ? '0m' : 'just now';
    }
    const s = Math.round(ms);
    return `${s}${short ? 's' : ' second'}${short || s === 1 ? '' : 's'}${suffix}`;
  } else if (ms < 3600) {
    const m = Math.round(ms / 60);
    return `${m}${short ? 'm' : ' minute'}${short || m === 1 ? '' : 's'}${suffix}`;
  } else if (ms < 24 * 3600) {
    const h = Math.round(ms / 3600);
    return `${h}${short ? 'h' : ' hour'}${short || h === 1 ? '' : 's'}${suffix}`;
  } else if (ms < 7 * 24 * 3600) {
    const d = Math.round(ms / (24 * 3600));
    return `${d}${short ? 'd' : ' day'}${short || d === 1 ? '' : 's'}${suffix}`;
  } else if (ms < 365 * 24 * 3600) {
    const w = Math.round(ms / (24 * 3600) / 7);
    return `${w}${short ? 'w' : ' week'}${short || w === 1 ? '' : 's'}${suffix}`;
  }

  const y = Math.floor(ms / (365 * 24 * 3600));
  return `${y}${short ? 'y' : ' year'}${short || y === 1 ? '' : 's'}${suffix}`;
}

let scrollWidth: number | null = null;

export function getScrollbarWidth(): number {
  if (scrollWidth != null) {
    return scrollWidth;
  }
  // Creating invisible container
  const outer = document.createElement('div');
  outer.style.visibility = 'hidden';
  outer.style.overflow = 'scroll'; // forcing scrollbar to appear
  (outer.style as CSSStyleDeclaration & { [key: string]: string }).msOverflowStyle = 'scrollbar'; // needed for WinJS apps
  document.body.appendChild(outer);

  // Creating inner element and placing it in the container
  const inner = document.createElement('div');
  outer.appendChild(inner);

  // Calculating difference between container's full width and the child width
  const scrollbarWidth = outer.offsetWidth - inner.offsetWidth;

  // Removing temporary elements from the DOM
  outer.parentNode?.removeChild(outer);

  scrollWidth = scrollbarWidth;
  return scrollbarWidth;
}

export function onKeyEnter<T = HTMLDivElement>(
  event: React.KeyboardEvent<T>,
  callback: (event: React.KeyboardEvent<T>) => void
) {
  if (event.key === 'Enter' || event.key === 'Space') {
    callback(event);
  }
}

export function onEscapeKey<T = HTMLDivElement>(
  event: React.KeyboardEvent<T>,
  callback: (event: React.KeyboardEvent<T>) => void,
  stopPropagation = true
) {
  if (event.key === 'Escape') {
    callback(event);
    if (stopPropagation) event.stopPropagation();
  }
}

export function publicURL(path: string): string {
  const { host, protocol } = window.location;
  return `${protocol}//${host}${path}`;
}

export function adjustTextareaHeight(event: React.FormEvent<HTMLTextAreaElement>, plus = 0) {
  const target = event.target as HTMLTextAreaElement;

  let scrollingElement = target.parentElement;
  while (scrollingElement) {
    if (scrollingElement.clientHeight < scrollingElement.scrollHeight) break;
    scrollingElement = scrollingElement.parentElement;
  }

  let scrollLeft = 0,
    scrollTop = 0;
  if (scrollingElement) {
    scrollLeft = scrollingElement.scrollLeft;
    scrollTop = scrollingElement.scrollTop;
  }

  target.style.height = 'auto';
  target.style.height = `${target.scrollHeight + plus}px`;

  if (scrollingElement) {
    scrollingElement.scrollTo(scrollLeft, scrollTop);
  }
}

export function getImageContainSize(
  width: number,
  height: number,
  containerWidth: number,
  containerHeight: number
) {
  let x = width,
    y = height,
    scale = 1;

  if (width > containerWidth) {
    scale = containerWidth / width;
    x = scale * width;
    y = scale * height;
  }
  if (y > containerHeight) {
    scale = containerHeight / y;
    x = scale * x;
    y = scale * y;
  }

  return {
    width: Math.round(x),
    height: Math.round(y),
  };
}

export class APIError extends Error {
  status: number;
  json: unknown;
  constructor(status: number, json = {}) {
    super();
    this.name = 'APIError';
    this.status = status;
    this.json = json;
  }
}

export function isValidHttpUrl(string: string): boolean {
  let url;

  try {
    url = new URL(string);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (error) {
    return false;
  }

  return url.protocol === 'http:' || url.protocol === 'https:';
}

export function omitWWWFromHostname(host: string): string {
  if (host.startsWith('www.')) {
    return host.substring(4);
  }
  return host;
}

export function isDeviceIos(): boolean {
  const userAgent = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(userAgent);
}

export function selectImageCopyURL(copyName = '', image: Image): string {
  const { copies } = image;
  if (copies) {
    const matches = copies.filter((copy) => copy.name === copyName);
    if (matches.length === 0) {
      return image.url;
    }
    return matches[0].url;
  }
  return '';
}

/**
 * Copy text to the clipboard. This function is cross-browser compatible.
 *
 * @deprecated
 */
export function copyToClipboard(text: string): boolean {
  const _window = window as unknown as Window & ClipboardEvent;
  if (_window.clipboardData && _window.clipboardData.setData) {
    // Internet Explorer-specific code path to prevent textarea being shown while dialog is visible.
    _window.clipboardData.setData('Text', text);
    return true;
  } else if (document.queryCommandSupported && document.queryCommandSupported('copy')) {
    const textarea = document.createElement('textarea');
    textarea.textContent = text;
    textarea.style.position = 'fixed'; // Prevent scrolling to bottom of page in Microsoft Edge.
    document.body.appendChild(textarea);
    textarea.select();
    try {
      return document.execCommand('copy'); // Security exception may be thrown by some browsers.
    } catch (ex) {
      console.warn('Copy to clipboard failed.', ex);
      return false;
    } finally {
      document.body.removeChild(textarea);
    }
  }
  return false;
}
