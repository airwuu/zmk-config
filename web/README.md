# Eyelash keymap viewer

Run with Node.js 20 or newer; no dependency installation is needed:

```sh
cd web
npm run dev
```

Open http://localhost:5173. Set `PORT=5174 npm run dev` to use another port.

The viewer reads `config/eyelash_corne.keymap` and the shield's physical layout directly on each API request. Use **Reload** after changing those files. Select a layer, search mappings, and select a key to inspect its actions and raw ZMK binding. The physical map scrolls horizontally on narrow screens. All keys are accessible by keyboard; layer buttons also support arrow keys.

This first version is a read-only view of the repository, not the keyboard's live ZMK Studio state. Transparent keys preview the base layer. Actual firmware resolves them through the active layer stack. Behavior descriptions reflect this repository's custom implementation and timings. The parser handles the explicit bindings used here, not arbitrary preprocessed DTS files. Physical position counts are validated against every layer.

The UI includes the encoder bindings and power-off combo. It does not connect to hardware or write firmware. The UI uses local system fonts.

## UI development

Follow [UI_GUIDELINES.md](UI_GUIDELINES.md) for the shared visual system, component behavior, accessibility, and responsive checks. [AGENTS.md](AGENTS.md) applies these instructions to future UI work. Key details appear beside the selected key on desktop and in a bottom sheet on mobile. Raw bindings are available in the details disclosure.

## Applying profiles

The editor now includes Left/Right update-status pills and an Apply menu. Click a
half pill for connection options. Green means an authorized Studio connection
(left) or an explicitly identified, mounted UF2 bootloader drive; gray means that
half is unavailable for updates. Pairing the halves wirelessly does not make the
right half writable from the computer.

Use Chrome/Edge with Web Serial for live updates. Connect the left half first so
the editor can compare the selected profile against the keyboard. The Apply menu
enables only the necessary operation: **Mappings only** saves supported binding
changes and reads them back; **Apply firmware** builds the profile when behavior
support or hold timing requires it. Profiles remain saved locally in the browser.
Only the left half needs updating for the profile changes supported by this editor.

Firmware builds require the existing local ZMK checkout in `.local/zmk-build`,
`cpp`, and Docker access. They run from an isolated snapshot in `.local/web-apply`.
After the build, put the left half into bootloader mode, identify its mounted UF2
drive, and choose Flash left half. Reconnect through Studio for verification.
Bootloader discovery currently supports Linux mounted FAT volumes. The generated
firmware clears saved Studio keymap overrides once for each new profile revision,
so they cannot mask the compiled profile; Bluetooth bonds are preserved.

The browser protocol and converter are pinned to this repository's ZMK checkout.
A firmware build may be needed once to add live-edit metadata for Auto Symbol.
The right pill can identify a right bootloader, but profile updates are written to
the left only. A firmware transfer is reported separately from verified readback.
