import { readJsonAttribute } from '@/lib/json';
import { describe, expect, it } from 'vitest';
import { messages } from '@/i18n/messages';
import { demoLabels, hike, readDemoLabels, votes } from '@/lib/demo';
import { parkingBar, plotProfile, profileReading, voteBars, wasteNames } from '@/lib/demo-visual';

const labels = demoLabels(messages.en);

describe('visual demo answers', () => {
  it('draws no bar when a car park does not report its size', () => {
    const [known, unknown, silent] = [
      { name: 'Aeschen', free: 40, total: 80 },
      { name: 'Post Basel', free: 77, total: null },
      { name: 'Messe', free: null, total: null },
    ].map((carPark) => parkingBar(carPark, labels));
    expect(known).toMatchObject({ percent: 50, value: '40 / 80 free' });
    expect(unknown).toMatchObject({ percent: null, value: '77 free' });
    expect(silent).toMatchObject({ percent: null, value: '— free' });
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
    const profile = {
      distance: 200,
      ascent: 20,
      descent: 0,
      points: [
        [0, 1000],
        [200, 1020],
      ],
    } as const;
    expect(profileReading(profile, 1, 'en')).toEqual(['1,020 m', '0.2 km', '+10%']);
    expect(profileReading(profile, 0, 'en')).toEqual(['1,000 m', '0 km', '0%']);
  });

  it('draws a level route without dividing by zero', () => {
    const level = {
      distance: 100,
      ascent: 0,
      descent: 0,
      points: [
        [0, 500],
        [100, 500],
      ],
    } as const;
    for (const { y } of plotProfile(level).points) expect(Number.isFinite(y)).toBe(true);
  });
});

it('decodes the prerendered labels without failing if their attribute is malformed', () => {
  expect(readDemoLabels(readJsonAttribute(JSON.stringify(labels)))).toEqual(labels);
  expect(readDemoLabels(readJsonAttribute('{'))).toBeUndefined();
  expect(readDemoLabels(readJsonAttribute('{"checked":"Checked"}'))).toBeUndefined();
});
