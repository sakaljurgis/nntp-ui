import { type InitialValues } from '../slices/mainSlice.ts';
import { getCommunities } from './group.ts';

export const fetchInitial = async () => {
  // There are no users, so everything except the groups is empty.
  const data: InitialValues = {
    signupsDisabled: true,
    reportReasons: [],
    user: null,
    lists: [],
    communities: await getCommunities(),
    noUsers: 0,
    bannedFrom: [],
    vapidPublicKey: '',
    mutes: {
      communityMutes: [],
      userMutes: [],
    },
  };

  const headers = new Map();
  headers.set('Csrf-Token', 'ok_whatever');
  return {
    ok: true,
    status: 200,
    headers,
    json: () => Promise.resolve(data),
  };
};
