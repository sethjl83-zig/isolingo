/**
 * Exit Study, session back, and opening Start after creating a list.
 * A pop is the stack's normal back slide. A reset keeps the dashboard that
 * is already on the stack and puts Start on top of it.
 */
import { DASHBOARD_ROUTE_NAME, goHome, type HomeRoute } from './goHome';

export const START_ROUTE_NAME = 'start';

export type StackPlan =
  | { kind: 'pop' }
  | { kind: 'reset'; routes: HomeRoute[] };

export type StartBackPlan =
  | { kind: 'pop' }
  | { kind: 'dashboard' };

type StackState = {
  index: number;
  routes: HomeRoute[];
};

type StackNavigation = {
  getState: () => StackState | undefined;
  dispatch: (action: { type: 'RESET'; payload: StackState }) => void;
  goBack: () => void;
};

function currentIndex(routes: readonly HomeRoute[], index: number): number {
  if (routes.length === 0) return 0;
  return Math.max(0, Math.min(index, routes.length - 1));
}

function startRoute(poolId: string | null): HomeRoute {
  return poolId
    ? { name: START_ROUTE_NAME, params: { poolId } }
    : { name: START_ROUTE_NAME };
}

/** Dashboard already on the stack, then Start. A missing dashboard is added. */
export function startOverDashboard(routes: readonly HomeRoute[], poolId: string | null): HomeRoute[] {
  const dashboard = routes.find(route => route.name === DASHBOARD_ROUTE_NAME);
  return [dashboard ?? { name: DASHBOARD_ROUTE_NAME }, startRoute(poolId)];
}

/**
 * Exit Study. Pop when Start is the screen directly under the session.
 * Otherwise reset to [dashboard, Start] with this list selected.
 */
export function planExitToStart(
  routes: readonly HomeRoute[],
  index: number,
  poolId: string | null,
): StackPlan {
  const current = currentIndex(routes, index);
  const previous = current > 0 ? routes[current - 1] : undefined;
  const atTop = routes.length === 0 || current === routes.length - 1;
  if (previous?.name === START_ROUTE_NAME && atTop) return { kind: 'pop' };
  return { kind: 'reset', routes: startOverDashboard(routes, poolId) };
}

/** Creating a list from a study mode. The creation screens are not kept. */
export function planOpenStart(routes: readonly HomeRoute[], poolId: string): StackPlan {
  return { kind: 'reset', routes: startOverDashboard(routes, poolId) };
}

/**
 * Back from Start. Pop when any screen is underneath.
 * When Start is the first screen, go to the dashboard instead of leaving the app.
 */
export function planStartBack(routes: readonly HomeRoute[], index: number): StartBackPlan {
  const current = currentIndex(routes, index);
  if (current > 0 && routes[current - 1]) return { kind: 'pop' };
  return { kind: 'dashboard' };
}

export function stackAfter(routes: readonly HomeRoute[], index: number, plan: StackPlan | StartBackPlan): HomeRoute[] {
  if (plan.kind === 'pop') {
    const current = currentIndex(routes, index);
    return routes.slice(0, current);
  }
  if (plan.kind === 'dashboard') return [{ name: DASHBOARD_ROUTE_NAME }];
  return plan.routes;
}

/** A plain pop (the iOS swipe) is replaced only when it would not land on Start. */
export function interceptSessionRemoval(actionType: string, plan: StackPlan): boolean {
  return (actionType === 'GO_BACK' || actionType === 'POP') && plan.kind === 'reset';
}

/** A plain pop is replaced only when Start is the first screen. */
export function interceptStartRemoval(actionType: string, plan: StartBackPlan): boolean {
  return (actionType === 'GO_BACK' || actionType === 'POP') && plan.kind === 'dashboard';
}

export function applyStackPlan(navigation: StackNavigation, plan: StackPlan): void {
  if (plan.kind === 'pop') {
    navigation.goBack();
    return;
  }
  const state = navigation.getState();
  navigation.dispatch({
    type: 'RESET',
    payload: {
      ...(state ?? { index: 0, routes: [] }),
      routes: plan.routes,
      index: plan.routes.length - 1,
    },
  });
}

export function exitToStart(navigation: StackNavigation, poolId: string | null): void {
  const state = navigation.getState();
  applyStackPlan(
    navigation,
    planExitToStart(state?.routes ?? [], state?.index ?? 0, poolId),
  );
}

export function openStart(navigation: StackNavigation, poolId: string): void {
  const state = navigation.getState();
  applyStackPlan(navigation, planOpenStart(state?.routes ?? [], poolId));
}

export function leaveStart(navigation: StackNavigation): void {
  const state = navigation.getState();
  const plan = planStartBack(state?.routes ?? [], state?.index ?? 0);
  if (plan.kind === 'pop') {
    navigation.goBack();
    return;
  }
  goHome(navigation);
}
