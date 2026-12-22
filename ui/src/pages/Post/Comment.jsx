import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { fetchFullText } from '../../api/post-mapper';
import Attachments from '../../components/Attachments';
import { ButtonClose } from '../../components/Button';
import Dropdown from '../../components/Dropdown';
import MessageBody from '../../components/MessageBody';
import Modal from '../../components/Modal';
import PostImageGallery from '../../components/PostImageGallery';
import ShowMoreBox from '../../components/ShowMoreBox';
import TimeAgo from '../../components/TimeAgo';
import UserProPic, { UserLink } from '../../components/UserProPic';
import { stringCount } from '../../helper';
import { snackAlertError } from '../../slices/mainSlice';
import CommentShareButton, { CommentShareDropdownItems } from './CommentShareButton';

// Replies nested deeper than this aren't indented further.
const maxIndent = 8;

const Comment = ({
  post,
  community,
  zIndex,
  focusId,
  newSince,
  node,
  depth = 0,
  isMobile = false,
}) => {
  const dispatch = useDispatch();

  const { comment, children } = node;
  const shareURL = `/${community.name}/post/${post.publicId}/${comment.id}`;

  const [showRawOpen, setShowRawOpen] = useState(false);
  const [fullText, setFullText] = useState(null);
  const handleOnShowRaw = async () => {
    setShowRawOpen(true);
    if (!comment.fullTextURL || fullText !== null) return;
    try {
      setFullText(await fetchFullText(comment.fullTextURL));
    } catch (error) {
      dispatch(snackAlertError(error));
    }
  };

  const [collapsed, setCollapsed] = useState(node.collapsed || false);
  const collapsedRef = useRef(null);
  useEffect(() => {
    const navBarHeight = 100; // roughly
    if (collapsed && collapsedRef.current !== null) {
      const { y } = collapsedRef.current.getBoundingClientRect();
      if (y < navBarHeight) {
        window.scrollTo({
          left: window.scrollX,
          top: y - navBarHeight + window.scrollY,
        });
      }
    }
  }, [collapsed]);
  const handleCollapse = (collapsed) => {
    // Kept in the tree, so that it's the same after leaving the page.
    node.collapsed = collapsed;
    setCollapsed(collapsed);
  };

  const div = useRef();
  const focused = focusId === comment.id;
  useEffect(() => {
    if (focused && div.current) {
      const pos =
        document.documentElement.scrollTop + div.current.getBoundingClientRect().top - 100;
      window.scrollTo(0, pos);
    }
  }, [focused, focusId]);

  const authorProPic = (
    <div className="post-comment-propic">
      <UserProPic username={comment.username} />
    </div>
  );
  const authorName = (
    <UserLink
      className="post-comment-username"
      username={comment.username}
      showProPic={isMobile}
      noAtSign
    />
  );
  const isNew = Boolean(newSince) && comment.receivedAt > newSince;
  const newTag = isNew && <div className="post-comment-head-item post-comment-is-new">New</div>;
  const originalPoster = post.userId === comment.userId && (
    <div className="post-comment-head-item post-comment-is-op" title="Original poster">
      OP
    </div>
  );

  if (collapsed) {
    return (
      <div
        ref={collapsedRef}
        className="post-comment has-propics is-collapsed"
        onClick={() => handleCollapse(false)}
      >
        <div className="post-comment-left">
          <div className="post-comment-collapse">{authorProPic}</div>
        </div>
        <div className="post-comment-body">
          <div className="post-comment-body-head">
            {authorName}
            {originalPoster}
            {newTag}
            <TimeAgo
              className="post-comment-head-item is-no-m"
              time={comment.createdAt}
              short={isMobile}
            />
            <div className="post-comment-head-item">
              {stringCount(comment.noReplies, false, 'reply', 'replies')}
            </div>
            <div className="post-comment-head-item post-comment-collapse-minus is-plus"></div>
          </div>
        </div>
      </div>
    );
  }

  const isFlat = depth >= maxIndent && children?.length > 0;
  const replies = children?.map((child, i) => (
    <Comment
      post={post}
      community={community}
      key={child.comment.id}
      zIndex={1000000 - i}
      focusId={focusId}
      newSince={newSince}
      node={child}
      depth={depth + 1}
      isMobile={isMobile}
    />
  ));

  const message = (
    <div
      className="post-comment has-propics"
      style={{ zIndex: isFlat ? 1000001 : zIndex }}
      id={comment.id}
      ref={div}
    >
      <Modal open={showRawOpen} onClose={() => setShowRawOpen(false)}>
        <div className="modal-card is-center" style={{ width: '100%', maxWidth: 'revert-layer' }}>
          <div className="modal-card-head">
            <div className="modal-card-title">{comment.title}</div>
            <ButtonClose onClick={() => setShowRawOpen(false)} />
          </div>
          <div className="modal-card-content">
            <pre>{fullText ?? comment.bodyRaw}</pre>
          </div>
        </div>
      </Modal>
      <div className="post-comment-left">
        <div className="post-comment-collapse" onClick={() => handleCollapse(true)}>
          {authorProPic}
          <div className="post-comment-line"></div>
        </div>
      </div>
      <div className="post-comment-body">
        <div className="post-comment-body-head">
          {authorName}
          {originalPoster}
          {newTag}
          <TimeAgo className="post-comment-head-item" time={comment.createdAt} short={isMobile} />
          <div
            className="post-comment-head-item post-comment-collapse-minus"
            onClick={() => handleCollapse(true)}
          ></div>
        </div>
        <div
          className={
            'post-comment-text' + (focused ? ' is-focused' : '') + (isNew ? ' is-new' : '')
          }
        >
          <div>
            {comment.images.length > 0 && <PostImageGallery post={comment} />}
            <Attachments attachments={comment.attachments} />
            <ShowMoreBox showButton maxHeight="500px">
              <MessageBody message={comment} />
            </ShowMoreBox>
          </div>
        </div>
        <div className="post-comment-buttons" style={{ position: 'relative', zIndex: 2000000 }}>
          {isMobile ? (
            <Dropdown target={<button className="button-text">More</button>}>
              <div className="dropdown-list">
                <CommentShareDropdownItems url={shareURL} />
              </div>
            </Dropdown>
          ) : (
            <CommentShareButton url={shareURL} />
          )}
          <button className="button-text" onClick={handleOnShowRaw}>
            Show raw message
          </button>
        </div>
        {!isFlat && replies}
      </div>
    </div>
  );
  if (!isFlat) return message;

  return (
    <div style={{ position: 'relative', zIndex }}>
      {message}
      {replies}
    </div>
  );
};

Comment.propTypes = {
  post: PropTypes.object.isRequired,
  zIndex: PropTypes.number.isRequired,
  community: PropTypes.object,
  focusId: PropTypes.string,
  newSince: PropTypes.string,
  node: PropTypes.object.isRequired,
  depth: PropTypes.number,
  isMobile: PropTypes.bool,
};

export default Comment;

export const MemorizedComment = React.memo(Comment);
