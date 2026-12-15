let routeHistory: string[] = [];

export const pushRoute = (name: string) => {
  if (routeHistory[routeHistory.length - 1] !== name) {
    routeHistory.push(name);
  }
};

export const popRoute = () => {
  routeHistory.pop(); // remove current
  return routeHistory[routeHistory.length - 1];
};

export const resetHistory = () => {
  routeHistory = [];
};
