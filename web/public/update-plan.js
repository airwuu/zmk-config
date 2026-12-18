export function updatePlan(prepared, keymap, behaviors) {
  if (!prepared) return { mode: null, reason: 'Checking profile…', changes: [] };
  if (!keymap) return { mode: null, reason: 'Connect the left half to compare mappings.', changes: [] };
  if (prepared.layers.length !== keymap.length || prepared.layers.some((l, i) => l.length !== keymap[i].bindings.length)) return { mode: 'firmware', reason: 'The keyboard layout differs from this profile.', changes: [] };
  const changes = [];
  for (let l = 0; l < prepared.layers.length; l++) for (let k = 0; k < prepared.layers[l].length; k++) {
    const wanted = prepared.layers[l][k], candidates = behaviors.filter(b => b.name === wanted.name);
    if (candidates.length !== 1) return { mode: 'firmware', reason: wanted.name.startsWith('Profile ') ? 'Hold timing changed.' : 'This profile needs a behavior that is not available on the keyboard.', changes: [] };
    const behavior = candidates[0], binding = { id: behavior.id, params: wanted.params }, actual = keymap[l].bindings[k];
    if (binding.id === actual.id && binding.params.every((p, i) => p === actual.params[i])) continue;
    if (!behavior.writable) return { mode: 'firmware', reason: 'This behavior needs a firmware update before it can be changed live.', changes: [] };
    changes.push({ layer: keymap[l].id, position: k, binding });
  }
  return { mode: changes.length ? 'mappings' : null, reason: changes.length ? 'These changes can be applied live.' : 'No pending changes.', changes };
}
