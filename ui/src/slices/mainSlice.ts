import { APIError } from '../helper';
import { getDevicePreference, setDevicePreference } from '../devicePrefs';
import { CommunitiesSort, Community } from '../serverTypes';
import { AppDispatch, UnknownAction } from '../store';

export interface Alert {
  id: string | number | null;
  text: string;
  timer?: number;
}

export interface MainState {
  sidebarCommunities: Community[];
  alerts: Alert[]; // An array of { timestamp: 032948023, text: 'message' }.
  sidebarOpen: boolean;
  sidebarCommunitiesExpanded: boolean;
  sidebarScrollY: number;
  feedLayout: string;
  allCommunitiesSort: CommunitiesSort;
  allCommunitiesSearchQuery: string;
}

const initialState: MainState = {
  sidebarCommunities: [],
  alerts: [],
  sidebarOpen: false,
  sidebarCommunitiesExpanded: false,
  sidebarScrollY: 0,
  feedLayout: (getDevicePreference('feed_layout') ?? 'card') as string,
  allCommunitiesSort: 'size',
  allCommunitiesSearchQuery: '',
};

export default function mainReducer(
  state: MainState = initialState,
  action: UnknownAction
): MainState {
  switch (action.type) {
    case 'main/sidebarCommunitiesUpdated': {
      return {
        ...state,
        sidebarCommunities: action.payload as Community[],
      };
    }
    case 'main/alertAdded': {
      const alerts: Alert[] = [];
      const payloadAlert = action.payload as Alert;
      state.alerts.forEach((alert) => {
        if (alert.id === alert.id) {
          clearTimeout(alert.timer);
          return;
        }
        alerts.push(alert);
      });
      alerts.push(payloadAlert);
      return {
        ...state,
        alerts: alerts,
      };
    }
    case 'main/alertRemoved': {
      return {
        ...state,
        alerts: state.alerts.filter((alert) => alert.id !== action.payload),
      };
    }
    case 'main/toggleSidebarOpen': {
      return {
        ...state,
        sidebarOpen: !state.sidebarOpen,
      };
    }
    case 'main/sidebarCommunitiesExpandToggle': {
      return {
        ...state,
        sidebarCommunitiesExpanded: !state.sidebarCommunitiesExpanded,
      };
    }
    case 'main/sidebarScrollYUpdated': {
      return {
        ...state,
        sidebarScrollY: action.payload as number,
      };
    }
    case 'main/feedLayoutChanged': {
      setDevicePreference('feed_layout', action.payload);
      return {
        ...state,
        feedLayout: action.payload as string,
      };
    }
    case 'main/allCommunitiesSortChanged': {
      return {
        ...state,
        allCommunitiesSort: action.payload as CommunitiesSort,
      };
    }
    case 'main/allCommunitiesSearchQueryChanged': {
      return {
        ...state,
        allCommunitiesSearchQuery: action.payload as string,
      };
    }
    default:
      return state;
  }
}

export const sidebarCommunitiesUpdated = (communities?: Community[] | null) => {
  return { type: 'main/sidebarCommunitiesUpdated', payload: communities || [] };
};

export const snackAlert =
  (text: string, id: string | number | null, timeout = 3000) =>
  (dispatch: AppDispatch) => {
    const alert: Alert = { id: id || Date.now(), text: text };
    dispatch({ type: 'main/alertAdded', payload: alert });
    alert.timer = window.setTimeout(() => {
      dispatch({ type: 'main/alertRemoved', payload: alert.id });
    }, timeout);
  };

export const snackAlertError = (error: unknown) => {
  console.error(error);
  if (error instanceof APIError) {
    if (error.status === 429) {
      return snackAlert('Whoah, slow down there!', 'too_many_requests');
    }
  }
  if (error instanceof TypeError) {
    return snackAlert(`Make sure you're connected to the internet`, 'network_error');
  }
  return snackAlert('Something went wrong.', 'generic');
};

export const toggleSidebarOpen = () => {
  return { type: 'main/toggleSidebarOpen' };
};

export const sidebarScrollYUpdated = (scrollY: number) => {
  return { type: 'main/sidebarScrollYUpdated', payload: scrollY };
};

export const feedLayoutChanged = (newLayout: string) => {
  return { type: 'main/feedLayoutChanged', payload: newLayout };
};

export const allCommunitiesSortChanged = (sort: CommunitiesSort) => {
  return { type: 'main/allCommunitiesSortChanged', payload: sort };
};

export const allCommunitiesSearchQueryChanged = (query: string) => {
  return { type: 'main/allCommunitiesSearchQueryChanged', payload: query };
};
