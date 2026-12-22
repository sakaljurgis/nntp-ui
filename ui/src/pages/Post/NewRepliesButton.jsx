import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

const topOffset = 100; // Below the navbar.

/** Jumps to the next new reply, and after the last one to the first one */
const NewRepliesButton = ({ count }) => {
  const currentRef = useRef(null);
  const timerRef = useRef(null);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  const jump = (attempt = 0) => {
    clearTimeout(timerRef.current);
    const replies = [...document.querySelectorAll('.post-comment-text.is-new')].map((text) =>
      text.closest('.post-comment')
    );
    const top = (element) => element.getBoundingClientRect().top;
    const current = currentRef.current;
    const isCurrentVisible =
      replies.includes(current) && top(current) > 0 && top(current) < window.innerHeight;

    let next = isCurrentVisible
      ? replies[replies.indexOf(current) + 1]
      : replies.find((reply) => top(reply) > topOffset + 10);
    // Long threads are rendered in steps.
    if (!next && replies.length < count && attempt < 60) {
      timerRef.current = setTimeout(() => jump(attempt + 1), 100);
      return;
    }
    next ??= replies[0];
    if (!next) return;
    currentRef.current = next;
    window.scrollTo(0, window.scrollY + top(next) - topOffset);
  };

  return (
    <button className="button-main new-replies-button" onClick={() => jump()}>
      {count} new ↓
    </button>
  );
};

NewRepliesButton.propTypes = {
  count: PropTypes.number.isRequired,
};

export default NewRepliesButton;
