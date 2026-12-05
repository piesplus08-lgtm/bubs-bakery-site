# Bubs Bakery website

Homemade fried pies at the Carroll County Fair, Milledgeville, Illinois.

The whole site is `index.html`. Everyday edits live in the **EDIT HERE** block near the bottom of that file:

- `square6` / `square12`: Square checkout links for the frozen 6-pack and 12-pack.
- `FOTD`: the Flavors of the Day for each day of the fair.
- Menu lists (`PIES`, `SNACKS`, `DRINKS`, `BAKERY`): set `show:false` to hide an item, or `photo:"photos/name.jpg"` to show a photo.

Fair dates are worked out automatically (first full week of August, Tuesday to Saturday). Online frozen-pack orders open a week before the fair.

Flavor votes are collected with Netlify Forms (form name `flavor-vote`).

## Frozen-pack ordering (Square)

The flavor picker sends the order to `netlify/functions/checkout.mts`, which creates a Square checkout link with the flavor mix in the item note. It needs these Netlify environment variables (Functions scope):

- `SQUARE_ACCESS_TOKEN`: Square production access token (mark it secret).
- `SQUARE_LOCATION_ID`: the Square location that takes the orders.
- Optional: `SQUARE_ENV=sandbox` for test payments, `ORDERS_FORCE_OPEN=true` to allow orders outside the one-week window.

Prices are set in the function (6-pack $30, 12-pack $55), not in the page.
