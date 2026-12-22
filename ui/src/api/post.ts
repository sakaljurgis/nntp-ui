import { pb } from './client.ts';
import { type Thread, threadFields } from './posts.ts';
import { Post } from '../serverTypes.ts';
import { mapThreadToPost } from './post-mapper';

export type Article = Thread & {
  references: string[],
  parent?: string,
}

export const fetchPost = async (id: string) => {
  const articles = await pb.collection<Article>('articles').getFullList({
    filter: pb.filter('thread={:id}', { id }),
    fields: `${threadFields},created,references,parent`,
  });
  if (articles.length === 0) {
    return { ok: false, status: 404, json: () => Promise.resolve(null) };
  }

  let thread: Article = articles[0];
  const replies: Article[] = articles.filter((article) => {
    if (article.id === id) {
      thread = article;
      return false;
    }
    return true;
  });

  const post: Promise<Post> = mapThreadToPost(thread, replies);


  return {
    ok: true,
    status: 200,
    // headers,
    json: () => post,
  };
}
