import { describe, expect, it } from 'vitest';
import { initWorkspaceNotifications } from '../src/assets/scripts/2026/workspace-notifications.js';
import { inviteMember } from '../src/assets/scripts/2026/workspace-store.js';

describe('workspace notifications', () => {
  it('updates the three most recent links and renders member input as text', () => {
    const list = document.createElement('div');
    const unsubscribe = initWorkspaceNotifications(list);
    try {
      expect(list.querySelector('.dd-avatar').textContent).toBe('JD');
      inviteMember({ name: '<em>Demo</em>', email: 'demo@example.com' });
      const links = [...list.querySelectorAll('a')];
      expect(links).toHaveLength(3);
      expect(links[0].textContent).toContain('<em>Demo</em>');
      expect(links[0].querySelector('em')).toBeNull();
      expect(links.every(link => link.getAttribute('href') === 'workspace.html#activity')).toBe(true);
      expect(Date.parse(links[0].querySelector('time').dateTime)).toBeGreaterThan(0);
    } finally {
      unsubscribe();
    }
  });
});
