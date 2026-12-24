# Layered Architecture

A **layered architecture diagram** (also "layer diagram"; the SEI's *Documenting Software Architectures* calls it a layered view) is a [Layer stack](type-layers.md) whose bands hold real components. The vertical bars for cross-cutting concerns are a "layers with a sidecar" variant.

**Best for:** one server or app, showing which package sits in which layer, which way dependencies point, and what cuts across every layer.

**Use something else when:** the bands hold no components ([Layer stack](type-layers.md)); connections matter more than layers ([Architecture](type-architecture.md)); package edges or cycles are the point ([Dependency graph](type-dependency.md)); the question is where it runs ([Deployment](type-deployment.md)).

**Start from** `assets/example-layered-architecture.html`: copy it, then replace the content. Do not redraw the geometry from scratch.

## 1. Read the code first

Build this inventory before drawing. Take it from imports and the entry point, not from folder names or a README.

| Collect | Where from |
|---|---|
| Layers, top to bottom | Callers above callees: clients, interface, application, domain, data access, database. Use the repo's own layers and drop any it lacks |
| Components per layer | Real packages or modules, with their path |
| Direction | Each layer's imports |
| Exceptions | Every import that points up, and every call that skips a layer |
| Cross-cutting | Code used by most layers: telemetry, wiring, config |
| Focal layer | The one the reader should remember, usually the domain |

## 2. Layout

Reference geometry, `viewBox="0 0 1280 732"`. All coordinates stay on the 4px grid.

| Part | Geometry | Treatment |
|---|---|---|
| Layer tag | x 40, 120 wide plus a 16px point on the right, band height | `input`; `focal` on the focal layer. Holds `L1`, the layer name, and a mono note |
| Band | x 192, 808 wide, 84 high, 12 gap, first at y 40 | `ink @ 0.03` fill, hairline stroke; `focal` on the focal layer |
| Component | 16 inside the band's sides, 14 from its top, 56 high, 12 to 16 between peers | `backend`; clients use `input` |
| Database | Cylinder, 60 high, under its adapter | `store` |
| Sidecar bar | x 1016 and x 1136, 104 wide | `muted @ 0.06` fill, `soft` stroke dashed `4,3` |
| Callout | Two lines, italic serif, 32 below the last band | States the dependency rule and names every exception |
| Legend | Bottom strip, under a hairline | Only the treatments used |

With `n` layers the last band ends at `28 + 96n`; move the callout, legend, and `viewBox` height with it. With no sidecar, widen the bands to x 1240. With one, use the x 1136 slot and widen the bands to x 1120.

- **Width carries meaning.** A component that serves everything above it spans the band. Put a component under the ones that use it, so columns line up (adapter above its database).
- **A sidecar covers exactly the layers it touches.** Start and end it on band edges.
- **Component text:** name in sans, then one or two mono lines: path first, then what it does. Check that the longest line fits the box.

## 3. Dependencies

- Position states the default rule: each layer depends on the ones below it. Do not draw those arrows.
- Draw an arrow only for an exception, dashed `4,3`, from the importer to the imported, with a short label such as `TYPES`.
- An exception that would cross an unrelated box goes in the callout instead.
- In a ports-and-adapters codebase the domain sits mid-stack and data access imports it. That upward import is an exception, so draw it.

## 4. Budget

Replaces the universal 9-node limit for this type only.

| Limit | Max |
|---|---|
| Layers | 6 |
| Components per layer | 5 |
| Components in total | 18 |
| Sidecar bars | 2 |
| Exception arrows | 3 |
| Focal layers | 1 (its tag and band count as one) |

Over budget: merge components that always travel together, then split into an overview and a detail diagram.

## 5. Check

1. Run `scripts/self_check.py` and `scripts/verify_geometry.py` on the file, and fix every finding.
2. Render it and look (SKILL.md section 10). Text inside every box, equal band gaps, sidecars ending on band edges.
3. Compare against the code: every component exists at the path shown, and every upward or layer-skipping import is an arrow or is in the callout.

## Anti-patterns

- An arrow between every pair of layers.
- "Each layer depends only on the one below" when the code skips layers.
- A cross-cutting concern drawn as a layer.
- Layers copied from a textbook that the repo does not have.
- Request steps in time order (use [Sequence](type-sequence.md)).

## Example

- `assets/example-layered-architecture.html` — minimal light: a Go server with six layers, two sidecars, and one exception arrow
