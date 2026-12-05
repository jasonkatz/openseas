# 0154. A long list scrolls in itself, under what heads it

Status: Accepted. Decided with the owner, on the studio's design canvas (ADR 0152 decision 1), where the
bench's views were drawn one by one and these two were found. Builds on ADR 0153, ADR 0151 and ADR 0152.

## Context

Measure and Checks each scrolled whole. With every seed open, Measure's table pushed its strip off the
screen, and the strip is what the table is read against. With many scenarios, Checks' tiles went the same
way, and the tiles are what says how the project stands.

## Decision

1. **Measure's table scrolls in itself.** Every seed opens in the room the strip leaves in the stage, with
   its header held at its top. The bar, the strip and the foot never scroll away while there is room for a
   few rows under them.
2. **The table can show only the seeds out of order,** the ones where a simpler bot scored more than a
   stronger one, by a switch beside its name that counts them.
3. **A seed picked in the table is lit on the strip.** Pressing a seed's name rings its three rounds, joins
   them with a line and dims the rest, and pressing it again lets go. A score pressed still opens that round
   as a take, and so does a dot.
4. **Checks' tiles stand, and its lines scroll under them,** worst first as before.

## Consequences

- The table is a button and a box, no longer a `details`, since a box that gives way to its neighbours
  cannot be one.
- A run played again lets go of the seed picked.
