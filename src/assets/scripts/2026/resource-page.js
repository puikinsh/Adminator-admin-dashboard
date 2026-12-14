import '../../styles/2026/_resource-page.scss';
import { createResourceController } from './resource-controller.js';

export function initResourcePage(host) {
  if (!host || host.dataset.ready) return;
  const controller = createResourceController(host);
  const refresh = () => controller.load(host.dataset);
  const button = host.closest('main')?.querySelector('[data-resource-refresh]');
  button?.addEventListener('click', refresh);
  host.dataset.ready = 'true';
  refresh();
  return () => {
    controller.cancel();
    button?.removeEventListener('click', refresh);
    delete host.dataset.ready;
  };
}
