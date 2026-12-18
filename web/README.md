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
