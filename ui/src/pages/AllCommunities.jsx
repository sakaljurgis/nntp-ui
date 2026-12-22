import clsx from 'clsx';
import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory } from 'react-router-dom';
import Button from '../components/Button';
import CommunityProPic from '../components/CommunityProPic';
import Dropdown from '../components/Dropdown';
import Feed from '../components/Feed';
import Input from '../components/Input';
import MarkdownBody from '../components/MarkdownBody';
import ShowMoreBox from '../components/ShowMoreBox';
import Sidebar from '../components/Sidebar';
import { FeedItem } from '../slices/feedsSlice';
import { allCommunitiesSearchQueryChanged, allCommunitiesSortChanged } from '../slices/mainSlice';
import { SVGClose, SVGSearch } from '../SVGs';
import { isInfiniteScrollingDisabled } from './Settings/devicePrefs';
import { getCommunities } from '../api/group';

const AllCommunities = () => {
  const dispatch = useDispatch();

  const user = useSelector((state) => state.main.user);
  const loggedIn = user !== null;

  const searchQuery = useSelector((state) => state.main.allCommunitiesSearchQuery);
  const [isSearching, setIsSearching] = useState(searchQuery !== '');
  const setSearchQuery = (query) => {
    dispatch(allCommunitiesSearchQueryChanged(query));
  };
  useEffect(() => {
    if (!isSearching) {
      setSearchQuery('');
    }
  }, [isSearching]);

  const sort = useSelector((state) => state.main.allCommunitiesSort);
  const setSort = (sort) => {
    dispatch(allCommunitiesSortChanged(sort));
  };

  const fetchCommunities = async (next) => {
    // const res = await mfetchjson(`/api/communities?sort=${sort}`);
    const res = await getCommunities(sort);
    const items = res.map((community) => new FeedItem(community, 'community', community.id));
    return {
      items: items,
      next: null,
    };
  };

  const handleRenderItem = (item, index) => {
    if (
      searchQuery !== '' &&
      !item.item.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
    ) {
      return null;
    }
    return <ListItem community={item.item} />;
  };

  const renderSearchBox = () => {
    return (
      <div className="communities-search">
        <Input
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          autoFocus
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setIsSearching(false);
            }
          }}
        />
      </div>
    );
  };

  const renderSortDropdown = () => {
    const sortOptions = {
      // new: 'Latest',
      size: 'Popular',
      name_asc: 'A-Z',
      name_dsc: 'Z-A',
    };
    return (
      <Dropdown target={<Button>{sortOptions[sort]}</Button>} aligned="right">
        <div className="dropdown-list">
          {Object.keys(sortOptions)
            .filter((key) => key !== sort)
            .map((key) => (
              <Button className="button-clear dropdown-item" onClick={() => setSort(key)} key={key}>
                {sortOptions[key]}
              </Button>
            ))}
        </div>
      </Dropdown>
    );
  };

  return (
    <div className="page-content page-comms wrap page-grid">
      <Sidebar />
      <main>
        <div className="page-comms-header card card-padding">
          <div className="left">{isSearching ? renderSearchBox() : <h1>All groups</h1>}</div>
          <div className="right">
            <Button
              className={clsx('comms-search-button', !isSearching && 'is-search-svg')}
              icon={isSearching ? <SVGClose /> : <SVGSearch />}
              onClick={() => setIsSearching((v) => !v)}
            />
            {!isSearching && renderSortDropdown()}
          </div>
        </div>
        <div className="comms-list">
          <Feed
            feedId={'all-communities-' + sort}
            onFetch={fetchCommunities}
            onRenderItem={handleRenderItem}
            infiniteScrollingDisabled={isInfiniteScrollingDisabled()}
            // noMoreItemsText="Nothing to show"
            noMoreItemsText="End of list"
          />
        </div>
      </main>
    </div>
  );
};

AllCommunities.propTypes = {};

export default AllCommunities;

const ListItem = React.memo(function ListItem({ community }) {
  const to = `/${community.name}`;

  const history = useHistory();
  const ref = useRef();

  const handleClick = (e) => {
    if (e.target.tagName !== 'BUTTON') {
      history.push(to);
    }
  };

  return (
    <div
      ref={ref}
      className="comms-list-item card"
      onClick={handleClick}
      style={{ minHeight: '100px' }}
    >
      <div className="comms-list-item-left">
        <CommunityProPic
          className="is-no-hover"
          name={community.name}
          proPic={community.proPic}
          size="large"
        />
      </div>
      <div className="comms-list-item-right">
        <div className="comms-list-item-name">
          <a
            href={to}
            className="link-reset comms-list-item-name-name"
            onClick={(e) => e.preventDefault()}
          >
            {community.name}
          </a>
          {/*<JoinButton className="comms-list-item-join" community={community} />*/}
        </div>
        {/*<div className="comms-list-item-count">{`${community.noMembers} members`}</div>*/}
        <div className="comms-list-item-count">{`${community.noMessages} messages approx`}</div>
        <div className="comms-list-item-about">
          <ShowMoreBox maxHeight="120px">
            <MarkdownBody>{community.about}</MarkdownBody>
          </ShowMoreBox>
        </div>
      </div>
    </div>
  );
});
