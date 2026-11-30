---
name: awesome-design-md
description: Library of 84 ready-made DESIGN.md files (design systems analysed from real sites like Linear, Stripe, Vercel, Notion, Apple, Airbnb, Spotify...). Use when the user wants a UI "like <site>", asks for a visual direction or reference style, or wants a DESIGN.md for their project.
---

# Awesome DESIGN.md

A DESIGN.md is a plain-markdown design system (colors, typography, spacing, radii, components, do/don't rules) that you read before building UI so the result stays visually consistent.

The library lives next to this file: `library/<site>/DESIGN.md` (source: VoltAgent/awesome-design-md, MIT).

## How to use

1. **Pick a reference.** If the user names a site, use `library/<site>/DESIGN.md`. Otherwise list `library/` and propose 2-3 references that fit the product (e.g. dev tool → linear.app, vercel, raycast; fintech → stripe, mercury, wise; consumer → airbnb, spotify, notion). Let the user choose.
2. **Copy it into the project root as `DESIGN.md`** (ask before overwriting an existing one). Adapt the name, brand color and anything trademark-specific (logos, proprietary fonts → closest free alternative) so the result is inspired by the reference, not a copy of another company's brand.
3. **Build from it.** Read `DESIGN.md` before writing any UI, use its tokens (colors, type scale, spacing, radii) as CSS variables / Tailwind theme, and respect its do/don't rules.
4. If the project already has a `DESIGN.md`, it wins over any library file.

Works well with `ui-ux-pro-max` (UX rules and checks) and `design-system` (token architecture).
