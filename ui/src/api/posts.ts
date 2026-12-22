import { pb } from './client.ts';
import { Post } from '../serverTypes.ts';
import { getFullGroupName } from './group.ts';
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
  isRoot: boolean,
  /** Long quotes are shortened, and very long messages are cut. The original is in fullTextFile. */
  isTruncated: boolean,
  fullTextFile: string,
  /** When it was received. Only requested together with the replies. */
  created?: string,
}

export const threadFields =
  'id,collectionId,collectionName,subject,text,from,date,lastReplyDate,numReplies,groups,files,' +
  'isRoot,isTruncated,fullTextFile';

const PAGE_SIZE = 10;

type SearchResult = {
  hits: { id: string }[];
}

type PostsPage = {
  posts: Post[];
  next: string | null;
}

export const fetchPosts = async (params: URLSearchParams): Promise<PostsPage> => {
  const query = params.get('q');
  const groupId = params.get('communityId');
  const next = Number(params.get('next'));

  if (query) {
    return searchPosts(query, groupId, next || 0);
  }

  const threads = await pb.collection<Thread>('articles').getList(next || 1, PAGE_SIZE, {
    filter: groupId
      ? `isRoot=true&&groups.id?="${groupId}"`
      : 'isRoot=true&&(groups.name!="omnitel.test"||groups:length>1)',
    sort: params.get('sort') === 'replies' ? '-lastReplyDate' : '-date',
    fields: threadFields,
    // By default a request is cancelled when another one is sent to the same path
    requestKey: null,
  });

  return {
    next: threads.page >= threads.totalPages ? null : String(threads.page + 1),
    posts: await Promise.all(threads.items.map((thread) => mapThreadToPost(thread))),
  };
}

/** The best matches are first */
async function searchPosts(query: string, groupId: string | null, offset: number): Promise<PostsPage> {
  const { hits } = await pb.send<SearchResult>('/search', {
    query: {
      q: query,
      limit: PAGE_SIZE,
      offset,
      group: groupId ? await getFullGroupName(groupId) : undefined,
    },
    requestKey: null,
  });
  if (hits.length === 0) {
    return { next: null, posts: [] };
  }

  // The search index doesn't have everything that is shown
  const threads = await pb.collection<Thread>('articles').getFullList({
    filter: hits.map((hit) => `id="${hit.id}"`).join('||'),
    fields: threadFields,
    requestKey: null,
  });
  const threadsById = new Map(threads.map((thread) => [thread.id, thread]));
  const found = hits.flatMap((hit) => threadsById.get(hit.id) ?? []);

  return {
    next: hits.length < PAGE_SIZE ? null : String(offset + PAGE_SIZE),
    posts: await Promise.all(found.map((thread) => mapThreadToPost(thread))),
  };
}
