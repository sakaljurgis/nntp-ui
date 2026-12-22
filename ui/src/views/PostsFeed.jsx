import PropTypes from 'prop-types';
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router';
import { useHistory } from 'react-router-dom/cjs/react-router-dom.min';
import Feed from '../components/Feed';
import { MemorizedPostCard } from '../components/PostCard/PostCard';
import SelectBar from '../components/SelectBar';
import { useCanonicalTag } from '../hooks';
import { FeedItem, feedReloaded } from '../slices/feedsSlice';
import { fetchPosts } from '../api/posts';
import { communitiesById } from '../api/group';

const sortOptions = [
  { text: 'New threads', id: 'threads' },
  { text: 'New replies', id: 'replies' },
  // { text: 'Hot', id: 'hot' },
  // { text: 'Activity', id: 'activity' },
  // { text: 'New', id: 'latest' },
  // { text: 'Top Day', id: 'day' },
  // { text: 'Top Week', id: 'week' },
  // { text: 'Top Month', id: 'month' },
  // { text: 'Top Year', id: 'year' },
  // { text: 'Top All', id: 'all' },
];
const sortDefault = import.meta.env.VITE_DEFAULTFEEDSORT;
const baseURL = '/api/posts';
const maxSearchNameLength = 40;

const truncateText = (text, maxLength) => {
  if (text.length <= maxLength) return text;
  return `${text.substring(0, maxLength - 3)}...`;
};

export const homeReloaded = () => {
  const params = new URLSearchParams({ sort: sortDefault });
  return feedReloaded(`${baseURL}?${params}`);
};

function useFeedSort() {
  const location = useLocation();
  const history = useHistory();
  const sort = new URLSearchParams(location.search).get('sort') || sortDefault;

  const setSort = (newSort) => {
    history.replace(location.pathname + (newSort === sortDefault ? '' : `?sort=${newSort}`));
  };

  return [sort, setSort];
}

const PostsFeed = ({ communityId = null }) => {
  const dispatch = useDispatch();
  const history = useHistory();

  const location = useLocation();
  const [sort, setSort] = useFeedSort();

  const query = new URLSearchParams(location.search);
  const q = query.get('q');

  // The ordering of the urlparams here is important because the items are
  // stored by the url as the key.
  const urlParams = new URLSearchParams();
  urlParams.set('sort', sort);
  if (q) urlParams.set('q', q);
  if (communityId !== null) urlParams.set('communityId', communityId);
  const feedId = `${baseURL}?${urlParams.toString()}`; // api endpoint.

  useEffect(() => {
    // Going back shows the same posts as before, so that the place isn't lost.
    // Links load new ones.
    if (history.action !== 'POP') dispatch(feedReloaded(feedId));
  }, [location.key]);

  // Only called on button clicks (not history API changes)
  const handleSortChange = (value) => {
    setSort(value);
    dispatch(feedReloaded(feedId));
  };

  const layout = useSelector((state) => state.main.feedLayout);
  const compact = layout === 'compact';

  const handleRenderItem = (item, index) => {
    return <MemorizedPostCard initialPost={item.item} index={index} compact={compact} />;
  };

  const canonicalURL = () => {
    const sortValid = sortOptions.filter((option) => option.id === sort).length !== 0;
    if (!sortValid) return '';
    const url = window.location;
    const search = sort === sortDefault ? '' : `?sort=${sort}`;
    return url.origin + url.pathname + search;
  };
  useCanonicalTag(canonicalURL(), [location]);

  let name = 'Posts';
  // todo - do react way
  name = communitiesById.get(communityId)?.name || name;
  if (!communityId) {
    name = 'Home';
  }
  if (q) {
    const group = communityId ? ` in ${name}` : '';
    name = `Search for "${truncateText(q, maxSearchNameLength)}"${group}`;
  }

  const handleFetch = async (next) => {
    const params = new URLSearchParams(urlParams.toString());
    if (next) {
      params.set('next', next);
    }
    const res = await fetchPosts(params);
    const feedItems = (res.posts ?? []).map((post) => new FeedItem(post, 'post', post.publicId));
    return {
      items: feedItems,
      next: res.next,
    };
  };

  return (
    <div className="posts-feed">
      <SelectBar
        name={name}
        options={q ? [] : sortOptions}
        value={sort}
        onChange={handleSortChange}
      />
      <Feed
        // Without it, a feed doesn't load when the previous one is still loading
        key={feedId}
        feedId={feedId}
        compact={compact}
        onFetch={handleFetch}
        onRenderItem={handleRenderItem}
        noMoreItemsText={q ? 'No more results' : undefined}
        emptyItemsText={q ? 'Nothing found' : undefined}
      />
    </div>
  );
};

PostsFeed.propTypes = {
  communityId: PropTypes.string,
};

export default PostsFeed;
