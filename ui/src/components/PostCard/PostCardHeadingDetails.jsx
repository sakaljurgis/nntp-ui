import PropTypes from 'prop-types';
import { useIsMobile } from '../../hooks';
import TimeAgo from '../TimeAgo';
import { UserLink } from '../UserProPic';
import CommunityLink from './CommunityLink';

const PostCardHeadingDetails = ({ post, showAuthorProPic = false, compact = false }) => {
  const isMobile = useIsMobile();

  return (
    <div className="post-card-heading-details">
      <div className="left">
        <CommunityLink name={post.communityName} proPic={post.communityProPic} />
        <div className="post-card-heading-by">
          <span>{compact ? null : 'Posted by '}</span>
          <UserLink username={post.username} showProPic={showAuthorProPic} noAtSign={true} />
        </div>
        <TimeAgo className="post-card-heading-ago" time={post.createdAt} short={isMobile} />
      </div>
    </div>
  );
};

PostCardHeadingDetails.propTypes = {
  post: PropTypes.object.isRequired,
  showAuthorProPic: PropTypes.bool,
  compact: PropTypes.bool,
};

export default PostCardHeadingDetails;
