import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { onKeyEnter } from '../../helper';
import { ButtonSearch } from '../Button';
import { useHistory, useLocation } from 'react-router-dom';

/** Searches in the group on the page of a group, and everywhere on other pages */
const Search = ({ autoFocus = false, onSearch }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const history = useHistory();
  const location = useLocation();
  const groups = useSelector((state) => state.main.sidebarCommunities);
  const group = groups.find(({ name }) => location.pathname === `/${name}`);

  const inputRef = useRef(null);
  useEffect(() => {
    const onKeyDown = (e) => {
      const active = document.activeElement;
      if (active.nodeName === 'BODY' && e.key === '/') {
        inputRef.current.focus();
        e.preventDefault();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('q') || '';
    setSearchQuery(q);
  }, [location.search]);

  const handleSearch = () => {
    const q = searchQuery.trim();
    const search = q ? `?${new URLSearchParams({ q })}` : '';
    history.push((group ? location.pathname : '/') + search);
    if (onSearch) onSearch();
  };

  return (
    <>
      <div className="input-search">
        <input
          autoFocus={autoFocus}
          ref={inputRef}
          type="text"
          placeholder={group ? `Search in ${group.name}` : 'Search'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => onKeyEnter(e, handleSearch)}
          onSubmit={handleSearch}
        />
        <ButtonSearch onClick={handleSearch} />
      </div>
    </>
  );
};

Search.propTypes = {
  autoFocus: PropTypes.bool,
  onSearch: PropTypes.func,
};

export default Search;
