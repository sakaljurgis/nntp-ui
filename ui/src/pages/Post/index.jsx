import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory, useParams } from 'react-router-dom';
import PostVotes from '../../components/PostCard/PostVotes';
import Sidebar from '../../components/Sidebar';
import { mfetchjson, omitWWWFromHostname, stringCount, userGroupSingular } from '../../helper';
import { useIsMobile } from '../../hooks';
import { saveToListModalOpened, snackAlertError } from '../../slices/mainSlice';
import PageNotLoaded from '../PageNotLoaded';
import CommentSection from './CommentSection';
import PostDeleteModal, { PostContentDeleteModal } from './PostDeleteModal';
import PostShareButton from './PostShareButton';
// import CommentsSortButton from './CommentsSortButton';
import { useLocation } from 'react-router-dom';
import { getEmbedComponent } from '../../components/PostCard';
import LinkImage from '../../components/PostCard/LinkImage';
import PostCardHeadingDetails from '../../components/PostCard/PostCardHeadingDetails';
import PostImageGallery from '../../components/PostImageGallery';
import Spinner from '../../components/Spinner';
import { ExternalLink, LinkOrDiv } from '../../components/Utils';
import { commentsAdded, newCommentAdded } from '../../slices/commentsSlice';
import { communityAdded } from '../../slices/communitiesSlice';
import { postAdded } from '../../slices/postsSlice';
import { SVGExternalLink } from '../../SVGs';
import PostImage from './PostImage';
import { fetchPost } from '../../api/post';
import Attachments from '../../components/Attachments';
import MessageBody from '../../components/MessageBody';

