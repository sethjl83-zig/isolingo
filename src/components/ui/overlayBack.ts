const stack: Array<() => boolean> = [];

/**
 * The top open sheet handles Android back before the screen does.
 * A screen handler that was registered later still defers to this.
 */
export function pushOverlayBack(handler: () => boolean): () => void {
  stack.push(handler);
  return () => {
    const index = stack.lastIndexOf(handler);
    if (index >= 0) stack.splice(index, 1);
  };
}

export function overlayBackHandled(): boolean {
  const top = stack[stack.length - 1];
  return top ? top() : false;
}
