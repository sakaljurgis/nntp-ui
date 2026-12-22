import { pb } from './client.ts';
import { Post } from '../serverTypes.ts';
import { mapThreadToPost } from './post-mapper';

export type Thread = {
  id: string;
  articleId: string;
  subject: string;
  text: string;
  groups: string[];
  date: string;
  lastReplyDate: string;
  numReplies: number;
  from: string,
  replies: number,
  files: string[],
  expand: {
    groups: {
      id: string;
      name: string;
    }[]
  }
}

export const fetchPosts = async (params: URLSearchParams) => {
  // TODO - if there is no next, do not report next (prob mapper?)
  const sort = params.get('sort') === 'replies' ? '-lastReplyDate' : '-date';
  const page = Number(params.get('next')) || 1;
  const groupId = params.get('communityId');

  let filter = groupId
    ? `isRoot=true&&groups.id?="${groupId}"`
    : 'isRoot=true&&(groups.name!="omnitel.test"||groups:length>1)';

  // TODO - add faceting to search in groups
  // TODO - proper pagination
  if (params.has('q') && params.get('q')) {
    try {
      const searchResult = await pb.send('/search', {
        query: { q: params.get('q') },
      });

      if (searchResult.hits.length > 0) {
        filter = searchResult.hits.map((hit: { id: string }) => `id="${hit.id}"`).join(' || ');
      }
    } catch (e) {
      return {
        next: null,
        posts: [],
      };
    }
  }

  const threads = await pb.collection<Thread>('articles').getList(page, 10, {
    filter,
    sort,
  });

  const posts: Promise<Post>[] = threads.items.map((thread): Promise<Post> => {
    return mapThreadToPost(thread);
  });

  return {
    next: threads.page >= threads.totalPages ? null : page + 1,
    posts: await Promise.all(posts),
  };
}
