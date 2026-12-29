import { describe, expect, it } from 'vitest';
import { isPublicHttpUrl } from './url-validator.js';

describe('isPublicHttpUrl', () => {
  it('accepts valid public http and https URLs', () => {
    expect(isPublicHttpUrl('https://example.com')).toBe(true);
    expect(isPublicHttpUrl('http://sub.example.co.uk/path?a=1')).toBe(true);
    expect(isPublicHttpUrl('https://8.8.8.8')).toBe(true);
  });

  it('rejects non-http/https schemes and malformed URLs', () => {
    expect(isPublicHttpUrl('')).toBe(false);
    expect(isPublicHttpUrl('not-a-url')).toBe(false);
    expect(isPublicHttpUrl('ftp://example.com')).toBe(false);
    expect(isPublicHttpUrl('javascript:alert(1)')).toBe(false);
  });

  it('rejects localhost and private/reserved IP ranges', () => {
    expect(isPublicHttpUrl('http://localhost:3000')).toBe(false);
    expect(isPublicHttpUrl('http://api.localhost')).toBe(false);
    expect(isPublicHttpUrl('http://127.0.0.1:8080')).toBe(false);
    expect(isPublicHttpUrl('http://10.0.0.1')).toBe(false);
    expect(isPublicHttpUrl('http://172.16.5.4')).toBe(false);
    expect(isPublicHttpUrl('http://192.168.1.1')).toBe(false);
    expect(isPublicHttpUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isPublicHttpUrl('http://[::1]:3000')).toBe(false);
    expect(isPublicHttpUrl('http://internal-service')).toBe(false);
  });
});
