import { type Thread } from './posts.ts';
import { type Comment, Image, type Post } from '../serverTypes.ts';
import { type Article } from './post.ts';
import { getCommunity } from './group.ts';
import { pb } from './client.ts';

// The limits of the worker that saves the messages
const MAX_THREAD_LENGTH = 8000;
const MAX_REPLY_LENGTH = 4000;

function getFullText(article: Thread) {
  if (!article.isTruncated || !article.fullTextFile) {
    return { fullTextURL: null, isCutOff: false };
  }

  return {
    fullTextURL: pb.files.getURL(article, article.fullTextFile),
    isCutOff: article.text.length >= (article.isRoot ? MAX_THREAD_LENGTH : MAX_REPLY_LENGTH),
  };
}

export async function fetchFullText(url: string) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Could not load the full message');
  }

  return res.text();
}

export async function mapThreadToPost(thread: Thread, replies: Article[] = []): Promise<Post> {
  let username = thread.from ?? '';
  const match = thread.from.match(/^"(.*?)"/);
  if (match && match[1]) {
    username = match[1];
  }

  // todo - community can be optional
  // const communityId = thread.expand.groups[0].id;
  // TODO - cross post
  // const communityName = thread.expand.groups[0].name.replace('omnitel.', '');
  // const numDirectReplies = replies.filter((reply) => reply.parent === thread.id).length;

  const community = await getCommunity(thread.groups[0]);

  const comments: Comment[] = replies.map((reply) => {

    // ancestors is references without 1st reference
    // const ancestors: string[] = reply.references.slice(1);
    const ancestors: string[] = reply.references;
    let replyUsername = reply.from ?? '';
    const match = reply.from.match(/^"(.*?)"/);
    if (match && match[1]) {
      replyUsername = match[1];
    }

    const parentId = reply.parent && reply.parent !== thread.id ? reply.parent : null;
    const body = formatBody(reply.text);

    // @ts-ignore
    const images: Image[] = reply.files.map((file) => ({
      format: file.split('.')[file.split('.').length - 1],
      url: pb.files.getURL(reply, file),
      id: file,
    }));

    const comment: Comment = {
      ancestors,
      body: body,
      bodyRaw: reply.text,
      ...getFullText(reply),
      // @ts-ignore
      communityId: community?.id,
      // @ts-ignore
      communityName: community?.name,
      title: reply.subject,
      createdAt: reply.date,
      deleted: false,
      deletedAt: null,
      depth: 0,
      downvotes: 0,
      editedAt: null,
      id: reply.id,
      noReplies: replies.filter((r) => r.references.includes(reply.id)).length,
      noRepliesDirect: 0,
      parentId,
      postDeleted: false,
      postId: '',
      postPublicId: '',
      upvotes: 0,
      userDeleted: false,
      userGroup: 'normal',
      userVoted: null,
      userVotedUp: null,
      username: replyUsername,
      userId: reply.from,
      images,
      author: {
        id: thread.from,
        username: replyUsername,
        email: null,
        emailConfirmedAt: null,
        aboutMe: null,
        points: 0,
        isAdmin: false,
        proPic: null,
        badges: [],
        noPosts: 0,
        noComments: 0,
        lastSeenMonth: '',
        createdAt: '',
        deleted: false,
        deletedAt: null,
        upvoteNotificationsOff: true,
        replyNotificationsOff: true,
        homeFeed: 'all',
        rememberFeedSort: false,
        embedsOff: false,
        hideUserProfilePictures: true,
        bannedAt: null,
        isBanned: false,
        notificationsNewCount: 0,
        moddingList: null
      },
    }

    return comment;
  })

  const body = formatBody(thread.text);

  // @ts-ignore
  const images: Image[] = thread.files.map((file) => ({
    format: file.split('.')[file.split('.').length - 1],
    url: pb.files.getURL(thread, file),
    id: file,
  }));


  return {
    id: thread.id,
    type: 'text',
    publicId: thread.id,
    userId: thread.from,
    username,
    userGroup: 'normal',
    userDeleted: false,
    isPinned: false,
    isPinnedSite: false,
    // @ts-ignore
    communityId: community?.id,
    // @ts-ignore
    communityName: community?.name,
    title: thread.subject,
    body,
    ...getFullText(thread),
    locked: false,
    lockedBy: null,
    lockedAt: null,
    upvotes: 0,
    downvotes: 0,
    hotness: 1,
    createdAt: thread.date,
    editedAt: null,
    lastActivityAt: thread.lastReplyDate,
    deleted: false,
    deletedContent: false,
    noComments: thread.numReplies,
    userVoted: false,
    userVotedUp: false,
    isAuthorMuted: false,
    isCommunityMuted: false,
    images,
    author: {
      id: thread.from,
      username,
      email: null,
      emailConfirmedAt: null,
      aboutMe: null,
      points: 0,
      isAdmin: false,
      proPic: null,
      badges: [],
      noPosts: 0,
      noComments: 0,
      lastSeenMonth: '',
      createdAt: '',
      deleted: false,
      deletedAt: null,
      upvoteNotificationsOff: true,
      replyNotificationsOff: true,
      homeFeed: 'all',
      rememberFeedSort: false,
      embedsOff: false,
      hideUserProfilePictures: true,
      bannedAt: null,
      isBanned: false,
      notificationsNewCount: 0,
      moddingList: null
    },
    comments,
    community,
  };
}

