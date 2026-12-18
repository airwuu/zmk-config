# UI guidelines

Apply these rules to every current and future component in the keymap viewer.

## Direction

Use soft dark minimalism: tonal surfaces, rounded shapes, generous space, and concise conversational explanations. Keep the physical keyboard central. Show secondary information on demand. This is a read-only viewer; do not imply that inspecting a key sends commands to hardware.

## Tokens and components

Use the CSS custom properties in `public/style.css`; extend those tokens instead of introducing competing values.

| Role | Value |
| --- | --- |
| Canvas | `#212121` |
| Surface | `#2B2B2B` |
| Raised surface | `#333333` |
| Hover | `#3B3B3B` |
| Selected | `#464646` |
| Primary text | `#F2F2F2` |
| Secondary text | `#B5B5B5` |
| Key corners | 14px |
| Panel corners | 20px |
| Buttons, tabs, search | Pill radius |
| Spacing | 4px scale; panel padding 16–24px |
| Motion | 160–220ms; honor reduced motion |

Separate surfaces with tone and spacing. Avoid decorative borders, key bevels, gradients, and ornamental effects. Reserve subtle shadows for floating panels. Visible focus outlines are required.

Use system sans-serif with regular and medium weights. Controls and explanations use 14px, metadata 12px, and primary key legends 17px. Compact secondary legends may use 11px. Reserve monospace for raw bindings.

Keep one primary task visible: exploring mappings. Layer controls form a centered pill group. Icon controls are circular with accessible names. Search and utility actions live in the options panel. Key explanations lead with actions, followed by precise behavior and timing; raw bindings belong in a disclosure.

## Interaction and responsive behavior

- Support hover, selected, focus, disabled, loading, empty, and error states. Never use color alone for meaningful state.
- Maintain at least 44px targets for keys and primary controls. Preserve physical key geometry; use horizontal scrolling instead of shrinking keys on narrow screens. Show a scroll hint only when needed.
- Anchor desktop key details near their key and clamp them to the viewport. Below 600px, use a bottom sheet with its own scrolling and a visible close control.
- Keep layer tabs keyboard navigable. Move focus into opened details, support Escape, and return focus to the triggering key when closed.
- Announce status updates without interrupting interaction. Keep existing mappings visible while refreshing; expose a retry action on failure.
- Meet WCAG AA text contrast and provide clear keyboard focus. Reduced search matches may be visually dimmed but must become readable on focus or hover.

## Copy and validation

Write direct sentences: “Tap for A. Hold for Shift.” Keep timing, interruption rules, and inherited-layer caveats accurate. Avoid implementation jargon except in explicit technical disclosures.

Review default, selected-key, options, search/no-match, loading, and failure states at 1440×900, 768×1024, 390×844, and 320×568. Check keyboard navigation, focus return, reduced motion, scrolling, and viewport-edge placement after layout changes. No framework or runtime dependency is needed for presentation changes.
