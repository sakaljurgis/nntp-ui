import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory, useLocation, useParams } from 'react-router-dom';
import Link from '../../components/Link';
import PageLoading from '../../components/PageLoading';
import Sidebar from '../../components/Sidebar';
import { APIError, copyToClipboard } from '../../helper';
import { useIsMobile, useMuteCommunity } from '../../hooks';
import { communityAdded, selectCommunity } from '../../slices/communitiesSlice';
import { snackAlert, snackAlertError } from '../../slices/mainSlice';
import PostsFeed from '../../views/PostsFeed';
import NotFound from '../NotFound';
import { fetchCommunity } from '../../api/group';

const Community = () => {
  const { name } = useParams();

  const history = useHistory();
  const location = useLocation();
  const dispatch = useDispatch();

  const community = useSelector(selectCommunity(name));
  const loading = !community;
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!loading) return;
    setError(null);
    (async () => {
      try {
        // const res = await mfetch(`/api/communities/${name}?byName=true`);
        const res = await fetchCommunity(name);
        if (!res.ok) {
          if (res.status === 404) {
            setError('notfound');
            return;
          }
          throw new APIError(res.status, await res.json());
        }

        const rcomm = await res.json();
        dispatch(communityAdded(rcomm));

        const pathname = `/${rcomm.name}`;
        if (location.pathname !== pathname) {
          history.replace(`${pathname}${location.search}${location.hash}`);
        }
      } catch (error) {
        setError(error.toString());
        dispatch(snackAlertError(error));
      }
    })();
  }, [name, loading, location]);

  const user = useSelector((state) => state.main.user);
  const loggedIn = user !== null;

  const isMobile = useIsMobile();
  const renderCommunityShareButton = () => {
    const useNavigatorShare = isMobile && Boolean(window.navigator.share);
    const handleClick = async () => {
      const url = `${window.location.origin}/${community.name}`;
      if (useNavigatorShare) {
        await navigator.share({
          title: community.name,
          url,
        });
      } else {
        let text = 'Failed to copy link to clipboard.';
        if (copyToClipboard(url)) {
          text = 'Link copied to clipboard.';
        }
        dispatch(snackAlert(text, 'pl_copied'));
      }
    };
    return (
      <button className="button-clear dropdown-item" onClick={handleClick}>
        {useNavigatorShare ? 'Share' : 'Copy URL'}
      </button>
    );
  };

  const { toggleMute: toggleCommunityMute, displayText: muteDisplayText } = useMuteCommunity(
    community ? { communityId: community.id, communityName: community.name } : {}
  );

  if (loading) {
    if (error === 'notfound') {
      return <NotFound />;
    }
    return <PageLoading />;
  }

  const renderActionButtons = () => {
    return (
      <>
        <Link to={`/new?community=${community.name}`} className={'button button-main'}>
          Create post
        </Link>
      </>
    );
  };

  return (
    <div className="page-content page-community wrap page-grid">
      <Helmet>
        <title>{`${community.name}`}</title>
      </Helmet>
      <Sidebar />
      <main className="comm-content">
        {loggedIn && <div className="comm-action-buttons-m">{renderActionButtons()}</div>}
        <div className="comm-posts">
          <PostsFeed communityId={community.id} />
        </div>
      </main>
    </div>
  );
};

export default Community;
