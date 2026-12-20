import { test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(),
}));

import App from './App';

test('renders login form on initial load', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: /join/i })).toBeInTheDocument();
});
