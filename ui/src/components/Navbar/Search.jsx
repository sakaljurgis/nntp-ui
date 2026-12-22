import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';
import { onKeyEnter } from '../../helper';
import { ButtonSearch } from '../Button';
import { useHistory, useLocation } from 'react-router-dom';

const Search = ({ autoFocus = false, placeholder = 'Search' }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const history = useHistory();
  const location = useLocation();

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
    history.push(location.pathname + search);
  };

  return (
    <>
      <div className="input-search">
        <input
          autoFocus={autoFocus}
          ref={inputRef}
          type="text"
          placeholder={placeholder}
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
  placeholder: PropTypes.string,
};

export default Search;
