import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CHIPS, type Chip } from '@cw/model';
import { describe, expect, it, vi } from 'vitest';
import { CHIP_LABEL, SituationChips } from './SituationChips';

const ALL: Chip[] = [...CHIPS];

const buttons = () => within(screen.getByRole('group', { name: 'Situation' })).getAllByRole('button');

describe('SituationChips', () => {
  it('renders nothing when no chip is available', () => {
    const { container } = render(<SituationChips available={[]} on={['ally-hurt']} onToggle={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows a toggle for each chip, named as the player would say it', () => {
    render(<SituationChips available={ALL} on={[]} onToggle={() => {}} />);
    expect(buttons().map((b) => b.textContent)).toEqual(['Ally is hurt', "I'm in trouble", 'Lots of enemies']);
    expect(screen.getByRole('button', { name: 'Ally is hurt' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "I'm in trouble" })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lots of enemies' })).toBeInTheDocument();
    expect(CHIP_LABEL).toEqual({ 'ally-hurt': 'Ally is hurt', 'in-trouble': "I'm in trouble", 'many-enemies': 'Lots of enemies' });
  });

  it('shows only the chips that are available, in the order given', () => {
    render(<SituationChips available={['many-enemies', 'ally-hurt']} on={[]} onToggle={() => {}} />);
    expect(buttons().map((b) => b.textContent)).toEqual(['Lots of enemies', 'Ally is hurt']);
    expect(screen.queryByRole('button', { name: "I'm in trouble" })).toBeNull();
  });

  it('says which chips are on', () => {
    render(<SituationChips available={ALL} on={['in-trouble']} onToggle={() => {}} />);
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
  });

  it('does not show a chip that is on but not available', () => {
    render(<SituationChips available={['in-trouble']} on={['ally-hurt', 'in-trouble']} onToggle={() => {}} />);
    expect(buttons().map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([["I'm in trouble", 'true']]);
  });

  it('tells the caller which chip was tapped, whether it is on or off', async () => {
    const onToggle = vi.fn();
    render(<SituationChips available={ALL} on={['ally-hurt']} onToggle={onToggle} />);
    await userEvent.click(screen.getByRole('button', { name: 'Lots of enemies' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ally is hurt' }));
    expect(onToggle.mock.calls).toEqual([['many-enemies'], ['ally-hurt']]);
  });

  it('gives every chip a tap target of full height', () => {
    render(<SituationChips available={ALL} on={['ally-hurt']} onToggle={() => {}} />);
    for (const button of buttons()) {
      expect(button).toHaveClass('min-h-11');
      expect(button).toHaveAttribute('type', 'button');
    }
  });
});
