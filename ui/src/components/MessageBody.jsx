import PropTypes from 'prop-types';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { fetchFullText, formatBody } from '../api/post-mapper';
import { snackAlertError } from '../slices/mainSlice';
import MarkdownBody from './MarkdownBody';

/** The text of a message, with a button to load the rest of it if the end is missing */
const MessageBody = ({ message }) => {
  const dispatch = useDispatch();
  const [fullBody, setFullBody] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleShowFull = async () => {
    setLoading(true);
    try {
      setFullBody(formatBody(await fetchFullText(message.fullTextURL)));
    } catch (error) {
      dispatch(snackAlertError(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <MarkdownBody>{fullBody ?? message.body}</MarkdownBody>
      {message.isCutOff && fullBody === null && (
        <button className="button-text message-show-full" onClick={handleShowFull} disabled={loading}>
          {loading ? 'Loading...' : 'Show full message'}
        </button>
      )}
    </>
  );
};

MessageBody.propTypes = {
  message: PropTypes.shape({
    body: PropTypes.string,
    fullTextURL: PropTypes.string,
    isCutOff: PropTypes.bool,
  }).isRequired,
};

export default MessageBody;
