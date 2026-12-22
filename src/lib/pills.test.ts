import { describe, expect, it } from 'vitest';
import { osMark, pillFamily } from './pills';

describe('pills', () => {
  it('groups protocols and tags by family regardless of case', () => {
    expect(pillFamily('HTTPS')).toBe('web');
    expect(pillFamily('WebSocket')).toBe('stream');
    expect(pillFamily('gRPC')).toBe('rpc');
    expect(pillFamily('Citrix')).toBe('enterprise');
    expect(pillFamily('PostgreSQL')).toBe('data');
    expect(pillFamily('javascript')).toBe('language');
    expect(pillFamily('ci-cd')).toBe('ops');
    expect(pillFamily('unlisted')).toBe('neutral');
  });

  it('uses brand marks only for operating systems that have one', () => {
    expect(osMark('Windows')).toBe('os-windows.svg');
    expect(osMark('macOS')).toBe('os-macos.svg');
    expect(osMark('Linux')).toBe('os-linux.png');
    expect(osMark('Browser')).toBeUndefined();
  });
});
