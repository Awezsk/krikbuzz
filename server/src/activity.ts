export let lastVisit = Date.now();
export const touch = () => { lastVisit = Date.now(); };