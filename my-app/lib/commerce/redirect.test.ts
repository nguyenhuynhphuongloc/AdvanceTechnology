import { safeReturnPath } from './redirect';
test('accepts only local paths inside the requested section', () => {
  expect(safeReturnPath('/admin/profile', '/admin', '/admin')).toBe('/admin/profile');
  for (const path of ['//evil.test', '/admin/\\evil.test', '/admin/%2f%2fevil.test', '/administrator', 'https://evil.test']) {
    expect(safeReturnPath(path, '/admin', '/admin')).toBe('/admin');
  }
});
