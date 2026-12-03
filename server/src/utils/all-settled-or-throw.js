export async function allSettledOrThrow(promises) {
  const results = await Promise.allSettled(promises);
  const errors = results
    .filter((result) => result.status === "rejected")
    .map((result) => result.reason);

  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) {
    throw new AggregateError(errors, "Multiple concurrent operations failed.");
  }

  return results.map((result) => result.value);
}
