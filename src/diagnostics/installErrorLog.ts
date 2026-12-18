/**
 * Wraps React Native's global handler so a fatal JavaScript error is stored
 * before the existing handler runs. The previous handler is still called.
 */
import { writeLastError } from './lastError';

type Handler = (error: unknown, isFatal?: boolean) => void;

type ErrorUtilsShape = {
  getGlobalHandler: () => Handler | undefined;
  setGlobalHandler: (handler: Handler) => void;
};

const FLAG = '__akuityErrorLogInstalled';

function install(): void {
  const root = globalThis as { ErrorUtils?: ErrorUtilsShape } & Record<string, unknown>;
  if (root[FLAG]) return;
  const utils = root.ErrorUtils;
  if (!utils) return;
  root[FLAG] = true;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    const pending = writeLastError(error);
    if (!isFatal) {
      previous?.(error, isFatal);
      return;
    }
    const giveUp = new Promise<void>(resolve => {
      setTimeout(resolve, 400);
    });
    void Promise.race([pending, giveUp]).finally(() => {
      previous?.(error, isFatal);
    });
  });
}

install();
