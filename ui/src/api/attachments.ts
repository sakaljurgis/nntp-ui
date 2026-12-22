import { pb } from './client.ts';
import { type Attachment, type Image } from '../serverTypes.ts';
import { type Thread } from './posts.ts';

const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'];

// Only the formats that browsers can play
const typesByExtension: { [extension: string]: Attachment['type'] } = {
  mp4: 'video',
  m4v: 'video',
  webm: 'video',
  mp3: 'audio',
  m4a: 'audio',
  wav: 'audio',
  flac: 'audio',
  pdf: 'pdf',
};

function getExtension(file: string) {
  return file.includes('.') ? file.split('.').pop()!.toLowerCase() : '';
}

/** PocketBase adds a random suffix to the names of files: report_wif3lgxx4g.pdf */
function getOriginalName(file: string) {
  return file.replace(/_[a-z0-9]{10}(?=\.|$)/, '');
}

export function mapFiles(article: Thread): { images: Image[]; attachments: Attachment[] } {
  const images: Image[] = [];
  const attachments: Attachment[] = [];

  for (const file of article.files) {
    const extension = getExtension(file);
    const url = pb.files.getURL(article, file);

    if (imageExtensions.includes(extension)) {
      images.push({ id: file, format: extension, url } as Image);
    } else if (extension !== 'asc') {
      // Files with the .asc extension are the PGP signatures of messages
      attachments.push({
        id: file,
        name: getOriginalName(file),
        type: typesByExtension[extension] ?? 'file',
        url,
        downloadURL: pb.files.getURL(article, file, { download: true }),
      });
    }
  }

  return { images, attachments };
}
