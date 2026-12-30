import legacy from '../../data/legacy-mapping.json' with { type: 'json' };

export const campusOf = campus => campus === 'matsu' ? 'matsu' : 'keelung';

export function resolveView(params, spots) {
  const old = params.get('pos');
  const requested = params.get('spot') || (Object.hasOwn(legacy.pos, old) ? legacy.pos[old] : old);
  const spot = spots.find(f => f.properties.pos === requested);
  return {
    campus: campusOf(spot ? spot.properties.campus : params.get('campus')),
    selected: spot?.properties.pos ?? null,
    notice: requested && !spot ? 'badSpot' : null,
  };
}
