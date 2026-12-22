export interface Image {
  id: string;
  format: 'jpeg' | 'webp' | 'png';
  mimetype: string;
  width: number;
  height: number;
  size: number;
  averageColor: string;
  url: string;
  previewURL?: string;
  copies: ImageCopy[] | null;
}

export interface Attachment {
  id: string;
  name: string;
  type: 'video' | 'audio' | 'pdf' | 'file';
  url: string;
  downloadURL: string;
}

export interface ImageCopy {
  name?: string;
  width: number;
  height: number;
  boxWidth: number;
  boxHeight: number;
  fit: 'cover' | 'contain';
  format: 'jpeg' | 'webp' | 'png';
  url: string;
}

export interface Community {
  id: string;
  name: string;
  about: string | null;
  proPic: Image | null;
  noMessages?: number;
}

export interface Post {
  /** The original message, when the body is shortened */
  fullTextURL?: string | null;
  /** The end of the body is missing */
  isCutOff?: boolean;
  attachments?: Attachment[];
  id: string;
  type: 'text' | 'image' | 'link';
  publicId: string;
  userId: string;
  username: string;
  communityId: string;
  communityName: string;
  communityProPic?: Image;
  title: string;
  body: string | null;
  image?: Image;
  images?: Image[];
  link?: {
    url: string;
    hostname: string;
    image?: Image;
  };
  createdAt: string; // A datetime.
  receivedAt: string; // When our server got it, a datetime.
  lastActivityAt: string; // A datetime.
  noComments: number;
  comments?: Comment[] | null;
  commentsNext?: string | null;
  community?: Community;
}

export interface Comment {
  /** The original message, when the body is shortened */
  fullTextURL?: string | null;
  /** The end of the body is missing */
  isCutOff?: boolean;
  attachments?: Attachment[];
  images?: Image[];
  id: string;
  title: string;
  communityId: string;
  communityName: string;
  userId: string;
  username: string;
  parentId: string | null;
  depth: number;
  noReplies: number;
  noRepliesDirect: number;
  ancestors: string[]; // From root to parent.
  body: string;
  bodyRaw: string;
  createdAt: string; // A datetime.
  receivedAt: string; // When our server got it, a datetime.
}

export type CommunitiesSort = 'new' | 'old' | 'size' | 'name_asc' | 'name_dsc';
