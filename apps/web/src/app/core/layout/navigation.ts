import {
  type LucideIcon,
  LucideActivity,
  LucideChartNoAxesGantt,
  LucideClipboardList,
  LucideClock,
  LucideFileText,
  LucideHouse,
  LucideImages,
  LucideLightbulb,
  LucideNotebookPen,
  LucideRoute,
  LucideSearch,
  LucideSettings,
  LucideSmartphone,
  LucideStethoscope,
  LucideTestTube,
  LucideUser,
} from '@lucide/angular';

export interface NavItem {
  id: string;
  path: string;
  /** Full label: sidebar, page title. */
  labelKey: string;
  /** Short label for the mobile tab bar. */
  tabKey?: string;
  icon: LucideIcon;
}

/**
 * docs/ux/02-navigation.md: five primary destinations, the same on every
 * device (consult in the middle on mobile); secondary screens one level down.
 */
export const PRIMARY_NAV: readonly NavItem[] = [
  {
    id: 'overview',
    path: '/',
    labelKey: 'nav.overview',
    tabKey: 'nav.tab.overview',
    icon: LucideHouse,
  },
  {
    id: 'documents',
    path: '/documents',
    labelKey: 'nav.documents',
    tabKey: 'nav.tab.documents',
    icon: LucideFileText,
  },
  {
    id: 'consult',
    path: '/consult',
    labelKey: 'nav.consult',
    tabKey: 'nav.tab.consult',
    icon: LucideStethoscope,
  },
  {
    id: 'measurements',
    path: '/measurements',
    labelKey: 'nav.measurements',
    tabKey: 'nav.tab.measurements',
    icon: LucideActivity,
  },
  {
    id: 'labs',
    path: '/labs',
    labelKey: 'nav.labs',
    tabKey: 'nav.tab.labs',
    icon: LucideTestTube,
  },
];

export const SECONDARY_NAV: readonly NavItem[] = [
  { id: 'search', path: '/search', labelKey: 'nav.search', icon: LucideSearch },
  {
    id: 'insights',
    path: '/insights',
    labelKey: 'nav.insights',
    icon: LucideLightbulb,
  },
  {
    id: 'timeline',
    path: '/timeline',
    labelKey: 'nav.timeline',
    icon: LucideChartNoAxesGantt,
  },
  {
    id: 'symptoms',
    path: '/symptoms',
    labelKey: 'nav.symptoms',
    icon: LucideNotebookPen,
  },
  {
    id: 'reminders',
    path: '/reminders',
    labelKey: 'nav.reminders',
    icon: LucideClock,
  },
  {
    id: 'visit',
    path: '/visit',
    labelKey: 'nav.visit',
    icon: LucideClipboardList,
  },
  { id: 'photos', path: '/photos', labelKey: 'nav.photos', icon: LucideImages },
  { id: 'rehab', path: '/rehab', labelKey: 'nav.rehab', icon: LucideRoute },
  {
    id: 'devices',
    path: '/devices',
    labelKey: 'nav.devices',
    icon: LucideSmartphone,
  },
  {
    id: 'profile',
    path: '/profile',
    labelKey: 'nav.profile',
    icon: LucideUser,
  },
  {
    id: 'settings',
    path: '/settings',
    labelKey: 'nav.settings',
    icon: LucideSettings,
  },
];

export function findNavItem(id: string): NavItem | undefined {
  return [...PRIMARY_NAV, ...SECONDARY_NAV].find((item) => item.id === id);
}
