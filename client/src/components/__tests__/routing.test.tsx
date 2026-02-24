import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, matchPath } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { APP_ROUTES, APP_ROUTE_PATHS } from '../../routes';

vi.mock('../../api', () => {
  const mockApi = {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ success: true, data: {} }),
  };

  return {
    default: mockApi,
    configApi: { getAll: vi.fn().mockResolvedValue({ data: {} }) },
    emailTemplateApi: { getList: vi.fn().mockResolvedValue({ success: true, data: [] }) },
    dashboardApi: {
      getStats: vi.fn().mockResolvedValue({
        data: {
          resumes: { total: 0, new: 0, shortlisted: 0, interview: 0, rejected: 0 },
          interviews: { total: 0, scheduled: 0, completed: 0 },
          trend: [],
          topSkills: [],
          funnel: [],
          conversionRates: {
            screenToShortlist: 0,
            shortlistToInterview: 0,
            interviewToComplete: 0,
            overall: 0,
          },
        },
      }),
    },
    activityLogApi: { getList: vi.fn().mockResolvedValue({ data: [] }) },
    jobDescriptionApi: { getList: vi.fn().mockResolvedValue({ data: [], pagination: { total: 0 } }) },
  };
});

vi.mock('../../store', () => ({
  useAppStore: () => ({
    collapsed: false,
    toggleCollapsed: vi.fn(),
    setConfigStatus: vi.fn(),
    hasEmailConfig: true,
    hasZoomConfig: true,
    hasDeepSeekConfig: true,
    hasWhisperConfig: true,
    hasAnythingLLMConfig: true,
  }),
}));

vi.mock('react-beautiful-dnd', () => ({
  DragDropContext: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Droppable: ({ children }: { children: any }) =>
    children(
      {
        droppableProps: {},
        innerRef: vi.fn(),
        placeholder: null,
      },
      {}
    ),
  Draggable: ({ children }: { children: any }) =>
    children({
      draggableProps: {},
      dragHandleProps: {},
      innerRef: vi.fn(),
    }, {}),
}));

describe('routing smoke tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders EmailSend for /email/send', () => {
    render(
      <MemoryRouter initialEntries={[APP_ROUTES.EMAIL_SEND]}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByText('邮件中心')).toBeInTheDocument();
  });

  it('redirects /emails/send to /email/send', () => {
    render(
      <MemoryRouter initialEntries={[APP_ROUTES.EMAIL_SEND_ALIAS]}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByText('邮件中心')).toBeInTheDocument();
  });

  it('redirects unknown routes to /dashboard', async () => {
    render(
      <MemoryRouter initialEntries={['/route-not-found']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText(/JD上传/)).toBeInTheDocument();
  });

  it('matches all APP_ROUTES constants with route config', () => {
    const configured = new Set(APP_ROUTE_PATHS);
    Object.values(APP_ROUTES).forEach((route) => {
      if (typeof route === 'string') {
        expect(configured.has(route)).toBe(true);
      }
    });

    const detailPath = APP_ROUTES.RESUME_DETAIL('test-id');
    expect(matchPath({ path: APP_ROUTES.RESUME_DETAIL_PATTERN, end: true }, detailPath)).not.toBeNull();
  });
});
