export function safeReturnPath(path: string | null, root: string, fallback: string): string {
  if (!path || !/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(path)) return fallback;
  return path === root || path.startsWith(`${root}/`) ? path : fallback;
}
