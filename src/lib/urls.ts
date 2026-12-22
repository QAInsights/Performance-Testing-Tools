import { canonicalBase, joinBase, siteBase, siteOrigin } from '../config/site';

const runtimeBase = () =>
  (import.meta.env.BASE_URL && import.meta.env.BASE_URL !== '/'
    ? import.meta.env.BASE_URL
    : siteBase
  ).replace(/\/+$/, '');

function ensurePageTrailingSlash(joinedPath: string): string {
  const [, joinedPathname = '/', suffix = ''] =
    joinedPath.match(/^([^?#]*)([?#].*)?$/) || [];
  const hasFileExtension = /(?:^|\/)[^/]+\.[^/]+$/.test(joinedPathname);
  if (hasFileExtension || joinedPathname.includes('/.well-known/')) {
    return `${joinedPathname}${suffix}`;
  }
  const pagePath = joinedPathname.endsWith('/')
    ? joinedPathname
    : `${joinedPathname}/`;
  return `${pagePath}${suffix}`;
}

export function baseUrl(path = ''): string {
  return joinBase(path, runtimeBase() || '/');
}

export function siteUrl(path = ''): string {
  return ensurePageTrailingSlash(baseUrl(path));
}

export function absoluteUrl(
  path: string,
  origin = siteOrigin,
  base = canonicalBase,
  servingBase = runtimeBase() || '/',
): string {
  if (path.startsWith('http')) return path;
  const servingSegment = servingBase.replace(/^\/+|\/+$/g, '');
  const cleanPath = path.replace(/^\/+|\/+$/g, '');
  const canonicalPath =
    servingSegment &&
    (cleanPath === servingSegment || cleanPath.startsWith(`${servingSegment}/`))
      ? cleanPath.slice(servingSegment.length).replace(/^\/+/, '')
      : cleanPath;
  const joinedPath = joinBase(canonicalPath, base);
  const normalizedOrigin = origin.replace(/\/+$/, '');
  return `${normalizedOrigin}${ensurePageTrailingSlash(joinedPath)}`;
}
