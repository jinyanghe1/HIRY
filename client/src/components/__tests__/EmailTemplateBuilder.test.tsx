import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../../api';
import { API_ROUTES } from '../../api-routes';
import EmailTemplateBuilder from '../EmailTemplateBuilder';

// Mock dependencies
vi.mock('../../api');
vi.mock('react-beautiful-dnd', () => ({
  DragDropContext: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Droppable: ({ children }: { children: any }) => children({
    droppableProps: {},
    innerRef: vi.fn(),
    placeholder: null,
  }, {}),
  Draggable: ({ children }: { children: any }) => children({
    draggableProps: {},
    dragHandleProps: {},
    innerRef: vi.fn(),
  }, {}),
}));

describe('EmailTemplateBuilder', () => {
  const mockOnSuccess = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as any).mockResolvedValue({ data: [] }); // Mock placeholders
    (api.post as any).mockResolvedValue({ success: true, data: {} });
  });

  it('renders correctly with default props', () => {
    render(<EmailTemplateBuilder />);
    expect(screen.getByText('邮件编辑器')).toBeInTheDocument();
    expect(screen.getByText('保存草稿')).toBeInTheDocument();
    expect(screen.getByText('保存为模板')).toBeInTheDocument();
    expect(screen.getByText('发送邮件')).toBeInTheDocument();
    expect(screen.getByLabelText('收件人:')).toBeInTheDocument();
  });

  it('renders with prefilled data', () => {
    const prefilledData = {
      recipient_name: 'John Doe',
      recipient_email: 'john@example.com',
    };
    render(<EmailTemplateBuilder prefilledData={prefilledData} />);
    expect(screen.getByText(/John Doe/)).toBeInTheDocument();
    expect(screen.getByText(/john@example.com/)).toBeInTheDocument();
  });

  it('hides recipients when showRecipients is false', () => {
    render(<EmailTemplateBuilder showRecipients={false} />);
    expect(screen.queryByLabelText('收件人:')).not.toBeInTheDocument();
  });

  it('handles sending email', async () => {
    const recipients = [{ email: 'test@example.com', name: 'Test' }];
    render(<EmailTemplateBuilder recipients={recipients} onSuccess={mockOnSuccess} />);
    
    const sendBtn = screen.getByText(/发送邮件/);
    fireEvent.click(sendBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(`${API_ROUTES.EMAILS}/send`, expect.objectContaining({
        recipients: expect.arrayContaining([
          expect.objectContaining({ email: 'test@example.com' })
        ])
      }));
      expect(mockOnSuccess).toHaveBeenCalled();
    });
  });

  it('handles saving draft', async () => {
    render(<EmailTemplateBuilder />);
    const saveBtn = screen.getByText('保存草稿');
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(`${API_ROUTES.EMAILS}/drafts`, expect.any(Object));
    });
  });

  it('handles saving template', async () => {
    render(<EmailTemplateBuilder />);
    // Need to set name first
    const nameInput = screen.getByPlaceholderText(/模板名称/);
    fireEvent.change(nameInput, { target: { value: 'My Template' } });

    const saveBtn = screen.getByText('保存为模板');
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(`${API_ROUTES.EMAIL_TEMPLATES}`, expect.objectContaining({
        name: 'My Template'
      }));
    });
  });
});
