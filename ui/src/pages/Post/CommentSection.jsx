import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { defaultCommentZIndex } from '../../slices/commentsSlice';
import { MemorizedComment } from './Comment';

/** Long threads are rendered in steps, so that the page doesn't freeze */
const CommentSection = ({ post, community, focusId, newSince, isMobile }) => {
  const comments = useSelector((state) => state.comments.items[post.publicId]?.comments);
  const nodes = comments?.children ?? [];

  const atOnce = isMobile ? 5 : 20;
  const interval = isMobile ? 250 : 100;
  const [toRender, setToRender] = useState(atOnce);
  useEffect(() => {
    if (nodes.length <= toRender) return;
    const timer = setTimeout(() => setToRender((n) => n + atOnce), interval);
    return () => clearTimeout(timer);
  }, [nodes.length, toRender, atOnce, interval]);

  return (
    <div className="post-comments-comments">
      {nodes.slice(0, toRender).map((node, i) => (
        <MemorizedComment
          post={post}
          key={node.comment.id}
          zIndex={defaultCommentZIndex - i}
          community={community}
          focusId={focusId}
          newSince={newSince}
          node={node}
          isMobile={isMobile}
        />
      ))}
    </div>
  );
};

CommentSection.propTypes = {
  post: PropTypes.object.isRequired,
  community: PropTypes.object.isRequired,
  focusId: PropTypes.string,
  newSince: PropTypes.string,
  isMobile: PropTypes.bool.isRequired,
};

export default CommentSection;
