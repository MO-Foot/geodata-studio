import { describe, expect, it } from 'vitest';
import { linksForIndicator } from './expertLinks';

describe('siti degli esperti per indicatore', () => {
  it('propone siti pertinenti', () => {
    const ids = (name: string, topics: string[], provider = 'worldbank') =>
      linksForIndicator({ name, topics, provider: provider as never }).map((l) => l.id);
    expect(ids('Renewable energy consumption (% of total final energy consumption)', ['Energy & Mining', 'Environment'])).toContain('datec');
    expect(ids('Densità della popolazione (Cantoni e Comuni)', ['Svizzera', 'Popolazione e densità'], 'bfs')).toContain('ti-dt');
    expect(ids('Poverty headcount ratio at $3.00 a day', ['Poverty'])).toContain('unric-agenda2030');
  });
});
