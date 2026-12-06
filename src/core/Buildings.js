// How far back each building goes in 3D (the 2D drawing is only a flat front).
export const depthOf = (key) => (/station/.test(key) ? 40 : 56);
