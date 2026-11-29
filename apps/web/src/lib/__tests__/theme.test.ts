import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { applyTheme, getTheme, setTheme, useTheme } from '../theme';

describe('setTheme', () => {
  it('saves light or dark, forgets the choice for system, and sets the dark class', () => {
    setTheme('dark');
    expect([getTheme(), document.documentElement.classList.contains('dark')]).toEqual(['dark', true]);
    setTheme('system');
    expect([localStorage.getItem('theme'), document.documentElement.classList.contains('dark')]).toEqual([null, false]);
  });
});

describe('applyTheme', () => {
  it('follows the saved theme', () => {
    localStorage.setItem('theme', 'dark');
    applyTheme();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});

describe('useTheme', () => {
  it('re-renders with the new theme when it changes', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('system');
    act(() => result.current.setTheme('dark'));
    expect(result.current).toMatchObject({ theme: 'dark', resolved: 'dark' });
  });
});
