import { useEffect, useInsertionEffect, useRef, useState } from 'react';

export function useWindowSize() {
  const getSize = () => {
    return {
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
    };
  };
  const [size, setSize] = useState(getSize());
  useEffect(() => {
    const listner = () => setSize(getSize());
    window.addEventListener('resize', listner);
    return () => window.removeEventListener('resize', listner);
  }, []);

  return size;
}

export function useWindowWidth() {
  return useWindowSize().width;
}

export const mobileBreakpointWidth = 768;

export function useIsMobile(breakpoint = mobileBreakpointWidth) {
  return useWindowWidth() <= breakpoint;
}

export type LoadingState = 'initial' | 'loading' | 'loaded' | 'error';

export function useLoading(
  initialState: LoadingState = 'initial',
  timeout = 80
): [LoadingState, (loading: LoadingState) => void] {
  const [loading, setLoading] = useState<LoadingState>(initialState);
  useEffect(() => {
    if (loading === initialState) {
      const timer = window.setTimeout(() => {
        setLoading((loading) => {
          if (loading === initialState) return 'loading';
          return loading;
        });
      }, timeout);
      return () => {
        window.clearTimeout(timer);
      };
    }
  }, [loading, initialState, timeout]);

  return [loading, setLoading];
}

function removeCanonicalTag() {
  const metaTags = Array.from(document.head.querySelectorAll('meta'));
  for (let i = 0; i < metaTags.length; i++) {
    if (metaTags[i].getAttribute('rel') === 'canonical') {
      metaTags[i].remove();
      return true;
    }
  }
  return false;
}

export function useCanonicalTag(href: string, deps?: React.DependencyList) {
  useEffect(() => {
    removeCanonicalTag();
    if (href) {
      const tag = document.createElement('meta');
      tag.setAttribute('rel', 'canonical');
      tag.setAttribute('href', href);
      document.head.append(tag);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    return () => {
      removeCanonicalTag();
    };
  }, []);
}

export function useRemoveCanonicalTag(deps?: React.DependencyList) {
  useEffect(() => {
    removeCanonicalTag();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function useImageLoaded(imgSrc: string) {
  const [loaded, setLoaded] = useState(true);
  const timer = useRef<number | null>(null);
  useInsertionEffect(() => {
    setLoaded(true);
    timer.current = window.setTimeout(() => {
      setLoaded(false);
    }, 10);
    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }
    };
  }, [imgSrc]);
  const handleLoad = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
    }
    setLoaded(true);
  };
  return [loaded, handleLoad];
}

function changeMetaColorTheme() {
  Array.from(document.head.querySelectorAll('meta[name="theme-color"]')).forEach((item) =>
    item.remove()
  );
  const meta = document.createElement('meta');
  meta.setAttribute('name', 'theme-color');
  meta.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--color-bg'));
  document.head.appendChild(meta);
}

// Use this hook only in one place for the moment. Otherwise, there's going to
// be bugs.
export function useTheme() {
  const getUserColorSchemePreference = () => {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  };
  const getLocalStorageTheme = () => {
    const t = localStorage.getItem('theme');
    if (t === 'light' || t === 'dark') {
      return t;
    }
    return getUserColorSchemePreference();
  };
  const [theme, setTheme] = useState(getLocalStorageTheme()); // always either 'light' or 'dark'
  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.remove('theme-dark');
    } else {
      document.documentElement.classList.add('theme-dark');
    }
    if (theme === getUserColorSchemePreference()) {
      // No persistence is necessary if theme matches OS/browser preferences
      localStorage.removeItem('theme');
    } else {
      localStorage.setItem('theme', theme);
    }
    changeMetaColorTheme();
  }, [theme]);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const listner = () => {
      setTheme(getLocalStorageTheme());
    };
    mediaQuery.addEventListener('change', listner);
    return () => {
      mediaQuery.removeEventListener('change', listner);
    };
  }, []);
  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');
  return { theme, setTheme, toggleTheme };
}
