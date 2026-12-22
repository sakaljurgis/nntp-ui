import { Comment } from '../serverTypes';
import { UnknownAction } from '../store';
import { commentsTree, Node } from './commentsTree';

export interface CommentsState {
  ids: string[];
  items: {
    [postId: string]: {
      comments: Node;
      next: string | null;
      zIndexTop: number;
      fetchedAt: number;
      lastFetchedAt: number;
    };
  };
}

const initialState: CommentsState = {
  ids: [],
  items: {
    /*
      "post_id": {
          comments: tree,
          next: 'pagination cursor',
          zIndexTop: 1000000,
          fetchedAt: ,
          lastFetchedAt: , // last time any new comments were fetched.
      }
    */
  },
};

export const defaultCommentZIndex = 100000;

const typeCommentsAdded = 'comments/commentsAdded';

export default function commentsReducer(
  state: CommentsState = initialState,
  action: UnknownAction
): CommentsState {
  switch (action.type) {
    case typeCommentsAdded: {
      const {
        postId,
        comments: commentsList,
        next,
      } = action.payload as { postId: string; comments: Comment[]; next: string | null };
      if (state.ids.includes(postId)) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [postId]: {
            comments: commentsTree(commentsList),
            next,
            zIndexTop: defaultCommentZIndex,
            fetchedAt: Date.now(),
            lastFetchedAt: Date.now(),
          },
        },
      };
    }
    default:
      return state;
  }
}

export const commentsAdded = (postId: string, comments: Comment[], next: string | null) => {
  return {
    type: typeCommentsAdded,
    payload: {
      postId,
      comments,
      next,
    },
  };
};
