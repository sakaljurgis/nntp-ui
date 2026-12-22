import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useDispatch, useSelector } from 'react-redux';
import { Route, Switch, useHistory, useLocation } from 'react-router-dom';
import AppUpdate from './AppUpdate';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Snacks from './components/Snacks';
import Elements from './Elements';
import { useCanonicalTag, useLoading, useWindowWidth } from './hooks';
import About from './pages/About';
import AllCommunities from './pages/AllCommunities';
import AppLoading from './pages/AppLoading';
import Community from './pages/Community';
import Guidelines from './pages/Guidelines';
import Home from './pages/Home';
import MarkdownGuide from './pages/MarkdownGuide';
import ModeratorGuidelines from './pages/ModeratorGuidelines';
import NotFound from './pages/NotFound';
import Offline from './pages/Offline';
import Post from './pages/Post';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Terms from './pages/Terms';
import { snackAlert, toggleSidebarOpen } from './slices/mainSlice';
import { loadGroups } from './api/load-groups';

// Value taken from _mixins.scss file.
const tabletBreakpoint = 1170;

// Global data, use sparingly.
if (!window.appData) window.appData = {};
window.appData.historyLength = 0;

const App = () => {
  const dispatch = useDispatch();

  // Note that window.navigator.onLine cannot always be trusted. It's false
  // value can be trusted, but it's true value cannot be.
  const [isOnline, setIsOnline] = useState(window.navigator.onLine);
  useEffect(() => {
    const listner = () => {
      const online = window.navigator.onLine;
      if (online) {
        setTimeout(() => setIsOnline(online), 2000);
      } else {
        setIsOnline(online);
      }
    };
    window.addEventListener('online', listner);
    window.addEventListener('offline', listner);
    return () => {
      window.removeEventListener('online', listner);
      window.removeEventListener('offline', listner);
    };
  }, []);

  const [loading, setLoading] = useLoading();
  useEffect(() => {
    if (!isOnline) return;
    (async function () {
      try {
        await dispatch(loadGroups());
      } catch (err) {
        console.error(err);
        dispatch(snackAlert('Something went wrong.'));
      }
      setLoading('loaded');
    })();
  }, [isOnline]);

  const width = useWindowWidth();
  const sidebarOpen = useSelector((state) => state.main.sidebarOpen);
  const overlayRef = useCallback((node) => {
    if (node !== null) {
      setTimeout(() => {
        node.style.opacity = 1;
      }, 0);
    }
  }, []);
  useEffect(() => {
    if (sidebarOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [sidebarOpen]);

  const titleTemplate = `%s - ${import.meta.env.VITE_SITENAME}`;

  // Offline page is only rendered if the user goes to a new page while the
  // internet connectivity is lost.
  const [showOfflinePage, setShowOfflinePage] = useState(!window.navigator.onLine);
  const location = useLocation();
  useEffect(() => {
    setShowOfflinePage(!window.navigator.onLine);
  }, [location]);
  useEffect(() => {
    if (isOnline) setShowOfflinePage(false);
  }, [isOnline]);

  if (!isOnline && showOfflinePage) {
    return <Offline />;
  }

  if (loading === 'initial') {
    return null;
  } else if (loading === 'loading') {
    return <AppLoading />;
  }

  return (
    <>
      <Helmet defaultTitle={import.meta.env.VITE_SITENAME} titleTemplate={titleTemplate}>
        <meta property="og:site_name" content={import.meta.env.VITE_SITENAME} />
      </Helmet>
      <ScrollToTop />
      <CanonicalTag />
      <Navbar />
      <AppUpdate />
      {width <= tabletBreakpoint && <Sidebar isMobile />}
      {sidebarOpen && (
        <div
          className="body-overlay"
          onClick={() => dispatch(toggleSidebarOpen())}
          ref={overlayRef}
        ></div>
      )}
      <AppSwitch />
      <Snacks />
    </>
  );
};

export default App;

const AppSwitch = () => {
  return (
    <>
      <Switch>
        {import.meta.env.MODE !== 'production' && <Route path="/elements" component={Elements} />}
        <Route exact path="/">
          <Home />
        </Route>
        <Route exact path="/groups">
          <AllCommunities />
        </Route>
        <Route exact path="/about">
          <About />
        </Route>
        <Route exact path="/guidelines">
          <Guidelines />
        </Route>
        <Route exact path="/moderator-guidelines">
          <ModeratorGuidelines />
        </Route>
        <Route exact path="/terms">
          <Terms />
        </Route>
        <Route exact path="/privacy-policy">
          <PrivacyPolicy />
        </Route>
        <Route exact path="/markdown_guide">
          <MarkdownGuide />
        </Route>
        <Route exact path="/:name">
          <Community />
        </Route>
        <Route exact path={['/:name/post/:id', '/:name/post/:id/:commentId']}>
          <Post />
        </Route>
        <Route path="*">
          <NotFound />
        </Route>
      </Switch>
    </>
  );
};

/*
 * Scroll to top when moving between pages unless
 * the user is using back and forward buttons of the
 * browser.
 *
 */
const ScrollToTop = () => {
  const location = useLocation();
  const history = useHistory();

  useEffect(() => {
    if (history.action !== 'POP') window.scrollTo(0, 0);
    window.appData.historyLength++;
  }, [location.pathname]);

  return null;
};

const CanonicalTag = () => {
  const location = useLocation();
  useCanonicalTag(window.location.origin + window.location.pathname, [location]);
  return null;
};
