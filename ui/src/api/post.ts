import { pb } from './client.ts';
import { Thread } from './posts.ts';
import { Post } from '../serverTypes.ts';
import { mapThreadToPost } from './post-mapper';

export type Article = Thread & {
  references: string[],
  parent?: string,
}

export const fetchPost = async (id: string) => {
  const articles = await pb.collection<Article>('articles').getFullList({
    // filter: `id="${id}"||references.id?="${id}"`,
    filter: `thread="${id}"`,
  });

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
