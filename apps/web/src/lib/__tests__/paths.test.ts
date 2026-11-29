import { describe, expect, it } from 'vitest';
import { businessPaths, HOME_PATH, lenderPaths } from '../paths';

describe('paths', () => {
  it('defines the landing home path', () => {
    expect(HOME_PATH).toBe('/');
  });

  it('builds lender portal routes and patterns', () => {
    expect(lenderPaths.root).toBe('/lenders');
    expect(lenderPaths.list).toBe('/lenders');
    expect(lenderPaths.upload).toBe('/lenders/upload');
    expect(lenderPaths.uploadStatus('d1')).toBe('/lenders/uploads/d1');
    expect(lenderPaths.uploadStatusPattern).toBe('/lenders/uploads/:id');
    expect(lenderPaths.detail('l1')).toBe('/lenders/l1');
    expect(lenderPaths.detailPattern).toBe('/lenders/:id');
    expect(lenderPaths.review('v1')).toBe('/lenders/versions/v1');
    expect(lenderPaths.reviewPattern).toBe('/lenders/versions/:id');
    expect(lenderPaths.publish('v1')).toBe('/lenders/versions/v1/publish');
    expect(lenderPaths.publishPattern).toBe('/lenders/versions/:id/publish');
  });

  it('builds business portal routes and patterns', () => {
    expect(businessPaths.root).toBe('/businesses');
    expect(businessPaths.list).toBe('/businesses');
    expect(businessPaths.create).toBe('/businesses/new');
    expect(businessPaths.detail('b1')).toBe('/businesses/b1');
    expect(businessPaths.detailPattern).toBe('/businesses/:id');
    expect(businessPaths.newApplication('b1')).toBe('/businesses/b1/applications/new');
    expect(businessPaths.newApplicationPattern).toBe('/businesses/:id/applications/new');
    expect(businessPaths.application('b1', 'a1')).toBe('/businesses/b1/applications/a1');
    expect(businessPaths.applicationPattern).toBe('/businesses/:id/applications/:appId');
  });
});
