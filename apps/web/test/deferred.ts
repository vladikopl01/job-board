export function deferred() {
  let resolve: () => void = () => {
    throw new Error("Deferred response was not initialized.");
  };
  const promise = new Promise<void>((release) => {
    resolve = release;
  });
  return { promise, resolve };
}
