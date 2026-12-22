import { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory, useParams } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
import { omitWWWFromHostname, stringCount } from '../../helper';
import { useIsMobile } from '../../hooks';
import { snackAlertError } from '../../slices/mainSlice';
import PageNotLoaded from '../PageNotLoaded';
import CommentSection from './CommentSection';
import PostShareButton from './PostShareButton';
// import CommentsSortButton from './CommentsSortButton';
import { useLocation } from 'react-router-dom';
import { getEmbedComponent } from '../../components/PostCard';
import LinkImage from '../../components/PostCard/LinkImage';
import PostCardHeadingDetails from '../../components/PostCard/PostCardHeadingDetails';
import PostImageGallery from '../../components/PostImageGallery';
import Spinner from '../../components/Spinner';
import { ExternalLink, LinkOrDiv } from '../../components/Utils';
import { commentsAdded } from '../../slices/commentsSlice';
import { communityAdded } from '../../slices/communitiesSlice';
import { postAdded } from '../../slices/postsSlice';
import { SVGExternalLink } from '../../SVGs';
import PostImage from './PostImage';
import { fetchPost } from '../../api/post';
import Attachments from '../../components/Attachments';
import MessageBody from '../../components/MessageBody';
import { getReadThread, markThreadRead } from '../../readThreads';
import { allComments } from '../../slices/commentsTree';
import NewRepliesButton from './NewRepliesButton';

