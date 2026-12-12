import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../../src/App';

describe('App (visual preview)', () => {
  it('renders the verdict sentence first, with the brand and disclaimer', () => {
    render(<App />);
    expect(screen.getByText(/Probably\./)).toBeTruthy();
    expect(screen.getByText(/likely/)).toBeTruthy();
    expect(screen.getByText(/stay above/)).toBeTruthy();
    expect(screen.getByText(/not financial advice/)).toBeTruthy();
  });
});
