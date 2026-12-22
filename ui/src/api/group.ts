import { CommunitiesSort, Community } from '../serverTypes.ts';
import { pb } from './client.ts';

export type Group = {
  id: string;
  name: string;
  first: number;
  last: number;
}

// All groups have it, so it isn't shown
const groupPrefix = 'omnitel.';

export const communitiesById = new Map<string, Community>();

export async function getGroups() {
  const groups = await pb.collection<Group>('groups').getFullList();
  groups.forEach((group) => {
    const community = mapGroupToCommunity(group);
    communitiesById.set(community.id, community);
  })

  return groups;
}

export async function getCommunities(sort?: CommunitiesSort) {
  if (communitiesById.size === 0) {
    await  getGroups();
  }

  if (sort === 'size') {
    // @ts-ignore
    return Array.from(communitiesById.values()).sort((a, b) => b.noMessages - a.noMessages);
  }

  if (sort === 'name_asc') {
    return Array.from(communitiesById.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  if (sort === 'name_dsc') {
    return Array.from(communitiesById.values()).sort((a, b) => b.name.localeCompare(a.name));
  }

  // return Array.from(communitiesById.values());
  return Array.from(communitiesById.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCommunity(communityId: string) {
  if (communitiesById.has(communityId)) {
    return communitiesById.get(communityId);
  }

  await getGroups();

  return communitiesById.get(communityId);
}

/** The name of the group on the news server */
export async function getFullGroupName(communityId: string) {
  const community = await getCommunity(communityId);
  if (!community) {
    throw new Error('Group not found');
  }

  return groupPrefix + community.name;
}

export async function fetchCommunity(communityName: string) {
  const communities = await getCommunities();
  const community = communities.find((community) => community.name === communityName);

  return {
    ok: Boolean(community),
    status: community ? 200 : 404,
    // headers,
    json: () => Promise.resolve(community),
  };
}

export function mapGroupToCommunity(group: Group): Community {
  const communityId = group.id;
  const communityName = group.name.replace(groupPrefix, '');

  const community: Community = {
    id: communityId,
    userId: '',
    name: communityName,
    nsfw: false,
    about: null,
    noMembers: 0,
    proPic: null,
    bannerImage: null,
    postingRestricted: false,
    createdAt: '',
    userJoined: null,
    userMod: null,
    isMuted: false,
    mods: [],
    rules: [],
    ReportsDetails: {
      noReports: 0,
      noPostReports: 0,
      noCommentReports: 0,
    },
    noMessages: group.last - group.first,
  }

  return community;
}
