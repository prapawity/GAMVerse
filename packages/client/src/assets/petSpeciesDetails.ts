import type { AvatarBox } from "./heroAvatars";

/** Species features use the same rigid bones as the base pet so walking and 2D portraits keep them attached. */
export function petSpeciesDetails(id: string, kind: "quadruped" | "biped" | "floater", main: string, accent: string, size = 1): AvatarBox[] {
  const s = (value: number) => value * size;
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string): AvatarBox => [s(x), s(y), s(z), s(w), s(h), s(d), color, "body"];
  const parts: AvatarBox[] = [];
  if (kind === "quadruped") {
    if (/elephant/.test(id)) parts.push(box(0, 0.11, 0.36, 0.08, 0.22, 0.09, main), box(-0.14, 0.23, 0.23, 0.09, 0.2, 0.08, main), box(0.14, 0.23, 0.23, 0.09, 0.2, 0.08, main), box(-0.1, 0.19, 0.34, 0.03, 0.07, 0.09, "#eee9df"), box(0.1, 0.19, 0.34, 0.03, 0.07, 0.09, "#eee9df"));
    if (/giraffe/.test(id)) parts.push(box(0, 0.3, 0.21, 0.14, 0.35, 0.14, main), box(-0.07, 0.72, 0.22, 0.04, 0.08, 0.04, "#8c623e"), box(0.07, 0.72, 0.22, 0.04, 0.08, 0.04, "#8c623e"), box(-0.09, 0.19, 0.07, 0.04, 0.07, 0.08, "#a67b46"), box(0.09, 0.2, -0.08, 0.04, 0.07, 0.08, "#a67b46"));
    if (/lion/.test(id)) parts.push(box(0, 0.2, 0.22, 0.3, 0.27, 0.14, "#a96b30"), box(0, 0.23, 0.3, 0.2, 0.15, 0.08, main));
    if (/rhino/.test(id)) parts.push(box(0, 0.3, 0.37, 0.05, 0.1, 0.09, "#e2d7c5"), box(-0.13, 0.37, 0.2, 0.06, 0.08, 0.05, main), box(0.13, 0.37, 0.2, 0.06, 0.08, 0.05, main));
    if (/deer|doe/.test(id)) parts.push(box(-0.1, 0.4, 0.2, 0.035, 0.2, 0.04, "#806044"), box(0.1, 0.4, 0.2, 0.035, 0.2, 0.04, "#806044"), box(-0.13, 0.5, 0.2, 0.1, 0.035, 0.04, "#806044"), box(0.13, 0.5, 0.2, 0.1, 0.035, 0.04, "#806044"));
    if (/bunny|hare/.test(id)) parts.push(box(-0.07, 0.4, 0.2, 0.06, 0.2, 0.05, main), box(0.07, 0.4, 0.2, 0.06, 0.2, 0.05, main), box(0, 0.24, -0.25, 0.1, 0.1, 0.07, accent));
    if (/cat|fox/.test(id)) parts.push(box(-0.09, 0.4, 0.21, 0.07, 0.1, 0.06, main), box(0.09, 0.4, 0.21, 0.07, 0.1, 0.06, main));
    if (/fox/.test(id)) parts.push(box(0, 0.22, -0.3, 0.15, 0.13, 0.22, main), box(0, 0.22, -0.4, 0.14, 0.12, 0.07, "#f4ece0"));
    if (/tiger|zebra/.test(id)) for (const z of [-0.13, 0, 0.13]) parts.push(box(-0.13, 0.19, z, 0.025, 0.1, 0.045, "#302e2b"), box(0.13, 0.19, z, 0.025, 0.1, 0.045, "#302e2b"));
    if (/cow|bull|calf/.test(id)) parts.push(box(-0.13, 0.38, 0.22, 0.07, 0.08, 0.05, "#e8dec8"), box(0.13, 0.38, 0.22, 0.07, 0.08, 0.05, "#e8dec8"), box(0, 0.25, 0.36, 0.13, 0.07, 0.03, "#e9b3a5"));
    if (/stego|ankylo/.test(id)) for (const z of [-0.14, 0, 0.14]) parts.push(box(0, 0.3, z, 0.1, 0.13, 0.08, accent));
    if (/tricer/.test(id)) parts.push(box(0, 0.32, 0.37, 0.05, 0.09, 0.08, "#e6dcc7"), box(-0.09, 0.39, 0.26, 0.04, 0.1, 0.05, "#e6dcc7"), box(0.09, 0.39, 0.26, 0.04, 0.1, 0.05, "#e6dcc7"));
  } else if (kind === "biped") {
    if (/penguin/.test(id)) parts.push(box(0, 0.17, 0.13, 0.16, 0.22, 0.025, "#f4f2e9"));
    if (/owl/.test(id)) parts.push(box(-0.07, 0.48, 0.12, 0.08, 0.08, 0.025, "#eee1c3"), box(0.07, 0.48, 0.12, 0.08, 0.08, 0.025, "#eee1c3"));
    if (/parrot|macaw|toucan|pelican/.test(id)) parts.push(box(0, 0.41, 0.16, 0.1, 0.07, 0.17, "#edaa3c"));
    if (/peacock/.test(id)) parts.push(box(0, 0.16, -0.19, 0.38, 0.42, 0.04, "#4a9b90"), box(0, 0.25, -0.22, 0.22, 0.18, 0.02, "#5b7bb6"));
    if (/trex|carnotaurus|spino/.test(id)) parts.push(box(0, 0.25, 0.2, 0.17, 0.1, 0.18, main), box(0, 0.15, -0.24, 0.12, 0.12, 0.27, main));
    if (/spino/.test(id)) parts.push(box(0, 0.37, -0.08, 0.06, 0.23, 0.22, accent));
    if (/cyclops/.test(id)) parts.push(box(0, 0.46, 0.13, 0.15, 0.1, 0.03, "#f5f4e9"), box(0, 0.48, 0.15, 0.05, 0.05, 0.02, "#26242c"));
  } else {
    if (/shark/.test(id)) parts.push(box(0, 0.38, 0, 0.05, 0.15, 0.15, main), box(0, 0.2, 0.18, 0.18, 0.04, 0.04, "#ecefe8"));
    if (/whale|orca/.test(id)) parts.push(box(0, 0.38, -0.02, 0.04, 0.08, 0.04, "#9acbe0"), box(0, 0.45, -0.02, 0.12, 0.04, 0.04, "#c9eaf4"));
    if (/bee/.test(id)) parts.push(box(0, 0.18, -0.05, 0.25, 0.21, 0.07, "#302d2b"), box(0, 0.18, 0.08, 0.25, 0.21, 0.06, "#302d2b"), box(-0.1, 0.37, 0, 0.15, 0.03, 0.18, "#eaf6f2"), box(0.1, 0.37, 0, 0.15, 0.03, 0.18, "#eaf6f2"));
    if (/jelly/.test(id)) for (const x of [-0.08, 0, 0.08]) parts.push(box(x, 0.05, 0, 0.035, 0.14, 0.035, accent));
    if (/bat/.test(id)) parts.push(box(-0.22, 0.24, 0, 0.18, 0.16, 0.04, main), box(0.22, 0.24, 0, 0.18, 0.16, 0.04, main));
  }
  return parts;
}
