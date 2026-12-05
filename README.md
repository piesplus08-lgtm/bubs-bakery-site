# Bubs Bakery website

Homemade fried pies at the Carroll County Fair, Milledgeville, Illinois.

The whole site is `index.html`. Everyday edits live in the **EDIT HERE** block near the bottom of that file:

- `square6` / `square12`: Square checkout links for the frozen 6-pack and 12-pack.
- `FOTD`: the Flavors of the Day for each day of the fair.
- Menu lists (`PIES`, `SNACKS`, `DRINKS`, `BAKERY`): set `show:false` to hide an item, or `photo:"photos/name.jpg"` to show a photo.

Fair dates are worked out automatically (first full week of August, Tuesday to Saturday). Online frozen-pack orders open a week before the fair.

Flavor votes are collected with Netlify Forms (form name `flavor-vote`).
