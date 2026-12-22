import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory, useLocation, useParams } from 'react-router-dom';
import PageLoading from '../../components/PageLoading';
import Sidebar from '../../components/Sidebar';
import { APIError } from '../../helper';
import { communityAdded, selectCommunity } from '../../slices/communitiesSlice';
import { snackAlertError } from '../../slices/mainSlice';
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

  if (loading) {
    if (error === 'notfound') {
      return <NotFound />;
    }
    return <PageLoading />;
  }

  return (
    <div className="page-content page-community wrap page-grid">
      <Helmet>
        <title>{`${community.name}`}</title>
      </Helmet>
      <Sidebar />
      <main className="comm-content">
        <div className="comm-posts">
          <PostsFeed communityId={community.id} />
        </div>
      </main>
    </div>
  );
};

export default Community;
