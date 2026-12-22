import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import Link from '../../components/Link';
import { useTheme } from '../../hooks';
import { toggleSidebarOpen } from '../../slices/mainSlice';
import { homeReloaded } from '../../views/PostsFeed';
import { SVGMoon, SVGSun } from '../../SVGs';
import Button, { ButtonHamburger } from '../Button';
import Search from './Search';

const Navbar = () => {
  const dispatch = useDispatch();

  const handleLogoClick = () => {
    dispatch(homeReloaded());
    setTimeout(() => window.scrollTo(0, 0), 10);
  };

  const handleHamburgerClick = () => {
    dispatch(toggleSidebarOpen());
  };

  const location = useLocation();

  // Only enable background blur when scrolled down.
  const supportsBlur = () => window.CSS && window.CSS.supports('backdrop-filter', 'blur(10px)');
  const [blur, setBlur] = useState(supportsBlur() && window.scrollY > 50);
  const blurRef = useRef(blur);
  const navbarRef = useRef();
  useEffect(() => {
    if (supportsBlur()) {
      const listner = () => {
        if (window.scrollY > 50) {
          if (blurRef.current !== true) {
            blurRef.current = true;
            setBlur(true);
          }
        } else {
          if (blurRef.current !== false) {
            blurRef.current = false;
            setBlur(false);
          }
        }
      };
      window.addEventListener('scroll', listner, { passive: true });
      return () => window.removeEventListener('scroll', listner);
    }
  }, []);

  const { theme, toggleTheme } = useTheme();
  const themeLabel = theme === 'dark' ? 'Light mode' : 'Dark mode';

  const groups = useSelector((state) => state.main.sidebarCommunities);
  const isGroupPage = groups.some(({ name }) => location.pathname === `/${name}`);

  return (
    <header className={'navbar' + (blur ? ' is-blured' : '')} ref={navbarRef}>
      <div className="wrap">
        <div className="left">
          <div className="hamburger-m">
            <ButtonHamburger onClick={handleHamburgerClick} />
          </div>
          <Link
            to="/"
            className="navbar-logo"
            style={{ fontSize: '1.65rem' }}
            onClick={handleLogoClick}
          >
            {import.meta.env.VITE_SITENAME}
          </Link>
          {(location.pathname === '/' || isGroupPage) && <Search />}
        </div>
        <div className="right">
          {import.meta.env.MODE !== 'production' && (
            <Link className="is-no-m" to="/elements">
              Elements
            </Link>
          )}
          <Button
            className="theme-button"
            icon={theme === 'dark' ? <SVGSun /> : <SVGMoon />}
            onClick={toggleTheme}
            title={themeLabel}
            aria-label={themeLabel}
          />
        </div>
      </div>
    </header>
  );
};

export default Navbar;
