import PropTypes from 'prop-types';

/** Files that aren't images. Images are shown in PostImageGallery. */
const Attachments = ({ attachments = [] }) => {
  if (attachments.length === 0) {
    return null;
  }

  return (
    // Clicking on the card of a post opens it
    <div className="attachments" onClick={(e) => e.stopPropagation()}>
      {attachments.map((attachment) => (
        <Attachment key={attachment.id} attachment={attachment} />
      ))}
    </div>
  );
};

Attachments.propTypes = {
  attachments: PropTypes.array,
};

export default Attachments;

const Attachment = ({ attachment }) => {
  const { name, type, url, downloadURL } = attachment;
  return (
    <div className={`attachment is-${type}`}>
      {/* Without the time, Safari doesn't show the first frame before playing */}
      {type === 'video' && <video src={`${url}#t=0.001`} controls playsInline preload="metadata" />}
      {type === 'audio' && <audio src={url} controls preload="metadata" />}
      <div className="attachment-links">
        {type === 'pdf' ? (
          <a href={url} target="_blank" rel="noreferrer">
            {name}
          </a>
        ) : (
          <span className="attachment-name">{name}</span>
        )}
        <a className="attachment-download" href={downloadURL}>
          Download
        </a>
      </div>
    </div>
  );
};

Attachment.propTypes = {
  attachment: PropTypes.object.isRequired,
};
