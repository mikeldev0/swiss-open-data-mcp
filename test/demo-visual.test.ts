import { readJsonAttribute } from '@/lib/json';
import { describe, expect, it } from 'vitest';
import { messages } from '@/i18n/messages';
import { demoLabels, hike, parking, readDemoLabels, votes } from '@/lib/demo';
import { parkingBar, plotProfile, profileReading, voteBars, wasteNames } from '@/lib/demo-visual';

const labels = demoLabels(messages.en);

describe('visual demo answers', () => {
  it('draws no bar when a car park does not report its size', () => {
    const [known, , unknown] = parking.rows.map((row) => parkingBar(row, labels));
    expect(known).toMatchObject({ percent: (231 / 287) * 100, value: '231 / 287 free' });
    expect(unknown).toMatchObject({ percent: null, value: '77 free' });
  });

  it('translates every waste kind of the demo postcode and keeps unknown ones', () => {
    const spanish = demoLabels(messages.es);
    expect(wasteNames(['paper', 'waste', 'mobile', 'special'], spanish)).toBe(
      'Papel · Bolsas de basura · Punto limpio móvil · Residuos especiales',
    );
    expect(wasteNames(['new_kind'], spanish)).toBe('new_kind');
  });

  it('names every recorded proposal and shows its outcome', () => {
    const bars = voteBars(votes.rows, labels, 'en');
    expect(bars.map((bar) => bar.label)).not.toContainEqual(expect.stringMatching(/^\d+$/));
    expect(bars.at(-1)).toMatchObject({ value: '68.7% · accepted', tone: 'good' });
  });

  it('scales the profile to round axes that contain it', () => {
    const plot = plotProfile(hike.answer);
    expect(plot.points).toHaveLength(hike.answer.points.length);
    expect(plot.points[0]?.x).toBe(0);
    expect(plot.points.at(-1)?.x).toBe(100);
    for (const { y } of plot.points) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
    const heights = plot.elevations.map(({ value }) => value);
    expect(heights.length).toBeGreaterThanOrEqual(3);
    expect(heights.length).toBeLessThanOrEqual(8);
    expect(heights.every((value) => value % 50 === 0)).toBe(true);
    expect(plot.distances.map(({ value }) => value)).toEqual([0, 2000, 4000, 6000]);
  });

  it('reads one point with the slope that leads up to it', () => {
    expect(profileReading(hike.answer, 1, 'en')).toEqual(['1,032 m', '0.2 km', '-9%']);
    expect(profileReading(hike.answer, 0, 'en')).toEqual(['1,049 m', '0 km', '0%']);
  });
});

it('decodes the prerendered labels without failing if their attribute is malformed', () => {
  expect(readDemoLabels(readJsonAttribute(JSON.stringify(labels)))).toEqual(labels);
  expect(readDemoLabels(readJsonAttribute('{'))).toBeUndefined();
  expect(readDemoLabels(readJsonAttribute('{"checked":"Checked"}'))).toBeUndefined();
});
