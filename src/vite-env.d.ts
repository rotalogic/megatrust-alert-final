/// <reference types="vite/client" />

// Turned into checked records by the titik-evakuasi plugin in vite.config.ts.
declare module '*.csv' {
  const points: import('../shared/safePoints').SafePointRecord[];
  export default points;
}
