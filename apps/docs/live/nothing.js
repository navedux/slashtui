// Stands in for what a page has no use for: hooks for the end of a process, and developer tools.
const nothing = () => () => {};
export {nothing as default, nothing as onExit};
