import { describe, it, expect } from 'vitest';
import { currentNavHref } from './nav.js';

const HREFS = ['/', '/work/', '/about/', '/living-portrait/', '/contact/'];

describe('currentNavHref', () => {
  it('matches a page exactly', () => expect(currentNavHref('/about/', HREFS)).toBe('/about/'));
  it('treats an era page as Work', () => expect(currentNavHref('/work/the-age-of-gods/', HREFS)).toBe('/work/'));
  it('ignores a missing trailing slash', () => expect(currentNavHref('/work', HREFS)).toBe('/work/'));
  it('does not treat a lookalike path as Work', () => expect(currentNavHref('/workshop/', HREFS)).toBeNull());
  it('only marks Home on the home page', () => {
    expect(currentNavHref('/', HREFS)).toBe('/');
    expect(currentNavHref('/contact/thanks/', HREFS)).toBe('/contact/');
    expect(currentNavHref('/nope/', HREFS)).toBeNull();
  });
});
