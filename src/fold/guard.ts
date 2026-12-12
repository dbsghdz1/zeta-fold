type FailureHandler = (error: unknown) => void;

let onFailure: FailureHandler = () => undefined;

export function onGuardedFailure(handler: FailureHandler): void {
  onFailure = handler;
}

export function guarded<Args extends unknown[]>(callback: (...args: Args) => void): (...args: Args) => void {
  return (...args) => {
    try {
      callback(...args);
    } catch (error) {
      onFailure(error);
    }
  };
}