/**
 * replace \r\n with \n
 * if only one \n, add 2 spaces at the end (for markdown to add <br>)
 */
export function formatBody(body: string) {
  // replace \r\n with \n
  let result = body
    .split('\r\n')
    .map((l) => l.trim())
    .join('\n')

  result = result.trim()

  // count comment blocks
  let resultArr = result.split('\n')
  let commentBlockCount  = 0
  let previousLineIsComment = false
  let commentBlockLineIndexStart = -1
  let commentBlockLineIndexEnd = -1
  for (let i = 0; i < resultArr.length; i++) {
    const line = resultArr[i]
    if (line.startsWith('>') || (previousLineIsComment && line.trim() === '')) {
      if (!previousLineIsComment) {
        commentBlockCount++
        if (commentBlockLineIndexStart === -1) {
          commentBlockLineIndexStart = i
        }
      }
      commentBlockLineIndexEnd = i
      previousLineIsComment = true
    } else {
      previousLineIsComment = false
    }
  }

  if (commentBlockCount === 1) {
    // remove comment block
    resultArr.splice(commentBlockLineIndexStart, commentBlockLineIndexEnd - commentBlockLineIndexStart + 1)

    // remove comment prefix
    if (commentBlockLineIndexStart > 0) {
      if (isQuoteDetailLine(resultArr[commentBlockLineIndexStart - 1])) {
        resultArr.splice(commentBlockLineIndexStart - 1, 1)
      }
    }

    resultArr = resultArr.join('\n').trim().split('\n')
  }

  resultArr.map((line) => line.trim())

  // if 2nd line from end is ----Android NewsGroup Reader----, remove both lines
  if (resultArr.length > 2 && resultArr[resultArr.length - 2].startsWith('----Android News')) {
    resultArr.splice(resultArr.length - 2, 2)
    resultArr = resultArr.join('\n').trim().split('\n')
  }

  // if 2nd line from end is --, remove both lines
  if (resultArr.length > 2 && resultArr[resultArr.length - 2].trim() === '--') {
    resultArr.splice(resultArr.length - 2, 2)
    resultArr = resultArr.join('\n').trim().split('\n')
  }

  // if the last line is --, remove it
  if (resultArr.length > 1 && resultArr[resultArr.length - 1].trim() === '--') {
    resultArr.splice(resultArr.length - 1, 1)
    resultArr = resultArr.join('\n').trim().split('\n')
  }

  // translate -- to ---
  resultArr = resultArr.map((line) => {
    if (line === '--') {
      return '---'
    }
    return line
  })

  // add 2 spaces at the end of each line if the next line is not empty
  resultArr = resultArr.map((line, i, a) => i < a.length - 1 && a[i + 1] !== '' ? `${line}  ` : line)

  // remove more than 2 \n
  result = resultArr.join('\n').replace(/\n{3,}/g, '\n\n')

  return result

  // return body
  //   .split('\r\n')
  //   .join('\n')
  //   .split('\n')
  //   .map((l, i, a) => i < a.length - 1 && a[i + 1] !== '' ? `${l}  ` : l)
  //   .join('\n')
}

function isQuoteDetailLine(line: string) {
  // Trim whitespace from the line
  const trimmedLine = line.trim();

  // Pattern 1: On YYYY-MM-DD HH:MM, Name wrote:
  const pattern1 = /^On \d{4}-\d{2}-\d{2} \d{2}:\d{2}, .+ wrote:$/;

  // Pattern 2: On DD/MM/YYYY HH:MM, Name wrote:
  const pattern2 = /^On \d{1,2}\/\d{1,2}\/\d{4} \d{2}:\d{2}, .+ wrote:$/;

  // Pattern 3: YYYY-MM-DD HH:MM, Name rašė: (Lithuanian)
  const pattern3 = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}, .+ rašė:$/;

  // Pattern 4: Name <email@domain.com> Wrote in message: (with optional 'r' at end)
  const pattern4 = /^.+ <[^>]+> Wrote in message:r?$/;

  // Pattern 5: "Name" parašė naujienų news:... (Lithuanian news format)
  const pattern5 = /^".+" {2}parašė naujienų news:.+$/;

  // Pattern 6: On M/D/YY H:MM AM/PM, Name wrote:
  const pattern6 = /^On \d{1,2}\/\d{1,2}\/\d{2} \d{1,2}:\d{2} (AM|PM), .+ wrote:$/;

  // Pattern 7: On M/D/YY H:MM, Name wrote: (24-hour format, no AM/PM)
  const pattern7 = /^On \d{1,2}\/\d{1,2}\/\d{2} \d{1,2}:\d{2}, .+ wrote:$/;

  // Pattern 8: On M/D/YYYY H:MM AM/PM, Name wrote: (4-digit year with AM/PM)
  const pattern8 = /^On \d{1,2}\/\d{1,2}\/\d{4} \d{1,2}:\d{2} (AM|PM), .+ wrote:$/;

  // Check if the line matches any of the patterns
  return pattern1.test(trimmedLine) ||
    pattern2.test(trimmedLine) ||
    pattern3.test(trimmedLine) ||
    pattern4.test(trimmedLine) ||
    pattern5.test(trimmedLine) ||
    pattern6.test(trimmedLine) ||
    pattern7.test(trimmedLine) ||
    pattern8.test(trimmedLine);
}