const Post = () => {
  const { id, commentId, communityName } = useParams(); // id is post.publicId

  const dispatch = useDispatch();
  const history = useHistory();

  const location = useLocation();

  const post = useSelector((state) => state.posts.items[id]);
  const comments = useSelector((state) => state.comments.items[id]);
  const community = useSelector((state) => {
    if (post) {
      return state.communities.items[post.communityName];
    }
    return state.communities.items[communityName];
  });

  const [postLoading, setPostLoading] = useState(post ? 'loaded' : 'loading');
  const shouldCommentsLoad = () => {
    if (!(comments && post)) return true;
    const isPop = history.action === 'POP';
    if (post.fetchedAt > comments.fetchedAt) return !isPop;
    return false;
  };
  const [commentsLoading, setCommentsLoading] = useState(
    shouldCommentsLoad() ? 'loading' : 'loaded'
  );
  useEffect(() => {
    if (post && !shouldCommentsLoad() && community) {
      return;
    }
    const fetchCommunity = !community;
    (async function () {
      try {
        const res = await fetchPost(id, fetchCommunity);
        const rpost = await res.json();
        if (res.ok) {
          dispatch(postAdded(rpost));
          setPostLoading('loaded');
          dispatch(commentsAdded(id, rpost.comments, rpost.commentsNext));
          setCommentsLoading('loaded');
          if (fetchCommunity) dispatch(communityAdded(rpost.community));
        } else {
          setPostLoading(res.status === 404 ? 'notfound' : 'failed');
        }
      } catch (error) {
        dispatch(snackAlertError(error));
        setPostLoading('failed');
      }
    })();
    return () => {
      dispatch({ type: 'post/cleared' });
    };
  }, [id, location]);

  useEffect(() => {
    if (community && post) {
      const seps = location.pathname.split('/');
      if (seps.length > 0 && seps[1] !== community.name) {
        seps[1] = community.name;
        let newPathname = '';
        seps.forEach((sep) => (newPathname += `${sep}/`));
        newPathname = newPathname.substring(0, newPathname.length - 1);
        history.replace(`${newPathname}${location.search}${location.hash}`);
      }
    }
  }, [location, community, post]);

  const isLoaded = commentsLoading === 'loaded' && Boolean(post);
  const replies = useMemo(
    () => (isLoaded && comments ? allComments(comments.comments) : []),
    [isLoaded, comments]
  );
  // Stays the same during the visit, so that new replies don't stop being new.
  const newSince = useMemo(
    () => (isLoaded ? getReadThread(id)?.newest : undefined),
    [id, isLoaded]
  );
  const newReplies = newSince ? replies.filter((reply) => reply.receivedAt > newSince).length : 0;
  useEffect(() => {
    if (!isLoaded || !comments) return;
    const newest = replies.reduce(
      (latest, { receivedAt }) => (receivedAt > latest ? receivedAt : latest),
      post.receivedAt ?? ''
    );
    if (newest) markThreadRead(id, Math.max(replies.length, post.noComments), newest);
  }, [id, isLoaded, replies]);

  const isMobile = useIsMobile();

  if (postLoading !== 'loaded' || !post) {
    return <PageNotLoaded loading={postLoading} />;
  }

  const hasImage = false;
  const showLink = post.type === 'link';

  const { isEmbed, render: Embed, url: embedURL } = getEmbedComponent(post.link);

  const showImage = post.type === 'image' && post.image;

  return (
    <div className="page-content page-post wrap">
      <Helmet>
        <title>{post.title}</title>
        {commentId && <meta name="robots" content="noindex" />}
      </Helmet>
      <Sidebar />
      <main className="left">
        <div className="post post-card">
          <article className="card post-card-card">
            <div className="post-card-heading">
              <PostCardHeadingDetails post={post} showAuthorProPic />
            </div>
            <div className="post-card-body">
              <header className="post-card-title">
                <LinkOrDiv
                  className={'post-card-title-text' + (showLink ? ' is-link' : '')}
                  isLink={showLink}
                  href={showLink ? post.link.url : ''}
                  target="_blank"
                  rel="noreferrer nofollow"
                >
                  <h1 className="post-card-title-main">{post.title}</h1>
                  {showLink && (
                    <div className="post-card-link-domain">
                      <span>{omitWWWFromHostname(post.link.hostname)}</span>
                      <svg
                        fill="currentColor"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 16 16"
                        width="16px"
                        height="16px"
                      >
                        <path d="M 9 2 L 9 3 L 12.292969 3 L 6.023438 9.273438 L 6.726563 9.976563 L 13 3.707031 L 13 7 L 14 7 L 14 2 Z M 4 4 C 2.894531 4 2 4.894531 2 6 L 2 12 C 2 13.105469 2.894531 14 4 14 L 10 14 C 11.105469 14 12 13.105469 12 12 L 12 7 L 11 8 L 11 12 C 11 12.550781 10.550781 13 10 13 L 4 13 C 3.449219 13 3 12.550781 3 12 L 3 6 C 3 5.449219 3.449219 5 4 5 L 8 5 L 9 4 Z" />
                      </svg>
                    </div>
                  )}
                </LinkOrDiv>
                {showLink && !isEmbed && post.link.image && (
                  <ExternalLink className="post-card-link-image" href={post.link.url}>
                    <LinkImage image={post.link.image} />
                    <SVGExternalLink />
                  </ExternalLink>
                )}
              </header>
              {post.type === 'text' && (
                <div className="post-card-text">
                  <MessageBody key={post.id} message={post} />
                </div>
              )}
              {/*import.meta.env.MODE !== 'production' && (
                <img
                  src="https://source.unsplash.com/featured?people,nature"
                  alt=""
                  className="post-image"
                />
              )*/}
              {showImage && post.images.length === 1 && <PostImage post={post} />}
              {/*{showImage && post.images.length > 1 && (*/}
              {post.images.length > 0 && (
                <PostImageGallery post={post} isMobile={isMobile} keyboardControlsOn />
              )}
              <Attachments attachments={post.attachments} />
              {isEmbed && <Embed url={embedURL} />}
            </div>
            <div className={'post-card-bottom' + (!hasImage ? ' has-no-img' : '')}>
              <div className="left">
                <PostShareButton post={post} />
              </div>
            </div>
            <div className="post-comments">
              <div className="post-comments-title">
                <div className="post-comments-count">
                  {stringCount(post.noComments, false, 'reply', 'replies')}
                </div>
              </div>
              {commentsLoading === 'loaded' && post && community ? (
                <>
                  <CommentSection
                    post={post}
                    community={community}
                    focusId={commentId}
                    newSince={newSince}
                    isMobile={isMobile}
                  />
                  {post.noComments === 0 && (
                    <div className="post-comments-none is-no-m">No replies yet.</div>
                  )}
                </>
              ) : (
                <div className="post-comments-loading flex flex-center">
                  <Spinner />
                </div>
              )}
            </div>
          </article>
        </div>
      </main>
      {newReplies > 0 && <NewRepliesButton key={id} count={newReplies} />}
    </div>
  );
};

export default Post;
