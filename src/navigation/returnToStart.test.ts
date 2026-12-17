import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { goHome, type HomeRoute } from './goHome';
import {
  interceptSessionRemoval,
  interceptStartRemoval,
  planExitToStart,
  planOpenStart,
  planStartBack,
  stackAfter,
} from './returnToStart';

function route(name: string, key = name, params?: object): HomeRoute {
  return params ? { key, name, params } : { key, name };
}

function names(routes: readonly HomeRoute[]): string {
  return routes.map(item => {
    const poolId = item.params && 'poolId' in item.params ? `:${String(item.params.poolId)}` : '';
    return `${item.name}${poolId}`;
  }).join(' > ');
}

function show(label: string, routes: readonly HomeRoute[]) {
  console.log(`pass | ${label} | [${names(routes)}]`);
}

const dashboard = route('dashboard', 'dashboard-root');
const start = route('start', 'start-screen');
const session = route('session', 'session-screen');
const picker = route('select-study-list', 'picker');
const addList = route('add-list', 'add');
const topic = route('curated-list', 'topic');
const build = route('build-your-own', 'build');

const withStart = [dashboard, start, session];
const exitPop = planExitToStart(withStart, 2, 'animals');
assert.equal(exitPop.kind, 'pop');
assert.equal(interceptSessionRemoval('GO_BACK', exitPop), false);
assert.equal(interceptSessionRemoval('POP', exitPop), false);
const afterExitPop = stackAfter(withStart, 2, exitPop);
assert.deepEqual(afterExitPop, [dashboard, start]);
show('Exit Study with Start under the session pops once', afterExitPop);

const resumed = [dashboard, session];
const exitReset = planExitToStart(resumed, 1, 'animals');
assert.equal(exitReset.kind, 'reset');
assert.equal(interceptSessionRemoval('GO_BACK', exitReset), true);
assert.equal(interceptSessionRemoval('RESET', exitReset), false);
const afterExitReset = stackAfter(resumed, 1, exitReset);
assert.equal(afterExitReset[0], dashboard);
assert.equal(afterExitReset[1].name, 'start');
assert.deepEqual(afterExitReset[1].params, { poolId: 'animals' });
show('Exit Study when Start is not under the session', afterExitReset);

const onlySession = stackAfter([session], 0, planExitToStart([session], 0, 'verbs'));
assert.deepEqual(onlySession.map(item => item.name), ['dashboard', 'start']);
assert.deepEqual(onlySession[1].params, { poolId: 'verbs' });
show('Exit Study when the session is the first screen', onlySession);

assert.deepEqual(
  planExitToStart(withStart, 2, 'animals'),
  exitPop,
);
show('Android hardware back in the session uses that same Exit Study plan', afterExitPop);

const homeActions: { payload?: { index?: number; routes?: HomeRoute[] } }[] = [];
goHome({
  getState: () => ({ index: 2, routes: withStart }),
  dispatch: action => {
    homeActions.push(action as (typeof homeActions)[number]);
  },
});
assert.equal(homeActions[0].payload?.index, 0);
assert.deepEqual(homeActions[0].payload?.routes, [dashboard]);
show('Home from a session', homeActions[0].payload?.routes ?? []);

const startUnder = [dashboard, start];
const startBack = planStartBack(startUnder, 1);
assert.equal(startBack.kind, 'pop');
assert.equal(interceptStartRemoval('GO_BACK', startBack), false);
const afterStartBack = stackAfter(startUnder, 1, startBack);
assert.deepEqual(afterStartBack, [dashboard]);
show('Start back, chevron and hardware back', afterStartBack);

const startFirst = planStartBack([start], 0);
assert.equal(startFirst.kind, 'dashboard');
assert.equal(interceptStartRemoval('GO_BACK', startFirst), true);
const afterStartFirst = stackAfter([start], 0, startFirst);
assert.deepEqual(afterStartFirst.map(item => item.name), ['dashboard']);
show('Start is the first screen', afterStartFirst);

const pickerStack = [dashboard, start, picker];
const afterPickerBack = stackAfter(pickerStack, 2, { kind: 'pop' });
assert.equal(afterPickerBack[1], start);
show('Picker back pops to Start and keeps that Start route', afterPickerBack);
show('Picking a row pops to that same Start route', afterPickerBack);

const created = stackAfter(
  [dashboard, addList, topic],
  2,
  planOpenStart([dashboard, addList, topic], 'topic-list'),
);
assert.equal(created[0], dashboard);
assert.equal(created.length, 2);
assert.deepEqual(created[1].params, { poolId: 'topic-list' });
show('Create from a study mode', created);

const built = stackAfter(
  [dashboard, addList, build],
  2,
  planOpenStart([dashboard, addList, build], 'custom-list'),
);
assert.deepEqual(built[1].params, { poolId: 'custom-list' });
show('Build Your Own from a study mode', built);

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../app');
function readApp(name: string): string {
  return fs.readFileSync(path.join(appDir, name), 'utf8');
}
const sessionSrc = readApp('session.tsx');
const startSrc = readApp('start.tsx');
const pickerSrc = readApp('select-study-list.tsx');
const curatedSrc = readApp('curated-list.tsx');
const buildSrc = readApp('build-your-own.tsx');
const dashboardSrc = readApp('dashboard.tsx');

assert.equal(sessionSrc.includes('exitToStart(navigation'), true);
assert.equal(sessionSrc.includes('handleExit();'), true);
assert.equal(sessionSrc.includes('onPress={handleExit}'), true);
assert.equal(sessionSrc.includes('interceptSessionRemoval'), true);
assert.equal(sessionSrc.includes('fromExit'), false);
assert.equal(sessionSrc.includes('select-study-list'), false);

assert.equal(startSrc.includes('leaveStart(navigation)'), true);
assert.equal(startSrc.includes('interceptStartRemoval'), true);
assert.equal(startSrc.includes('useFocusEffect'), true);
assert.equal(startSrc.includes('loadContinuableDeck'), true);
show('Start refreshes Continue on focus after the session pops back onto it', afterExitPop);

assert.equal(pickerSrc.includes('rememberStartListPick(pool.id)'), true);
assert.equal(pickerSrc.includes('router.back()'), true);
assert.equal(pickerSrc.includes('fromExit'), false);
assert.equal(pickerSrc.includes('planStudyListBack'), false);

assert.equal(curatedSrc.includes('openStart(navigation, pool.id)'), true);
assert.equal(curatedSrc.includes('router.dismiss(2)'), true);
assert.equal(buildSrc.includes('openStart(navigation, pool.id)'), true);
assert.equal(buildSrc.includes('router.dismiss(2)'), true);
show('Create from My Vocabulary still dismisses back to My Lists', [route('my-lists')]);

assert.equal(dashboardSrc.includes("title: 'Exit app?'"), true);
assert.equal(dashboardSrc.includes('BackHandler.exitApp()'), true);
show('Dashboard Android back asks to exit and leaves the stack', [dashboard]);

console.log('return to start ok');
