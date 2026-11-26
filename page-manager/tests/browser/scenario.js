// Every test, in the order they're defined
export const areas = [];

export function area(name, description)
{
	areas.push({ name, description, scenarios: [] });
}

// id: unique. Matches a defect in ARCHITECTURE.md where there is one
// title: what should happen
// why: what it's about and why it matters
// now: what happened instead when this was written, for tests of known defects
// steps: see steps.js
export function scenario({ id, title, why, now, steps })
{
	if (areas.some(a => a.scenarios.some(s => s.id == id)))
		throw new Error(`There is already a scenario called ${id}`);
	areas[areas.length - 1].scenarios.push({ id, title, why, now, steps });
}