const Post = () => {
  const { id, commentId, communityName } = useParams(); // id is post.publicId

  const dispatch = useDispatch();
  const history = useHistory();

  const location = useLocation();
  const fromNotifications = Boolean(location.state ? location.state.fromNotifications : false);

  const user = useSelector(
    (state) => state.main.user,
    () => true
  ); // select only once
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
    if (fromNotifications) return !isPop;
    if (post.fetchedAt > comments.fetchedAt) return !isPop;
    return false;
  };
  const [commentsLoading, setCommentsLoading] = useState(
    shouldCommentsLoad() ? 'loading' : 'loaded'
  );
  const [communityLoading, setCommunityLoading] = useState(community ? 'loaded' : 'loading');
  useEffect(() => {
    if (post && !shouldCommentsLoad() && community && !fromNotifications) {
      return;
    }
    const fetchCommunity = !community;
    (async function () {
      try {
        // const res = await mfetch(`/api/posts/${id}?fetchCommunity=${fetchCommunity}`);
        const res = await fetchPost(id, fetchCommunity);
        const rpost = await res.json();
        if (res.ok) {
          dispatch(postAdded(rpost));
          setPostLoading('loaded');
          dispatch(commentsAdded(id, rpost.comments, rpost.commentsNext));
          setCommentsLoading('loaded');
          if (fetchCommunity) dispatch(communityAdded(rpost.community));
          setCommunityLoading('loaded');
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

  const handleAddCommentSuccess = (comment) => {
    dispatch(newCommentAdded(post.publicId, comment));
  };

  const [deleteAs, setDeleteAs] = useState('normal');
  const [deleteModalOpen, _setDeleteModalOpen] = useState(false);
  const [canDeletePostContent, setCanDeletePostContent] = useState(false);
  const setDeleteModalOpen = (open, deleteAs = 'normal') => {
    setCanDeletePostContent(Boolean(deleteAs === 'normal'));
    if (open) {
      setDeleteAs(deleteAs);
    } else {
      setDeleteAs('normal');
    }
    _setDeleteModalOpen(open);
  };
  const handleDelete = async (deleteContent = false) => {
    try {
      await mfetchjson(
        `/api/posts/${post.publicId}?deleteAs=${deleteAs}&deleteContent=${deleteContent}`,
        { method: 'DELETE' }
      );
      setDeleteModalOpen(false);
      window.location.reload();
    } catch (error) {
      dispatch(snackAlertError(error));
    }
  };

  const [deleteContentModalOpen, _setDeleteContentModalOpen] = useState(false);
  const setDeleteContentModalOpen = (open, deleteAs = 'normal') => {
    if (open) {
      setDeleteAs(deleteAs);
    } else {
      setDeleteAs('normal');
    }
    _setDeleteContentModalOpen(open);
  };
  const handleContentDelete = () => handleDelete(true);

  const isMobile = useIsMobile();
  const loggedIn = user !== null;

  if (postLoading !== 'loaded' || !post) {
    return <PageNotLoaded loading={postLoading} />;
  }

  const hasImage = false;
  const postOwner = user && user.id === post.userId;
  const votesCount = post.upvotes + post.downvotes;
  const upvotedPercent = votesCount > 0 ? Math.ceil((post.upvotes / votesCount) * 100) : 0;
  const showLink = !post.deletedContent && post.type === 'link';

  const disableEmbeds = user && user.embedsOff;
  const { isEmbed: _isEmbed, render: Embed, url: embedURL } = getEmbedComponent(post.link);
  const isEmbed = !disableEmbeds && _isEmbed;

  const showImage = !post.deletedContent && post.type === 'image' && post.image;

  const canVote = true;
  const canComment = true;

  const getDeletedBannerText = (post) => {
    if (post.deletedContent) {
      if (post.deletedAs === post.deletedContentAs) {
        return `This post and its ${
          post.type === 'image' ? 'image(s)' : post.type
        } have been removed by ${userGroupSingular(post.deletedAs, true)}.`;
      } else {
        return `This post has been removed by ${userGroupSingular(post.deletedAs, true)} and its ${
          post.type
        } has been removed
        by ${userGroupSingular(post.deletedContentAs, true)}.`;
      }
    }
    return `This post has been removed by ${userGroupSingular(post.deletedAs, true)}.`;
  };

  const deletePostContentButtonText = `Delete ${
    post.type === 'image' ? (post.images.length > 1 ? 'images' : 'image') : post.type
  }`;

  return (
    <div className="page-content page-post wrap">
      <Helmet>
        <title>{post.title}</title>
        {commentId && <meta name="robots" content="noindex" />}
      </Helmet>
      <Sidebar />
      <main className="left">
        <div className="post post-card">
          <PostVotes post={post} sticky disabled={!canVote} />
          <PostDeleteModal
            postType={post.type}
            open={deleteModalOpen}
            onClose={() => setDeleteModalOpen(false)}
            onDelete={handleDelete}
            canDeleteContent={canDeletePostContent}
          />
          <PostContentDeleteModal
            post={post}
            open={deleteContentModalOpen}
            onClose={() => setDeleteContentModalOpen(false)}
            onDelete={handleContentDelete}
          />
          <article className="card post-card-card">
            <div className="post-card-heading">
              <PostCardHeadingDetails
                post={post}
                showEdited
                showAuthorProPic={user ? !user.hideUserProfilePictures : true}
              />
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
              {post.deleted && (
                <div className="post-card-banners">
                  {post.deleted && (
                    <div
                      className="post-card-banner is-deleted"
                      style={{ color: 'var(--color-red)' }}
                    >
                      {getDeletedBannerText(post)}
                    </div>
                  )}
                </div>
              )}
            </div>
            {/*<div className="post-card-bottom is-m">*/}
            {/*  <div className="left">*/}
            {/*    <PostVotes post={post} mobile disabled={!canVote} />*/}
            {/*  </div>*/}
            {/*  <div className="right">*/}
            {/*    {votesCount > 0 && (*/}
            {/*      <div className="post-card-vote-percent">{upvotedPercent}% Upvoted</div>*/}
            {/*    )}*/}
            {/*  </div>*/}
            {/*</div>*/}
            <div className={'post-card-bottom' + (!hasImage ? ' has-no-img' : '')}>
              <div className="left">
                <PostShareButton post={post} />
                {loggedIn && (
                  <button
                    className="button-text"
                    onClick={() => dispatch(saveToListModalOpened(post.id, 'post'))}
                  >
                    Save
                  </button>
                )}
                {postOwner && (
                  <button
                    className="button-text"
                    onClick={() =>
                      history.push(`/new?edit=${post.publicId}`, { fromPostPage: true })
                    }
                  >
                    Edit
                  </button>
                )}
                {postOwner && !post.deleted && (
                  <button className="button-red" onClick={() => setDeleteModalOpen(true)}>
                    Delete
                  </button>
                )}
                {postOwner && post.deleted && !post.deletedContent && post.type !== 'text' && (
                  <button className="button-red" onClick={() => setDeleteContentModalOpen(true)}>
                    {deletePostContentButtonText}
                  </button>
                )}
              </div>
              {/*<div className="right">*/}
              {/*  <PostVotesBar up={post.upvotes} down={post.downvotes} />*/}
              {/*</div>*/}
            </div>
            <div className="post-comments">
              <div className="post-comments-title">
                <div className="post-comments-count">
                  {stringCount(post.noComments, false, 'reply', 'replies')}
                </div>
              </div>
              {/* <CommentsSortButton /> */}
              {/*<AddComment*/}
              {/*  isMod={isMod}*/}
              {/*  post={post}*/}
              {/*  onSuccess={handleAddCommentSuccess}*/}
              {/*  main*/}
              {/*  loggedIn={loggedIn}*/}
              {/*  disabled={!canComment}*/}
              {/*/>*/}
              {commentsLoading === 'loaded' && post && community ? (
                <>
                  <CommentSection
                    post={post}
                    community={community}
                    user={user}
                    focusId={commentId}
                    isMobile={isMobile}
                    canVote={canVote}
                    canComment={canComment}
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
      {/*<aside className="right">*/}
      {/*  <div className="post-right-content is-sticky">*/}
      {/*    {communityLoading === 'loaded' && community ? (*/}
      {/*      <CommunityCard community={community} />*/}
      {/*    ) : (*/}
      {/*      <CommunitySkeleton />*/}
      {/*    )}*/}
      {/*    <MiniFooter />*/}
      {/*  </div>*/}
      {/*</aside>*/}
    </div>
  );
};

export default Post;

const CommunitySkeleton = () => (
  <div className="skeleton community-skeleton">
    <div className="ck-head">
      <div className="skeleton-circle"></div>
      <div className="flex-column">
        <div
          className="skeleton-bar"
          style={{ height: '1.8rem', width: '80%', marginBottom: '1rem' }}
        ></div>
        <div className="skeleton-bar" style={{ height: '1.5rem', width: '50%' }}></div>
      </div>
    </div>
    <div className="ck-content">
      <div className="skeleton-bar is-small"></div>
      <div className="skeleton-bar is-small"></div>
      <div className="skeleton-bar is-small" style={{ width: '50%' }}></div>
      <div className="skeleton-bar is-button"></div>
    </div>
  </div>
);
