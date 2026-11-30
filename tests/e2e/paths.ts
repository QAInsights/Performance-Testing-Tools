import { joinBase, siteBase } from '../../src/config/site';

export const sitePath = (path = '') => {
  const joined = joinBase(path, siteBase);
  const [, pathname = '/', suffix = ''] =
    joined.match(/^([^?#]*)([?#].*)?$/) || [];
  if (/(?:^|\/)[^/]+\.[^/]+$/.test(pathname)) return `${pathname}${suffix}`;
  return `${pathname.endsWith('/') ? pathname : `${pathname}/`}${suffix}`;
};
