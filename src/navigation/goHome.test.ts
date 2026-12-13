import assert from 'node:assert/strict';
import { goHome, planGoHome, planStudyListBack, type HomeRoute } from './goHome.ts';

function route(name: string, key = name): HomeRoute {
  return { key, name, params: { screen: name } };
}

const dashboard = route('dashboard', 'dashboard-root');
const choose = route('select-study-list', 'choose');
const direction = route('direction', 'direction');
const session = route('session', 'session');
const pushedDashboard = route('dashboard', 'dashboard-pushed');

assert.deepEqual(planGoHome([dashboard, choose, direction, session], 3), {
  kind: 'pop',
  route: dashboard,
});

assert.deepEqual(planGoHome([dashboard, choose], 1), {
  kind: 'pop',
  route: dashboard,
});

assert.deepEqual(planGoHome([dashboard, direction], 1), {
  kind: 'pop',
  route: dashboard,
});

assert.deepEqual(planGoHome([dashboard, choose, pushedDashboard], 2), {
  kind: 'pop',
  route: dashboard,
});

assert.equal(planStudyListBack([dashboard, choose], 1), 'back');
assert.equal(planStudyListBack([dashboard, choose, direction], 1), 'home');
assert.equal(planStudyListBack([dashboard], 0), 'home');

const chooseBack: { payload?: { index?: number; routes?: HomeRoute[] } }[] = [];
const chooseState = { index: 1, routes: [dashboard, choose] };
assert.equal(planStudyListBack(chooseState.routes, chooseState.index), 'back');
goHome({
  getState: () => ({ index: 1, routes: [dashboard, route('add-list', 'add'), choose] }),
  dispatch: action => {
    chooseBack.push(action as (typeof chooseBack)[number]);
  },
});
assert.equal(chooseBack[0].payload?.routes?.length, 1);
assert.equal(chooseBack[0].payload?.routes?.[0], dashboard);
assert.equal(chooseBack[0].payload?.index, 0);

assert.deepEqual(planGoHome([dashboard], 0), { kind: 'stay' });
assert.deepEqual(planGoHome([choose], 0), { kind: 'replace-root' });
assert.deepEqual(planGoHome([], 0), { kind: 'replace-root' });

const popped: { type?: string; payload?: { index?: number; routes?: HomeRoute[] } }[] = [];
goHome({
  getState: () => ({
    index: 3,
    routes: [dashboard, choose, direction, session],
  }),
  dispatch: action => {
    popped.push(action as (typeof popped)[number]);
  },
});
assert.equal(popped.length, 1);
assert.equal(popped[0].type, 'RESET');
assert.equal(popped[0].payload?.index, 0);
assert.equal(popped[0].payload?.routes?.length, 1);
assert.equal(popped[0].payload?.routes?.[0], dashboard);

const stayed: unknown[] = [];
goHome({
  getState: () => ({ index: 0, routes: [dashboard] }),
  dispatch: action => {
    stayed.push(action);
  },
});
assert.equal(stayed.length, 0);

const replaced: { payload?: { index?: number; routes?: { name: string }[] } }[] = [];
goHome({
  getState: () => ({ index: 0, routes: [choose] }),
  dispatch: action => {
    replaced.push(action as (typeof replaced)[number]);
  },
});
assert.deepEqual(replaced[0].payload?.routes, [{ name: 'dashboard' }]);
assert.equal(replaced[0].payload?.index, 0);
assert.equal(popped[0].type, 'RESET');

console.log('go home ok');
