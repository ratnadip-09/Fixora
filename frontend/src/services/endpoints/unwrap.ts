/** Resolves an Axios request to its response body. */
export const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);
