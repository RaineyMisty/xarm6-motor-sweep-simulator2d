(function (root) {
  const action = {
    id: 'action2',
    name: '动作二',
    steps: []
  };
  if (typeof module === 'object' && module.exports) module.exports = action;
  else (root.ACTION_PRESETS ||= []).push(action);
})(globalThis);
