const header = document.querySelector<HTMLElement>('.site-header');
const resources = header?.querySelector<HTMLElement>('.resources');
const resourcesTrigger =
  resources?.querySelector<HTMLButtonElement>('.resources-trigger');
const resourcesMenu = resources?.querySelector<HTMLElement>('#resources-menu');
const menuToggle = header?.querySelector<HTMLButtonElement>('.menu-toggle');
const drawer = header?.querySelector<HTMLDialogElement>('#nav-drawer');
const drawerPanel = drawer?.querySelector<HTMLElement>('.nav-drawer-panel');
const mobileResources = drawer?.querySelector<HTMLElement>('.mobile-resources');
const mobileResourcesToggle = drawer?.querySelector<HTMLButtonElement>(
  '.mobile-resources-toggle',
);
const wideLayout = matchMedia('(min-width: 961px)');
const anchorPositioning =
  CSS.supports('position-anchor', '--resources-trigger') &&
  CSS.supports('position-area', 'block-end span-inline-end');

if (
  resources &&
  resourcesTrigger &&
  resourcesMenu &&
  menuToggle &&
  drawer &&
  drawerPanel &&
  mobileResources &&
  mobileResourcesToggle
) {
  let previewOpen = false;
  let pinned = false;
  let closeTimer = 0;

  const clearCloseTimer = () => {
    window.clearTimeout(closeTimer);
  };

  const positionResourcesMenu = () => {
    const triggerRect = resourcesTrigger.getBoundingClientRect();
    const menuRect = resourcesMenu.getBoundingClientRect();
    const margin = 8;
    const left = Math.max(
      margin,
      Math.min(
        triggerRect.right - menuRect.width,
        window.innerWidth - menuRect.width - margin,
      ),
    );
    const top = Math.min(
      triggerRect.bottom + margin,
      window.innerHeight - menuRect.height - margin,
    );
    resourcesMenu.style.left = `${left}px`;
    resourcesMenu.style.top = `${Math.max(margin, top)}px`;
  };

  const syncResourcesLayout = () => {
    if (wideLayout.matches) {
      if (drawer.open) drawer.close();
      resources.append(resourcesMenu);
      resourcesMenu.removeAttribute('hidden');
      resourcesMenu.setAttribute('popover', 'auto');
      mobileResourcesToggle.setAttribute('aria-expanded', 'false');
      return;
    }

    if (resourcesMenu.matches(':popover-open')) resourcesMenu.hidePopover();
    resourcesMenu.removeAttribute('popover');
    resourcesMenu.hidden = true;
    resourcesMenu.style.removeProperty('left');
    resourcesMenu.style.removeProperty('top');
    mobileResources.append(resourcesMenu);
    resourcesTrigger.setAttribute('aria-expanded', 'false');
    mobileResourcesToggle.setAttribute('aria-expanded', 'false');
  };

  resourcesMenu.addEventListener('toggle', () => {
    const open = resourcesMenu.matches(':popover-open');
    resourcesTrigger.setAttribute('aria-expanded', String(open));
    if (open && !anchorPositioning) positionResourcesMenu();
    if (!open) {
      clearCloseTimer();
      previewOpen = false;
      pinned = false;
    }
  });

  resources.addEventListener('pointerenter', (event) => {
    if (
      !wideLayout.matches ||
      !matchMedia('(hover: hover)').matches ||
      event.pointerType === 'touch' ||
      pinned
    )
      return;

    clearCloseTimer();
    if (resourcesMenu.matches(':popover-open')) return;
    previewOpen = true;
    const showPopoverWithSource = resourcesMenu.showPopover as unknown as (
      this: HTMLElement,
      options: { source: HTMLElement },
    ) => void;
    showPopoverWithSource.call(resourcesMenu, {
      source: resourcesTrigger,
    });
  });

  resources.addEventListener('pointerleave', (event) => {
    if (
      !wideLayout.matches ||
      !matchMedia('(hover: hover)').matches ||
      event.pointerType === 'touch'
    )
      return;

    clearCloseTimer();
    closeTimer = window.setTimeout(() => {
      if (
        pinned ||
        resources.matches(':hover') ||
        resourcesMenu.matches(':hover')
      )
        return;

      previewOpen = false;
      if (resourcesMenu.matches(':popover-open')) resourcesMenu.hidePopover();
    }, 120);
  });

  resourcesTrigger.addEventListener('click', (event) => {
    if (!wideLayout.matches) return;
    if (resourcesMenu.matches(':popover-open') && previewOpen && !pinned) {
      event.preventDefault();
      pinned = true;
      previewOpen = false;
      clearCloseTimer();
      return;
    }

    pinned = !resourcesMenu.matches(':popover-open');
    previewOpen = false;
  });

  resources.addEventListener('focusout', () => {
    window.setTimeout(() => {
      if (!wideLayout.matches) return;
      if (resources.contains(document.activeElement)) return;
      previewOpen = false;
      pinned = false;
      if (resourcesMenu.matches(':popover-open')) resourcesMenu.hidePopover();
    });
  });

  const syncDrawerExpandedState = () => {
    menuToggle.setAttribute('aria-expanded', String(drawer.open));
  };

  drawer.addEventListener('toggle', syncDrawerExpandedState);

  drawer.addEventListener('close', () => {
    syncDrawerExpandedState();
    if (!wideLayout.matches) {
      mobileResourcesToggle.setAttribute('aria-expanded', 'false');
      resourcesMenu.hidden = true;
    }
  });

  if (!('command' in HTMLButtonElement.prototype)) {
    menuToggle.addEventListener('click', () => {
      if (wideLayout.matches || drawer.open) return;
      drawer.showModal();
      syncDrawerExpandedState();
    });
    drawer
      .querySelector<HTMLButtonElement>('.nav-drawer-close')
      ?.addEventListener('click', () => drawer.close());
  }

  drawer.querySelectorAll('nav a').forEach((link) => {
    link.addEventListener('click', () => {
      if (drawer.open) drawer.close();
    });
  });

  mobileResourcesToggle.addEventListener('click', () => {
    const expanded =
      mobileResourcesToggle.getAttribute('aria-expanded') !== 'true';
    mobileResourcesToggle.setAttribute('aria-expanded', String(expanded));
    resourcesMenu.hidden = !expanded;
  });

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    let startedOutside = false;
    const outsidePanel = (event: PointerEvent) => {
      const rect = drawerPanel.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    drawer.addEventListener('pointerdown', (event) => {
      startedOutside = outsidePanel(event);
    });
    drawer.addEventListener('pointerup', (event) => {
      if (startedOutside && outsidePanel(event) && drawer.open) drawer.close();
      startedOutside = false;
    });
    drawer.addEventListener('pointercancel', () => {
      startedOutside = false;
    });
  }

  wideLayout.addEventListener('change', () => {
    if (resourcesMenu.matches(':popover-open')) resourcesMenu.hidePopover();
    syncResourcesLayout();
  });

  syncResourcesLayout();

  window.addEventListener('resize', () => {
    if (!anchorPositioning && resourcesMenu.matches(':popover-open'))
      positionResourcesMenu();
  });
}
