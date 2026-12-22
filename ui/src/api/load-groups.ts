import { sidebarCommunitiesUpdated } from '../slices/mainSlice.ts';
import { AppDispatch } from '../store.ts';
import { getCommunities } from './group.ts';

export const loadGroups = () => async (dispatch: AppDispatch) => {
  dispatch(sidebarCommunitiesUpdated(await getCommunities()));
};
