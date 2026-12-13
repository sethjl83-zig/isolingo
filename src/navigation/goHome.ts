/**
 * Home returns to the dashboard that is already on the stack.
 *
 * The dashboard screen is configured with no entrance animation, so pushing
 * or replacing it appears in one frame. Popping the screens above the
 * existing dashboard uses those screens' own back transition, the same
 * transition Exit Study uses, and leaves the dashboard as the only route.
 */
export const DASHBOARD_ROUTE_NAME = 'dashboard';

export type HomeRoute = {
  key?: string;
  name: string;
  params?: object;
  path?: string;
};

export type HomePlan =
  | { kind: 'stay' }
  | { kind: 'pop'; route: HomeRoute }
  | { kind: 'replace-root' };

/**
 * Choose What to Study's back control. A single pop when the dashboard is
 * the screen directly underneath. Otherwise the same full return as Home,
 * so creation screens between them are not left on the stack.
 */
export function planStudyListBack(routes: readonly HomeRoute[], index: number): 'back' | 'home' {
  if (routes.length === 0) return 'home';
  const current = Math.max(0, Math.min(index, routes.length - 1));
  const previous = current > 0 ? routes[current - 1] : undefined;
  if (
    previous?.name === DASHBOARD_ROUTE_NAME
    && current === routes.length - 1
  ) {
    return 'back';
  }
  return 'home';
}

export function planGoHome(routes: readonly HomeRoute[], index: number): HomePlan {
  if (routes.length === 0) return { kind: 'replace-root' };

  const current = Math.max(0, Math.min(index, routes.length - 1));
  let dashboardAt = -1;
  for (let i = 0; i <= current; i += 1) {
    if (routes[i].name === DASHBOARD_ROUTE_NAME) {
      dashboardAt = i;
      break;
    }
  }

  if (dashboardAt < 0) return { kind: 'replace-root' };
  if (dashboardAt === 0 && current === 0 && routes.length === 1) return { kind: 'stay' };
  return { kind: 'pop', route: routes[dashboardAt] };
}

type HomeStackState = {
  index: number;
  routes: HomeRoute[];
};

type ResetAction = {
  type: 'RESET';
  payload: HomeStackState | { index: number; routes: HomeRoute[] };
};

type HomeNavigation = {
  getState: () => HomeStackState | undefined;
  dispatch: (action: ResetAction) => void;
};

function resetStack(payload: ResetAction['payload']): ResetAction {
  return { type: 'RESET', payload };
}

export function goHome(navigation: HomeNavigation): void {
  const state = navigation.getState();
  const plan = planGoHome(state?.routes ?? [], state?.index ?? 0);

  if (plan.kind === 'stay') return;

  if (plan.kind === 'pop' && state) {
    navigation.dispatch(
      resetStack({
        ...state,
        index: 0,
        routes: [plan.route],
      }),
    );
    return;
  }

  navigation.dispatch(
    resetStack({
      index: 0,
      routes: [{ name: DASHBOARD_ROUTE_NAME }],
    }),
  );
}
